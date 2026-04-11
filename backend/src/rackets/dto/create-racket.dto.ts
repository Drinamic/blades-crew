import { IsString, IsUUID } from 'class-validator';

export class CreateRacketDto {
  @IsString()
  @IsUUID()
  racketCatalogId: string;
}
