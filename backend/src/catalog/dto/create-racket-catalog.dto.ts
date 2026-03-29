import { IsEnum, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { EquipmentType } from '.prisma/client';

export class CreateRacketCatalogDto {
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name: string;

  @IsEnum(EquipmentType)
  type: EquipmentType;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;
}
