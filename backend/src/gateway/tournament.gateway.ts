import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayInit,
  OnGatewayConnection,
  OnGatewayDisconnect,
  MessageBody,
  ConnectedSocket,
} from '@nestjs/websockets';
import { Logger, UseGuards } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import { GatewayService } from './gateway.service';
import { WsClientEvent, WsEvent, WsErrorPayload } from './events/tournament.events';
import { WsJwtAuthGuard } from './guards/ws-jwt-auth.guard';

/**
 * TournamentGateway — WebSocket Gateway principale per aggiornamenti realtime.
 *
 * Connessione:   ws://host:3000/tournaments
 * Namespace:     /tournaments
 * Autenticazione: JWT Bearer token nell'header "Authorization" o query "token"
 *
 * Flusso tipico client:
 * 1. Connetti con Bearer token
 * 2. Emetti "client:join_tournament" con { tournamentId }
 * 3. Ricevi tutti gli eventi "tournament:*" e "match:*" e "round:*" del torneo
 * 4. Emetti "client:leave_tournament" per uscire dalla room
 *
 * Rooms Socket.IO usate: "tournament:<tournamentId>"
 */
@WebSocketGateway({
  namespace: '/tournaments',
  cors: {
    origin: '*', // In produzione: limita al dominio frontend
    credentials: true,
  },
  transports: ['websocket', 'polling'],
})
export class TournamentGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(TournamentGateway.name);

  constructor(private readonly gatewayService: GatewayService) {}

  // ─── Lifecycle hooks ─────────────────────────────────────────────────────

  /**
   * Chiamato dopo l'inizializzazione del gateway.
   * Registra il server Socket.IO nel GatewayService per permettere
   * l'emissione di eventi da altri servizi (RoundsService, TournamentsService).
   */
  afterInit(server: Server): void {
    this.gatewayService.setServer(server);
    this.logger.log('TournamentGateway inizializzato — namespace: /tournaments');
  }

  handleConnection(client: Socket): void {
    this.logger.debug(`Client connesso: ${client.id}`);
  }

  handleDisconnect(client: Socket): void {
    this.logger.debug(`Client disconnesso: ${client.id}`);
  }

  // ─── Messaggi client ──────────────────────────────────────────────────────

  /**
   * Iscrive il client alla room del torneo specificato.
   *
   * Payload atteso: { tournamentId: string }
   * Risposta:       evento "joined_room" con { room }
   *
   * Dopo l'iscrizione il client riceverà tutti gli eventi del torneo.
   */
  @SubscribeMessage(WsClientEvent.JOIN_TOURNAMENT)
  @UseGuards(WsJwtAuthGuard)
  async handleJoinTournament(
    @MessageBody() data: { tournamentId: string },
    @ConnectedSocket() client: Socket,
  ): Promise<void> {
    const { tournamentId } = data;

    if (!tournamentId || typeof tournamentId !== 'string') {
      this.emitError(client, 'tournamentId mancante o non valido.', 'INVALID_PAYLOAD');
      return;
    }

    const room = `tournament:${tournamentId}`;
    await client.join(room);

    client.emit(WsEvent.JOINED_ROOM, { room, tournamentId });
    this.logger.debug(`Client ${client.id} → joined room "${room}"`);
  }

  /**
   * Rimuove il client dalla room del torneo.
   *
   * Payload atteso: { tournamentId: string }
   * Risposta:       evento "left_room" con { room }
   */
  @SubscribeMessage(WsClientEvent.LEAVE_TOURNAMENT)
  async handleLeaveTournament(
    @MessageBody() data: { tournamentId: string },
    @ConnectedSocket() client: Socket,
  ): Promise<void> {
    const { tournamentId } = data;

    if (!tournamentId || typeof tournamentId !== 'string') {
      this.emitError(client, 'tournamentId mancante o non valido.', 'INVALID_PAYLOAD');
      return;
    }

    const room = `tournament:${tournamentId}`;
    await client.leave(room);

    client.emit(WsEvent.LEFT_ROOM, { room, tournamentId });
    this.logger.debug(`Client ${client.id} → left room "${room}"`);
  }

  // ─── Helper privato ───────────────────────────────────────────────────────

  /** Emette un evento di errore al singolo client */
  private emitError(client: Socket, message: string, code?: string): void {
    const payload: WsErrorPayload = { message, code };
    client.emit(WsEvent.ERROR, payload);
  }
}
