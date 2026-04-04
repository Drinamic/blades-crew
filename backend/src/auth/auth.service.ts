import {
  Injectable,
  ConflictException,
  UnauthorizedException,
  Inject,
  forwardRef,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { MissionEngineService } from '../missions/mission-engine.service';
import { MissionsService } from '../missions/missions.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import type { JwtPayload } from './interfaces/jwt-payload.interface';

const BCRYPT_ROUNDS = 12;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    @Inject(forwardRef(() => MissionEngineService))
    private readonly missionEngine: MissionEngineService,
    @Inject(forwardRef(() => MissionsService))
    private readonly missionsService: MissionsService,
  ) {}

  /**
   * Registra un nuovo utente con ruolo USER di default.
   * Ritorna il token JWT generato immediatamente.
   */
  async register(dto: RegisterDto): Promise<{ accessToken: string }> {
    const existing = await this.prisma.user.findFirst({
      where: {
        OR: [
          { username: dto.username },
          { email: dto.email },
        ],
      },
    });

    if (existing) {
      throw new ConflictException(
        existing.username === dto.username
          ? 'Username già in uso.'
          : 'Email già in uso.',
      );
    }

    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);

    const user = await this.prisma.user.create({
      data: {
        username: dto.username,
        email: dto.email,
        passwordHash,
      },
    });

    // Assegna tutte le missioni attive al nuovo utente
    this.missionsService
      .assignMissionsToUser(user.id)
      .catch(() => {/* best-effort */});

    return { accessToken: this.generateToken(user) };
  }

  /**
   * Autentica un utente tramite username o email + password.
   * Aggiorna il daily streak e triggera le missioni di login.
   * Ritorna il token JWT.
   */
  async login(dto: LoginDto): Promise<{ accessToken: string }> {
    const user = await this.prisma.user.findFirst({
      where: {
        OR: [
          { username: dto.identifier },
          { email: dto.identifier },
        ],
      },
    });

    if (!user) {
      throw new UnauthorizedException('Credenziali non valide.');
    }

    const passwordValid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!passwordValid) {
      throw new UnauthorizedException('Credenziali non valide.');
    }

    // Aggiorna login streak e traccia l'evento
    const { loginStreak, isFirstLogin } = await this.updateLoginStreak(user.id, user.lastLoginAt);

    // Trigger missioni login (best-effort, non blocca il login)
    this.missionEngine
      .updateAfterLogin({
        userId: user.id,
        loginStreak,
        isFirstLogin,
        totalMatches: user.totalWins + user.totalLosses,
      })
      .catch(() => {/* best-effort */});

    return { accessToken: this.generateToken(user) };
  }

  // ─── Helpers ───────────────────────────────────────────────────────────────

  private generateToken(user: { id: string; username: string; role: any }): string {
    const payload: JwtPayload = {
      sub: user.id,
      username: user.username,
      role: user.role,
    };
    return this.jwtService.sign(payload);
  }

  /**
   * Aggiorna lastLoginAt e loginStreak dell'utente.
   * - Stesso giorno → nessun cambio streak
   * - Giorno precedente → streak++
   * - Più di un giorno fa → streak = 1
   */
  private async updateLoginStreak(
    userId: string,
    lastLoginAt: Date | null,
  ): Promise<{ loginStreak: number; isFirstLogin: boolean }> {
    const isFirstLogin = lastLoginAt === null;
    const now = new Date();

    let newStreak = 1;
    if (lastLoginAt) {
      const lastDay = new Date(lastLoginAt);
      lastDay.setUTCHours(0, 0, 0, 0);

      const today = new Date(now);
      today.setUTCHours(0, 0, 0, 0);

      const yesterday = new Date(today);
      yesterday.setUTCDate(yesterday.getUTCDate() - 1);

      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { loginStreak: true },
      });
      const currentStreak = user?.loginStreak ?? 0;

      if (lastDay.getTime() === today.getTime()) {
        // Stesso giorno: non cambia lo streak
        newStreak = currentStreak;
      } else if (lastDay.getTime() === yesterday.getTime()) {
        // Giorno consecutivo
        newStreak = currentStreak + 1;
      } else {
        // Streak spezzata
        newStreak = 1;
      }
    }

    await this.prisma.user.update({
      where: { id: userId },
      data: { lastLoginAt: now, loginStreak: newStreak },
    });

    return { loginStreak: newStreak, isFirstLogin };
  }
}
