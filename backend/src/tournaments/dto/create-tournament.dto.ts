import { IsArray, IsBoolean, IsDateString, IsEnum, IsObject, IsOptional, IsUUID, MaxLength, MinLength } from 'class-validator';
import { TournamentType } from '@prisma/client';

export class CreateTournamentDto {
  @IsEnum(TournamentType)
  type: TournamentType;

  @MinLength(3)
  @MaxLength(100)
  name: string;

  /**
   * Configurazione specifica per ogni format:
   * - SWISS: { swissRounds: number, topCut: number }
   * - GROUPS_ELIMINATION: { groupSize: number, qualifiedPerGroup: number }
   * - Tutti: { maxParticipants?: number }
   */
  @IsOptional()
  @IsObject()
  config?: Record<string, unknown>;

  /** Data/ora di inizio pianificata (ISO 8601, opzionale). */
  @IsOptional()
  @IsDateString()
  startDate?: string;

  /**
   * Torneo privato — solo SUPER_ADMIN.
   * Se true, invitedUserIds è obbligatorio.
   */
  @IsOptional()
  @IsBoolean()
  isPrivate?: boolean;

  /**
   * Lista di userId invitati (obbligatorio se isPrivate=true).
   */
  @IsOptional()
  @IsArray()
  @IsUUID('all', { each: true })
  invitedUserIds?: string[];
}
