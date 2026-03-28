import { IsUUID } from 'class-validator';

/**
 * DTO per la creazione di una combo (blade + racket + tip).
 * Una volta creata, la combo è IMMUTABILE.
 * Gli ID devono appartenere all'utente autenticato.
 */
export class CreateComboDto {
  @IsUUID()
  bladeId: string;

  @IsUUID()
  racketId: string;

  @IsUUID()
  tipId: string;
}
