import { IsArray, IsBoolean, IsDateString, IsEnum, IsObject, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import { TournamentType } from '@prisma/client';

export class CreateTournamentDto {
  @IsString()
  @MinLength(3)
  @MaxLength(100)
  name: string;

  @IsEnum(TournamentType)
  type: TournamentType;

  /**
   * Configurazione specifica per ogni format:
   * - SWISS: { swissRounds: number, topCut: number }
   * - GROUPS_ELIMINATION: { groupSize: number, qualifiedPerGroup: number }
   * - Tutti: { maxParticipants?: number }
   */
  @IsOptional()
  @IsObject()
  config?: Record<string, unknown>;

  /**
   * Data/ora di inizio pianificata (ISO 8601, opzionale).
   * Es: "2026-05-01T14:30:00.000Z"
   */
  @IsOptional()
  @IsDateString()
  startDate?: string;

  /**
   * Torneo privato — solo SUPER_ADMIN.
   * Se true, l'accesso richiede inviteKey o di essere nella lista invitedUserIds.
   */
  @IsOptional()
  @IsBoolean()
  isPrivate?: boolean;

  /**
   * Lista di userId invitati esplicitamente (max 64).
   * Alternativa alla inviteKey per accesso per nome.
   */
  @IsOptional()
  @IsArray()
  @IsUUID('all', { each: true })
  invitedUserIds?: string[];

  /**
   * Chiave segreta custom per accedere al torneo privato.
   * Se non fornita e isPrivate=true, viene generata automaticamente.
   */
  @IsOptional()
  @IsString()
  @MinLength(6)
  @MaxLength(64)
  inviteKey?: string;

  /**
   * Data di scadenza ISO 8601 per la inviteKey (opzionale).
   * Dopo questa data la chiave non è più valida, ma gli utenti già in invitedUserIds possono ancora iscriversi.
   * Es: "2026-05-01T23:59:00.000Z"
   */
  @IsOptional()
  @IsDateString()
  inviteKeyExpiresAt?: string;
}
