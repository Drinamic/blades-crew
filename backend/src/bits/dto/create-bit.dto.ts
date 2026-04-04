import { IsString, IsUUID } from 'class-validator';

export class CreateBitDto {
  @IsString()
  @IsUUID()
  bitCatalogId: string;
}
