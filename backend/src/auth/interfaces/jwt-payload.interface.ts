import { Role } from '@prisma/client';

/**
 * Struttura del payload codificato nel JWT.
 * Viene iniettato in ogni request autenticata via JwtAuthGuard.
 */
export interface JwtPayload {
  /** User ID (UUID) */
  sub: string;
  username: string;
  role: Role;
  iat?: number;
  exp?: number;
}
