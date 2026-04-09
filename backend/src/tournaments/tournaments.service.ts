import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { TournamentType, TournamentStatus, MatchStatus, MatchPhase, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { RoundsService } from '../rounds/rounds.service';
import { GatewayService } from '../gateway/gateway.service';
import { CreateTournamentDto } from './dto/create-tournament.dto';
import { RegisterTournamentDto } from './dto/register-tournament.dto';

/** Configurazione JSON del torneo (campi opzionali per format specifici) */
interface TournamentConfig {
  swissRounds?: number;       // Turni Swiss (default: ceil(log2(n)))
  topCut?: number;            // Giocatori nel knockout finale Swiss (default: 4)
  groupSize?: number;         // Giocatori per girone (default: 4)
  qualifiedPerGroup?: number; // Qualificati per girone (default: 2)
  maxParticipants?: number;
}

/** Genera una inviteKey casuale alfanumerica (8 caratteri) */
function generateInviteKey(): string {
  return Math.random().toString(36).slice(2, 10).toUpperCase();
}

@Injectable()
export class TournamentsService {
  private readonly logger = new Logger(TournamentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly roundsService: RoundsService,
    private readonly gatewayService: GatewayService,
  ) {}

  // ─── CRUD ────────────────────────────────────────────────────────────────

  async create(createdById: string, dto: CreateTournamentDto) {
    // Tornei privati: solo SUPER_ADMIN
    if (dto.isPrivate) {
      const creator = await this.prisma.user.findUnique({
        where: { id: createdById },
        select: { role: true },
      });
      if (creator?.role !== Role.SUPER_ADMIN) {
        throw new ForbiddenException('Solo il super admin può creare tornei privati.');
      }
    }

    const inviteKey = dto.isPrivate
      ? (dto.inviteKey ?? generateInviteKey())
      : undefined;

    return this.prisma.tournament.create({
      data: {
        name: dto.name,
        type: dto.type,
        config: (dto.config ?? {}) as object,
        createdById,
        isPrivate: dto.isPrivate ?? false,
        inviteKey,
        inviteKeyExpiresAt: dto.inviteKeyExpiresAt ? new Date(dto.inviteKeyExpiresAt) : undefined,
        invitedUserIds: dto.invitedUserIds ?? [],
        // startDate: aggiunto allo schema, richiede `prisma migrate dev` per aggiornare i tipi generati
        ...(dto.startDate ? { startDate: new Date(dto.startDate) } : {}) as object,
      },
    });
  }

  async findAll() {
    try {
      return await this.prisma.tournament.findMany({
        include: {
          createdBy: { select: { id: true, username: true } },
          _count: { select: { registrations: true, matches: true } },
        },
        orderBy: { createdAt: 'desc' },
      });
    } catch (err) {
      this.logger.error(`findAll error: ${err}`);
      return [];
    }
  }

  async findMyRegistrations(userId: string) {
    try {
      return await this.prisma.tournamentRegistration.findMany({
        where: { userId },
        include: {
          tournament: {
            select: { id: true, name: true, status: true, type: true },
          },
          selectedCombos: {
            include: {
              combo: {
                include: {
                  blade:  { include: { bladeCatalog:  true } },
                  racket: { include: { racketCatalog: true } },
                  bit:    { include: { bitCatalog:    true } },
                },
              },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      });
    } catch (err) {
      this.logger.error(`findMyRegistrations error for user ${userId}: ${err}`);
      return [];
    }
  }

  async findById(id: string) {
    const tournament = await this.prisma.tournament.findUnique({
      where: { id },
      include: {
        createdBy: { select: { id: true, username: true } },
        registrations: {
          include: {
            user: { select: { id: true, username: true, avatarUrl: true } },
            selectedCombos: {
              include: {
                combo: {
                  include: {
                    blade:   { include: { bladeCatalog: true } },
                    racket:  { include: { racketCatalog: true } },
                    bit:     { include: { bitCatalog: true } },
                  },
                },
              },
            },
          },
        },
        standings: {
          include: { user: { select: { id: true, username: true } } },
          orderBy: [
            { groupId: 'asc' },
            { points: 'desc' },
            { wins: 'desc' },
            { pointDiff: 'desc' },
          ],
        },
        matches: {
          include: {
            player1: { select: { id: true, username: true } },
            player2: { select: { id: true, username: true } },
            winner: { select: { id: true, username: true } },
            _count: { select: { rounds: true } },
          },
          orderBy: [{ roundNumber: 'asc' }, { groupId: 'asc' }, { createdAt: 'asc' }],
        },
      },
    });

    if (!tournament) throw new NotFoundException(`Torneo ${id} non trovato.`);
    return tournament;
  }

  // ─── Iscrizione ──────────────────────────────────────────────────────────

  /**
   * Iscrive un utente al torneo selezionando le sue combo (max 3).
   * Le combo vengono bloccate per tutta la durata del torneo.
   */
  async register(
    tournamentId: string,
    userId: string,
    dto: RegisterTournamentDto,
  ) {
    const tournament = await this.prisma.tournament.findUnique({
      where: { id: tournamentId },
      select: {
        status: true,
        config: true,
        isPrivate: true,
        inviteKey: true,
        inviteKeyExpiresAt: true,
        invitedUserIds: true,
        registrations: { select: { userId: true } },
      },
    });

    if (!tournament) throw new NotFoundException(`Torneo ${tournamentId} non trovato.`);
    if (tournament.status !== TournamentStatus.PENDING) {
      throw new BadRequestException('Le iscrizioni sono chiuse: il torneo non è in PENDING.');
    }

    // Controllo accesso torneo privato
    if (tournament.isPrivate) {
      const invitedIds = tournament.invitedUserIds as string[];
      const isInvited = invitedIds.includes(userId);

      if (!isInvited) {
        // Verifica inviteKey
        if (!dto.inviteKey || dto.inviteKey !== tournament.inviteKey) {
          throw new ForbiddenException(
            'Torneo privato: devi essere nella lista degli invitati o fornire la chiave di accesso.',
          );
        }
        // Verifica scadenza chiave (se configurata)
        if (tournament.inviteKeyExpiresAt && new Date() > tournament.inviteKeyExpiresAt) {
          throw new ForbiddenException(
            'La chiave di accesso al torneo è scaduta.',
          );
        }
      }
    }

    const config = tournament.config as TournamentConfig;
    if (config.maxParticipants) {
      if (tournament.registrations.length >= config.maxParticipants) {
        throw new BadRequestException('Il torneo ha raggiunto il numero massimo di partecipanti.');
      }
    }

    const alreadyRegistered = tournament.registrations.some((r) => r.userId === userId);
    if (alreadyRegistered) {
      throw new BadRequestException('Sei già iscritto a questo torneo.');
    }

    // Verifica che le combo appartengano all'utente
    const combos = await this.prisma.combo.findMany({
      where: { id: { in: dto.comboIds }, userId },
    });
    if (combos.length !== dto.comboIds.length) {
      throw new BadRequestException(
        'Una o più combo non trovate o non di tua proprietà.',
      );
    }

    return this.prisma.tournamentRegistration.create({
      data: {
        tournamentId,
        userId,
        selectedCombos: {
          create: dto.comboIds.map((comboId) => ({ comboId })),
        },
      },
      include: {
        selectedCombos: {
          include: {
            combo: {
              include: {
                blade:  { include: { bladeCatalog:  true } },
                racket: { include: { racketCatalog: true } },
                bit:    { include: { bitCatalog:    true } },
              },
            },
          },
        },
      },
    });
  }

  async unregister(tournamentId: string, userId: string) {
    const registration = await this.prisma.tournamentRegistration.findUnique({
      where: { tournamentId_userId: { tournamentId, userId } },
      include: { tournament: { select: { status: true } } },
    });

    if (!registration) throw new NotFoundException('Iscrizione non trovata.');
    if (registration.tournament.status !== TournamentStatus.PENDING) {
      throw new BadRequestException('Impossibile ritirarsi da un torneo già iniziato.');
    }

    return this.prisma.tournamentRegistration.delete({
      where: { tournamentId_userId: { tournamentId, userId } },
    });
  }

  // ─── Avvio torneo ────────────────────────────────────────────────────────

  /**
   * Avvia il torneo: passa da PENDING ad ACTIVE e genera la struttura dei match.
   * La generazione del bracket dipende dal tipo di torneo.
   */
  async startTournament(tournamentId: string) {
    const tournament = await this.prisma.tournament.findUnique({
      where: { id: tournamentId },
      include: { registrations: { select: { userId: true } } },
    });

    if (!tournament) throw new NotFoundException(`Torneo ${tournamentId} non trovato.`);
    if (tournament.status !== TournamentStatus.PENDING) {
      throw new BadRequestException('Il torneo non è in stato PENDING.');
    }

    const participants = tournament.registrations.map((r) => r.userId);
    if (participants.length < 2) {
      throw new BadRequestException('Servono almeno 2 iscritti per avviare il torneo.');
    }

    const config = tournament.config as TournamentConfig;

    // Genera struttura match + standings in base al format
    switch (tournament.type) {
      case TournamentType.ROUND_ROBIN:
        await this.setupRoundRobin(tournamentId, participants);
        break;

      case TournamentType.SINGLE_ELIMINATION:
        await this.initStandings(tournamentId, participants, 'MAIN');
        await this.roundsService.generateSingleEliminationBracket(
          tournamentId,
          participants,
        );
        break;

      case TournamentType.GROUPS_ELIMINATION:
        await this.setupGroupsElimination(tournamentId, participants, config);
        break;

      case TournamentType.SWISS:
        await this.setupSwiss(tournamentId, participants, config);
        break;
    }

    const updated = await this.prisma.tournament.update({
      where: { id: tournamentId },
      data: { status: TournamentStatus.ACTIVE },
    });

    // Notifica WebSocket: torneo avviato + bracket iniziale
    this.gatewayService
      .emitTournamentStarted(tournamentId)
      .catch((err) => this.logger.warn(`WS emitTournamentStarted fallito: ${err}`));

    this.gatewayService
      .emitBracketUpdated(tournamentId)
      .catch((err) => this.logger.warn(`WS emitBracketUpdated fallito: ${err}`));

    return updated;
  }

  // ─── Setup per format ────────────────────────────────────────────────────

  /** Round Robin: tutti contro tutti (n*(n-1)/2 match) */
  private async setupRoundRobin(tournamentId: string, playerIds: string[]) {
    await this.initStandings(tournamentId, playerIds, 'MAIN');

    const matchData: {
      tournamentId: string;
      player1Id: string;
      player2Id: string;
      phase: MatchPhase;
    }[] = [];
    for (let i = 0; i < playerIds.length; i++) {
      for (let j = i + 1; j < playerIds.length; j++) {
        matchData.push({
          tournamentId,
          player1Id: playerIds[i],
          player2Id: playerIds[j],
          phase: MatchPhase.GROUP,
        });
      }
    }

    if (matchData.length > 0) {
      await this.prisma.match.createMany({ data: matchData });
    }

    this.logger.log(
      `Round Robin: ${matchData.length} match generati per ${playerIds.length} giocatori.`,
    );
  }

  /**
   * Gironi + Eliminazione:
   * 1. Divide i giocatori in gruppi (randomizzati)
   * 2. Genera round robin interno per ogni girone
   * 3. Inizializza standings per gruppo
   */
  private async setupGroupsElimination(
    tournamentId: string,
    playerIds: string[],
    config: TournamentConfig,
  ) {
    const groupSize = config.groupSize ?? 4;
    const shuffled = [...playerIds].sort(() => Math.random() - 0.5);

    const groups: { id: string; players: string[] }[] = [];

    for (let i = 0; i < shuffled.length; i += groupSize) {
      groups.push({
        id: String.fromCharCode(65 + groups.length), // A, B, C...
        players: shuffled.slice(i, i + groupSize),
      });
    }

    const matchData: any[] = [];

    for (const group of groups) {
      // Standings per il girone
      await this.initStandings(tournamentId, group.players, group.id);

      // Round robin interno
      for (let i = 0; i < group.players.length; i++) {
        for (let j = i + 1; j < group.players.length; j++) {
          matchData.push({
            tournamentId,
            player1Id: group.players[i],
            player2Id: group.players[j],
            phase: 'GROUP',
            groupId: group.id,
          });
        }
      }
    }

    if (matchData.length > 0) {
      await this.prisma.match.createMany({ data: matchData });
    }

    this.logger.log(
      `Gironi: ${groups.length} gironi, ${matchData.length} match di fase a gironi generati.`,
    );
  }

  /**
   * Swiss System:
   * 1. Inizializza standings globali
   * 2. Genera il primo turno Swiss (random)
   */
  private async setupSwiss(
    tournamentId: string,
    playerIds: string[],
    config: TournamentConfig,
  ) {
    // swissRounds default: ceil(log2(n)) — garantisce standings differenziati
    const defaultRounds = Math.ceil(Math.log2(playerIds.length));
    const swissRounds = config.swissRounds ?? defaultRounds;

    // Salva il numero di turni nella config se non già presente
    if (!config.swissRounds) {
      const tournament = await this.prisma.tournament.findUnique({
        where: { id: tournamentId },
        select: { config: true },
      });
      const existingConfig = (tournament?.config ?? {}) as TournamentConfig;
      await this.prisma.tournament.update({
        where: { id: tournamentId },
        data: { config: { ...existingConfig, swissRounds } },
      });
    }

    await this.initStandings(tournamentId, playerIds, 'MAIN');
    await this.roundsService.generateSwissRound(tournamentId, playerIds, 1);

    this.logger.log(
      `Swiss: ${swissRounds} turni pianificati. Turno 1 generato per ${playerIds.length} giocatori.`,
    );
  }

  // ─── Admin: avanzamento manuale fase ─────────────────────────────────────

  /**
   * Endpoint admin per forzare il passaggio Gironi → Knockout.
   * Utile se il sistema automatico non si è attivato.
   */
  async forceGroupsToKnockout(tournamentId: string) {
    const tournament = await this.prisma.tournament.findUnique({
      where: { id: tournamentId },
      select: { type: true, status: true },
    });

    if (!tournament) throw new NotFoundException(`Torneo ${tournamentId} non trovato.`);
    if (tournament.type !== TournamentType.GROUPS_ELIMINATION) {
      throw new BadRequestException('Questo endpoint è disponibile solo per tornei GROUPS_ELIMINATION.');
    }
    if (tournament.status !== TournamentStatus.ACTIVE) {
      throw new BadRequestException('Il torneo deve essere ACTIVE.');
    }

    await this.roundsService.generateKnockoutFromGroups(tournamentId);

    this.gatewayService
      .emitPhaseAdvanced(tournamentId, 'GROUPS_TO_KNOCKOUT')
      .catch((err) => this.logger.warn(`WS emitPhaseAdvanced fallito: ${err}`));

    return { message: 'Fase knockout generata dai gironi.' };
  }

  /**
   * Endpoint admin per avanzare manualmente al turno Swiss successivo.
   * Utile se il sistema automatico non si è attivato.
   */
  async forceNextSwissRound(tournamentId: string) {
    const tournament = await this.prisma.tournament.findUnique({
      where: { id: tournamentId },
      select: { type: true, status: true, config: true },
    });

    if (!tournament) throw new NotFoundException(`Torneo ${tournamentId} non trovato.`);
    if (tournament.type !== TournamentType.SWISS) {
      throw new BadRequestException('Questo endpoint è disponibile solo per tornei SWISS.');
    }

    const config = tournament.config as TournamentConfig;
    const swissRounds = config.swissRounds ?? 4;

    // Trova il turno corrente (massimo roundNumber dei match Swiss)
    const lastRound = await this.prisma.match.aggregate({
      where: { tournamentId, phase: 'SWISS' },
      _max: { roundNumber: true },
    });

    const currentRound = lastRound._max.roundNumber ?? 0;

    if (currentRound >= swissRounds) {
      throw new BadRequestException(
        `Tutti i ${swissRounds} turni Swiss sono già stati generati.`,
      );
    }

    const participants = await this.roundsService.getSwissActiveParticipants(tournamentId);
    await this.roundsService.generateSwissRound(
      tournamentId,
      participants,
      currentRound + 1,
    );

    this.gatewayService
      .emitPhaseAdvanced(tournamentId, 'SWISS_NEXT_ROUND', currentRound + 1)
      .catch((err) => this.logger.warn(`WS emitPhaseAdvanced Swiss fallito: ${err}`));

    return { message: `Turno Swiss ${currentRound + 1} generato.`, roundNumber: currentRound + 1 };
  }

  /**
   * Endpoint admin per generare il top-cut knockout dalla classifica Swiss.
   */
  async forceSwissTopCut(tournamentId: string) {
    const tournament = await this.prisma.tournament.findUnique({
      where: { id: tournamentId },
      select: { type: true, status: true, config: true },
    });

    if (!tournament) throw new NotFoundException(`Torneo ${tournamentId} non trovato.`);
    if (tournament.type !== TournamentType.SWISS) {
      throw new BadRequestException('Questo endpoint è disponibile solo per tornei SWISS.');
    }

    const config = tournament.config as TournamentConfig;
    const topCut = config.topCut ?? 4;

    await this.roundsService.generateSwissTopCut(tournamentId, topCut);

    this.gatewayService
      .emitPhaseAdvanced(tournamentId, 'SWISS_TOP_CUT')
      .catch((err) => this.logger.warn(`WS emitPhaseAdvanced Swiss top-cut fallito: ${err}`));

    return { message: `Top-${topCut} knockout generato.` };
  }

  // ─── Match ────────────────────────────────────────────────────────────────

  /** Lista match di un torneo (array vuoto se nessun match ancora generato) */
  async getMatchesByTournament(tournamentId: string) {
    const tournament = await this.prisma.tournament.findUnique({
      where: { id: tournamentId },
      select: { id: true },
    });
    if (!tournament) throw new NotFoundException(`Torneo ${tournamentId} non trovato.`);

    return this.prisma.match.findMany({
      where: { tournamentId },
      include: {
        player1: { select: { id: true, username: true, avatarUrl: true } },
        player2: { select: { id: true, username: true, avatarUrl: true } },
        winner:  { select: { id: true, username: true } },
        rounds:  true,
      },
      orderBy: [{ roundNumber: 'asc' }, { createdAt: 'asc' }],
    });
  }

  // ─── Classifica ──────────────────────────────────────────────────────────

  /** Classifica torneo con dettaglio per gruppo (se applicabile) */
  async getStandings(tournamentId: string) {
    return this.prisma.tournamentStanding.findMany({
      where: { tournamentId },
      include: { user: { select: { id: true, username: true, avatarUrl: true } } },
      orderBy: [
        { groupId: 'asc' },
        { points: 'desc' },
        { wins: 'desc' },
        { pointDiff: 'desc' },
      ],
    });
  }

  // ─── Helpers privati ──────────────────────────────────────────────────────

  private async initStandings(
    tournamentId: string,
    playerIds: string[],
    groupId: string,
  ) {
    await this.prisma.tournamentStanding.createMany({
      data: playerIds.map((userId) => ({ tournamentId, userId, groupId })),
      skipDuplicates: true,
    });
  }
}
