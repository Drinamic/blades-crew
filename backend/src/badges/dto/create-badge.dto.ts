import { IsBoolean, IsObject, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import type { BadgeCondition } from '../interfaces/badge-condition.interface';

export class CreateBadgeDto {
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name: string;

  @IsString()
  @MaxLength(500)
  description: string;

  @IsOptional()
  @IsString()
  imageUrl?: string;

  /**
   * Condizione JSON per lo sblocco del badge.
   * Es. { "type": "totalWins", "threshold": 10 }
   */
  @IsObject()
  condition: BadgeCondition;

  /** Badge reward di una missione (opzionale) */
  @IsOptional()
  @IsUUID()
  rewardBadgeId?: string;
}
