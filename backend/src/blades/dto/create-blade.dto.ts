import { IsString, IsUUID } from 'class-validator';

/**
 * Per aggiungere una blade all'inventario l'utente sceglie una voce dal catalogo.
 * Tutti i metadati (nome, tipo, attributi) risiedono in BladeCatalog.
 */
export class CreateBladeDto {
  @IsString()
  @IsUUID()
  bladeCatalogId: string;
}
