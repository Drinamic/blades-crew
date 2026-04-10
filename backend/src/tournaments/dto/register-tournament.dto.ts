import { ArrayMaxSize, ArrayMinSize, IsArray, IsUUID } from 'class-validator';

/**
 * DTO per l'iscrizione a un torneo.
 * L'utente seleziona da 1 a 3 combo dal proprio inventario.
 * Le combo vengono bloccate per l'intera durata del torneo.
 */
export class RegisterTournamentDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(3)
  @IsUUID('all', { each: true })
  comboIds: string[];
}
