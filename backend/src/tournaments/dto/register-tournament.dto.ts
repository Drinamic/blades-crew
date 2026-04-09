import { ArrayMaxSize, ArrayMinSize, IsArray, IsOptional, IsString, IsUUID } from 'class-validator';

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

  /**
   * Chiave di accesso per tornei privati.
   * Obbligatoria se il torneo è privato e l'utente non è nella lista invitedUserIds.
   */
  @IsOptional()
  @IsString()
  inviteKey?: string;
}
