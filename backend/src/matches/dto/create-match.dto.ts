import { IsEnum, IsOptional, IsUUID } from 'class-validator';
import { MatchPhase } from '@prisma/client';

/** DTO per creare manualmente un match (es. fase knockout generata dall'admin) */
export class CreateMatchDto {
  @IsUUID()
  tournamentId: string;

  @IsUUID()
  player1Id: string;

  @IsUUID()
  player2Id: string;

  @IsOptional()
  @IsEnum(MatchPhase)
  phase?: MatchPhase;

  @IsOptional()
  groupId?: string;
}
