import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AuthService } from './auth.service';
import { PrismaService } from '../prisma/prisma.service';
import { MissionEngineService } from '../missions/mission-engine.service';
import { MissionsService } from '../missions/missions.service';
import { createPrismaMock } from '../test/prisma-mock.factory';
import { userFixture, IDS } from '../test/fixtures';
import * as bcrypt from 'bcrypt';

// Mock bcrypt per evitare l'overhead del hashing nei test
jest.mock('bcrypt', () => ({
  hash: jest.fn().mockResolvedValue('$2b$10$hashedpassword'),
  compare: jest.fn(),
}));

describe('AuthService', () => {
  let service: AuthService;
  let prisma: ReturnType<typeof createPrismaMock>;
  let jwtService: jest.Mocked<JwtService>;

  beforeEach(async () => {
    prisma = createPrismaMock();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: prisma },
        { provide: MissionEngineService, useValue: { assignMissionsToUser: jest.fn().mockResolvedValue(undefined), updateAfterLogin: jest.fn().mockResolvedValue(undefined) } },
        { provide: MissionsService, useValue: { assignMissionsToUser: jest.fn().mockResolvedValue(undefined), renewExpiredMissions: jest.fn().mockResolvedValue(undefined) } },
        {
          provide: JwtService,
          useValue: { sign: jest.fn().mockReturnValue('mock-jwt-token') },
        },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    jwtService = module.get(JwtService);
  });

  afterEach(() => jest.clearAllMocks());

  // ─── register ─────────────────────────────────────────────────────────────

  describe('register', () => {
    it('crea un utente e restituisce un accessToken', async () => {
      prisma.user.findFirst.mockResolvedValue(null);
      prisma.user.create.mockResolvedValue(userFixture);

      const result = await service.register({
        username: 'player1',
        email: 'player1@test.com',
        password: 'password123',
      });

      expect(prisma.user.create).toHaveBeenCalled();
      expect(result).toEqual({ accessToken: 'mock-jwt-token' });
    });

    it('lancia ConflictException se username già in uso', async () => {
      prisma.user.findFirst.mockResolvedValue({
        ...userFixture,
        username: 'player1',
      });

      await expect(
        service.register({ username: 'player1', email: 'new@test.com', password: 'pass' }),
      ).rejects.toThrow(ConflictException);
    });

    it('lancia ConflictException se email già in uso', async () => {
      prisma.user.findFirst.mockResolvedValue({
        ...userFixture,
        username: 'different',
        email: 'player1@test.com',
      });

      await expect(
        service.register({ username: 'newuser', email: 'player1@test.com', password: 'pass' }),
      ).rejects.toThrow(ConflictException);
    });
  });

  // ─── login ─────────────────────────────────────────────────────────────────

  describe('login', () => {
    it('autentica e restituisce accessToken con credenziali valide', async () => {
      prisma.user.findFirst.mockResolvedValue(userFixture);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);

      const result = await service.login({
        identifier: 'player1',
        password: 'password123',
      });

      expect(result).toEqual({ accessToken: 'mock-jwt-token' });
      expect(jwtService.sign).toHaveBeenCalledWith(
        expect.objectContaining({ sub: IDS.USER_1 }),
      );
    });

    it('lancia UnauthorizedException se utente non trovato', async () => {
      prisma.user.findFirst.mockResolvedValue(null);

      await expect(
        service.login({ identifier: 'ghost', password: 'pass' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('lancia UnauthorizedException se password errata', async () => {
      prisma.user.findFirst.mockResolvedValue(userFixture);
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);

      await expect(
        service.login({ identifier: 'player1', password: 'wrongpass' }),
      ).rejects.toThrow(UnauthorizedException);
    });
  });
});
