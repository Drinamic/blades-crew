import { IsString, IsUUID } from 'class-validator';

export class CreateTipDto {
  @IsString()
  @IsUUID()
  tipCatalogId: string;
}
