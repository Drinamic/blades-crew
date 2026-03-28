import { CanActivate, ExecutionContext, Injectable, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { Socket } from 'socket.io';

/**
 * Guard JWT per WebSocket.
 *
 * Legge il token Bearer da (in ordine di priorità):
 * 1. Header "Authorization: Bearer <token>"
 * 2. Query string "?token=<token>"
 * 3. Campo "auth.token" nel handshake Socket.IO
 *
 * Se il token è valido, inietta il payload JWT nel campo `client.data.user`.
 * Se non è valido, disconnette il client.
 */
@Injectable()
export class WsJwtAuthGuard implements CanActivate {
  private readonly logger = new Logger(WsJwtAuthGuard.name);

  constructor(
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    if (context.getType() !== 'ws') return true;

    const client: Socket = context.switchToWs().getClient<Socket>();
    const token = this.extractToken(client);

    if (!token) {
      this.logger.warn(`Client ${client.id}: nessun token JWT trovato.`);
      client.disconnect();
      return false;
    }

    try {
      const secret = this.config.get<string>('JWT_SECRET');
      const payload = this.jwtService.verify(token, { secret });
      // Salva il payload JWT nel socket per uso successivo
      client.data.user = payload;
      return true;
    } catch {
      this.logger.warn(`Client ${client.id}: token JWT non valido.`);
      client.disconnect();
      return false;
    }
  }

  /** Estrae il token JWT dal client Socket.IO */
  private extractToken(client: Socket): string | null {
    // 1. Header Authorization
    const authHeader = client.handshake.headers?.authorization as string | undefined;
    if (authHeader?.startsWith('Bearer ')) {
      return authHeader.slice(7);
    }

    // 2. Query string
    const queryToken = client.handshake.query?.token;
    if (typeof queryToken === 'string' && queryToken.length > 0) {
      return queryToken;
    }

    // 3. Campo auth nel handshake (Socket.IO v4 standard)
    const authToken = client.handshake.auth?.token;
    if (typeof authToken === 'string' && authToken.length > 0) {
      return authToken;
    }

    return null;
  }
}
