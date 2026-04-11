import {
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { BladeType } from '.prisma/client';

export class CreateBladeCatalogDto {
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name: string;

  @IsEnum(BladeType)
  type: BladeType;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(10)
  weight?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(10)
  balance?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(10)
  stamina?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(10)
  power?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(10)
  burst?: number;
}
