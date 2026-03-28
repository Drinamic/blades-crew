import { IsEnum, IsOptional, IsUUID } from 'class-validator';
import { RoundResult } from '@prisma/client';

/**
 * DTO per la sottomissione di un round da parte dell'admin.
 * I combo devono essere tra quelli registrati dai rispettivi giocatori per il torneo.
 */
export class SubmitRoundDto {
  /** Combo usata dal player1 in questo round */
  @IsUUID()
  combo1Id: string;

  /** Combo usata dal player2 in questo round */
  @IsUUID()
  combo2Id: string;

  /**
   * Tipo di risultato del round:
   * - SPIN: spin finish → 1 punto al vincitore
   * - OVER: over finish (tasca laterale) → 2 punti al vincitore
   * - BURST: burst finish → 2 punti al vincitore
   * - EXTREME: extreme finish → 3 punti al vincitore
   */
  @IsEnum(RoundResult)
  result: RoundResult;

  /**
   * ID del vincitore del round (deve essere player1Id o player2Id del match).
   * Se null, il round è un pareggio (non previsto nelle regole standard, ma gestito).
   */
  @IsOptional()
  @IsUUID()
  winnerId?: string;
}
