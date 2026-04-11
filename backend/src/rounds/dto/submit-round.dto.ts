import { IsEnum, IsOptional, IsUUID } from 'class-validator';
import { RoundResult } from '@prisma/client';

/**
 * DTO per l'inserimento di un singolo round da parte dell'admin.
 *
 * Regole punteggio:
 * - SPIN    → 1 punto al vincitore
 * - OVER    → 2 punti (out dalla tasca laterale)
 * - BURST   → 2 punti (beyblade smontata)
 * - EXTREME → 3 punti (zona extreme finish)
 *
 * Il primo giocatore che raggiunge 4 punti vince il match.
 */
export class SubmitRoundDto {
  /** Combo usata dal player1 in questo round (deve essere tra le sue combo registrate al torneo) */
  @IsUUID()
  combo1Id: string;

  /** Combo usata dal player2 in questo round (deve essere tra le sue combo registrate al torneo) */
  @IsUUID()
  combo2Id: string;

  @IsEnum(RoundResult)
  result: RoundResult;

  /**
   * ID del giocatore vincitore del round.
   * Deve essere player1Id o player2Id del match.
   * Obbligatorio nelle regole ufficiali; opzionale solo per round annullati.
   */
  @IsOptional()
  @IsUUID()
  winnerId?: string;
}
