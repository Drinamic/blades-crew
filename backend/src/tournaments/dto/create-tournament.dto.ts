import { IsEnum, IsObject, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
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
}
