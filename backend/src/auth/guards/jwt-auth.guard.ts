import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';
import type { JwtPayload } from '../interfaces/jwt-payload.interface';

/**
 * Guard JWT senza dipendenza da Passport.
 * Legge il token Bearer dall'header Authorization,
 * lo verifica e inietta il payload in request.user.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly jwtService: JwtService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const token = this.extractToken(request);

    if (!token) {
      throw new UnauthorizedException('Token di autenticazione mancante.');
    }

    try {
      const payload = await this.jwtService.verifyAsync<JwtPayload>(token);
      // Inietta il payload nel request per uso downstream
      (request as any).user = payload;
    } catch {
      throw new UnauthorizedException('Token non valido o scaduto.');
    }

    return true;
  }

  private extractToken(request: Request): string | null {
    const authHeader = request.headers.authorization;
    if (!authHeader) return null;
    const [type, token] = authHeader.split(' ');
    return type === 'Bearer' && token ? token : null;
  }
}
