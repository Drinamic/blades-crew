import {
  IsBoolean,
  IsEnum,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import { MissionType } from '@prisma/client';
import type { MissionCondition } from '../interfaces/mission-condition.interface';

export class CreateMissionDto {
  @IsString()
  @MinLength(3)
  @MaxLength(100)
  name: string;

  @IsString()
  @MaxLength(500)
  description: string;

  @IsEnum(MissionType)
  type: MissionType;

  /**
   * Condizione JSON per il completamento.
   * Es. { "type": "matchesWon", "target": 3 }
   */
  @IsObject()
  condition: MissionCondition;

  /** Avatar sbloccato al completamento (opzionale, UUID dell'Avatar) */
  @IsOptional()
  @IsUUID()
  rewardAvatarId?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
