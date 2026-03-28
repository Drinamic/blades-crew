import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { TournamentType, TournamentStatus, MatchPhase, MatchStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTournamentDto } from './dto/create-tournament.dto';
import { RegisterTournamentDto } from './dto/register-tournament.dto';

@Injectable()
export class TournamentsService {
  constructor(private readonly prisma: PrismaService) {}

  // ─── CRUD torneo ────────────────────────────────────────────────────────────

  /** Crea un torneo (solo admin/super_admin) */
  async create(createdById: string, dto: CreateTournamentDto) {
    return this.prisma.tournament.create({
      data: {
        name: dto.name,
        type: dto.type,
        config: dto.config ?? {},
        createdById,
      },
    });
  }

  /** Lista tutti i tornei con conteggio iscritti */
  async findAll() {
    return this.prisma.tournament.findMany({
      include: {
        createdBy: { select: { id: true, username: true } },
        _count: { select: { registrations: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /** Dettaglio torneo con iscritti, match e classifica */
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
                  include: { blade: true, racket: true, tip: true },
                },
              },
            },
          },
        },
        standings: {
          include: { user: { select: { id: true, username: true } } },
          orderBy: [{ points: 'desc' }, { wins: 'desc' }],
        },
        matches: {
          include: {
            player1: { select: { id: true, username: true } },
            player2: { select: { id: true, username: true } },
            winner: { select: { id: true, username: true } },
          },
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    if (!tournament) throw new NotFoundException(`Torneo ${id} non trovato.`);
    return tournament;
  }

  // ─── Iscrizione ─────────────────────────────────────────────────────────────

  /**
   * Iscrive un utente a un torneo selezionando le sue combo.
   * Verifica: torneo in PENDING, utente non già iscritto, combo di proprietà dell'utente.
   */
  async register(tournamentId: string, userId: string, dto: RegisterTournamentDto) {
    const tournament = await this.prisma.tournament.findUnique({
      where: { id: tournamentId },
      include: { registrations: true },
    });

    if (!tournament) throw new NotFoundException(`Torneo ${tournamentId} non trovato.`);
    if (tournament.status !== TournamentStatus.PENDING) {
      throw new BadRequestException('Le iscrizioni sono chiuse per questo torneo.');
    }

    // Verifica duplicato
    const alreadyRegistered = tournament.registrations.some((r) => r.userId === userId);
    if (alreadyRegistered) {
      throw new BadRequestException('Sei già iscritto a questo torneo.');
    }

    // Verifica combo di proprietà dell'utente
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
          include: { combo: { include: { blade: true, racket: true, tip: true } } },
        },
      },
    });
  }

  /** Annulla iscrizione (solo se torneo ancora in PENDING) */
  async unregister(tournamentId: string, userId: string) {
    const registration = await this.prisma.tournamentRegistration.findUnique({
      where: { tournamentId_userId: { tournamentId, userId } },
      include: { tournament: true },
    });

    if (!registration) throw new NotFoundException('Iscrizione non trovata.');
    if (registration.tournament.status !== TournamentStatus.PENDING) {
      throw new BadRequestException('Impossibile ritirarsi da un torneo già iniziato.');
    }

    return this.prisma.tournamentRegistration.delete({
      where: { tournamentId_userId: { tournamentId, userId } },
    });
  }

  // ─── Generazione bracket ────────────────────────────────────────────────────

  /**
   * Avvia il torneo e genera la struttura dei match in base al format.
   * Solo admin. Passa lo stato da PENDING ad ACTIVE.
   */
  async startTournament(tournamentId: string) {
    const tournament = await this.prisma.tournament.findUnique({
      where: { id: tournamentId },
      include: {
        registrations: {
          include: { user: true },
        },
      },
    });

    if (!tournament) throw new NotFoundException(`Torneo ${tournamentId} non trovato.`);
    if (tournament.status !== TournamentStatus.PENDING) {
      throw new BadRequestException('Il torneo non è in stato PENDING.');
    }

    const participants = tournament.registrations.map((r) => r.userId);
    if (participants.length < 2) {
      throw new BadRequestException('Servono almeno 2 iscritti per avviare il torneo.');
    }

    // Inizializza classifica per ogni partecipante
    await this.prisma.tournamentStanding.createMany({
      data: participants.map((userId) => ({ tournamentId, userId })),
      skipDuplicates: true,
    });

    // Genera match in base al format
    switch (tournament.type) {
      case TournamentType.ROUND_ROBIN:
        await this.generateRoundRobin(tournamentId, participants);
        break;
      case TournamentType.SINGLE_ELIMINATION:
        await this.generateSingleElimination(tournamentId, participants);
        break;
      case TournamentType.GROUPS_ELIMINATION:
        await this.generateGroupsElimination(tournamentId, participants, tournament.config as any);
        break;
      case TournamentType.SWISS:
        await this.generateSwissRound(tournamentId, participants, 1);
        break;
    }

    return this.prisma.tournament.update({
      where: { id: tournamentId },
      data: { status: TournamentStatus.ACTIVE },
    });
  }

  // ─── Generatori bracket privati ─────────────────────────────────────────────

  /**
   * Round Robin: genera tutte le coppie possibili.
   * Formula: n * (n-1) / 2
   */
  private async generateRoundRobin(tournamentId: string, playerIds: string[]) {
    const matches: { tournamentId: string; player1Id: string; player2Id: string; phase: MatchPhase }[] = [];

    for (let i = 0; i < playerIds.length; i++) {
      for (let j = i + 1; j < playerIds.length; j++) {
        matches.push({
          tournamentId,
          player1Id: playerIds[i],
          player2Id: playerIds[j],
          phase: MatchPhase.GROUP,
        });
      }
    }

    await this.prisma.match.createMany({ data: matches });
  }

  /**
   * Eliminazione Diretta con BYE automatici se i partecipanti non sono potenza di 2.
   * I BYE vengono assegnati ai giocatori con posizione più alta nel seeding.
   */
  private async generateSingleElimination(tournamentId: string, playerIds: string[]) {
    const bracketSize = this.nextPowerOfTwo(playerIds.length);
    const byeCount = bracketSize - playerIds.length;

    // Shuffle per randomizzare il bracket
    const shuffled = [...playerIds].sort(() => Math.random() - 0.5);

    const matchData: any[] = [];

    // Coppie del primo turno
    for (let i = 0; i < bracketSize / 2; i++) {
      const p1 = shuffled[i * 2] ?? null;
      const p2 = shuffled[i * 2 + 1] ?? null;

      if (p1 && !p2) {
        // BYE: player1 vince automaticamente
        matchData.push({
          tournamentId,
          player1Id: p1,
          player2Id: p1, // placeholder, isBye=true
          isBye: true,
          status: MatchStatus.COMPLETED,
          winnerId: p1,
          phase: MatchPhase.ROUND_OF_16,
        });
      } else if (p1 && p2) {
        matchData.push({
          tournamentId,
          player1Id: p1,
          player2Id: p2,
          phase: MatchPhase.ROUND_OF_16,
        });
      }
    }

    if (matchData.length > 0) {
      await this.prisma.match.createMany({ data: matchData });
    }
  }

  /**
   * Gironi + Eliminazione:
   * 1. Divide i giocatori in gruppi
   * 2. Genera round robin interno per ogni gruppo
   * 3. La fase knockout viene generata al completamento dei gironi
   */
  private async generateGroupsElimination(
    tournamentId: string,
    playerIds: string[],
    config: { groupSize?: number; qualifiedPerGroup?: number },
  ) {
    const groupSize = config.groupSize ?? 4;
    const shuffled = [...playerIds].sort(() => Math.random() - 0.5);
    const groups: string[][] = [];

    for (let i = 0; i < shuffled.length; i += groupSize) {
      groups.push(shuffled.slice(i, i + groupSize));
    }

    const matchData: any[] = [];

    groups.forEach((group, groupIndex) => {
      const groupId = String.fromCharCode(65 + groupIndex); // A, B, C...

      // Round robin interno al girone
      for (let i = 0; i < group.length; i++) {
        for (let j = i + 1; j < group.length; j++) {
          matchData.push({
            tournamentId,
            player1Id: group[i],
            player2Id: group[j],
            phase: MatchPhase.GROUP,
            groupId,
          });
        }
      }
    });

    if (matchData.length > 0) {
      await this.prisma.match.createMany({ data: matchData });
    }

    // Inizializza standings per gruppo
    const standingsData: any[] = [];
    groups.forEach((group, groupIndex) => {
      const groupId = String.fromCharCode(65 + groupIndex);
      group.forEach((userId) => {
        standingsData.push({ tournamentId, userId, groupId });
      });
    });

    await this.prisma.tournamentStanding.createMany({
      data: standingsData,
      skipDuplicates: true,
    });
  }

  /**
   * Genera il turno Swiss corrente.
   * Turno 1: random pairing. Turni successivi: pairing per classifica (1 vs 2, 3 vs 4...).
   * Chiamato anche dopo ogni turno completato per generare il successivo.
   */
  async generateSwissRound(
    tournamentId: string,
    playerIds: string[],
    roundNumber: number,
  ) {
    let orderedPlayers: string[];

    if (roundNumber === 1) {
      // Primo turno: random
      orderedPlayers = [...playerIds].sort(() => Math.random() - 0.5);
    } else {
      // Turni successivi: pairing per classifica
      const standings = await this.prisma.tournamentStanding.findMany({
        where: { tournamentId },
        orderBy: [{ points: 'desc' }, { wins: 'desc' }],
      });
      orderedPlayers = standings.map((s) => s.userId);
    }

    const matchData: any[] = [];
    const paired = new Set<string>();

    for (let i = 0; i < orderedPlayers.length; i++) {
      const p1 = orderedPlayers[i];
      if (paired.has(p1)) continue;

      // Cerca il prossimo avversario non ancora abbinato
      for (let j = i + 1; j < orderedPlayers.length; j++) {
        const p2 = orderedPlayers[j];
        if (paired.has(p2)) continue;

        // TODO (fase avanzata): evitare rematch — verificare match precedenti
        matchData.push({
          tournamentId,
          player1Id: p1,
          player2Id: p2,
          phase: MatchPhase.SWISS,
          roundNumber,
        });
        paired.add(p1);
        paired.add(p2);
        break;
      }

      // BYE se rimasto senza avversario (numero dispari)
      if (!paired.has(p1)) {
        matchData.push({
          tournamentId,
          player1Id: p1,
          player2Id: p1, // placeholder
          isBye: true,
          status: MatchStatus.COMPLETED,
          winnerId: p1,
          phase: MatchPhase.SWISS,
          roundNumber,
        });
        paired.add(p1);
      }
    }

    if (matchData.length > 0) {
      await this.prisma.match.createMany({ data: matchData });
    }
  }

  // ─── Utilities ──────────────────────────────────────────────────────────────

  private nextPowerOfTwo(n: number): number {
    let power = 1;
    while (power < n) power *= 2;
    return power;
  }
}
