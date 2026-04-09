import { IsArray, IsBoolean, IsEnum, IsObject, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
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
}
