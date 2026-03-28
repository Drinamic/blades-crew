import * as bcrypt from 'bcrypt';
import { INestApplication } from '@nestjs/common';
import { PrismaService } from '../../../src/prisma/prisma.service';
import { BladeType, EquipmentType, Role } from '@prisma/client';
import { loginUser, TestUser } from './auth.helper';

// ─── Placeholder image URLs ───────────────────────────────────────────────────

export const PLACEHOLDER = {
  blade:  'https://via.placeholder.com/150?text=Blade',
  racket: 'https://via.placeholder.com/150?text=Racket',
  bit:    'https://via.placeholder.com/150?text=Bit',
  avatar: 'https://via.placeholder.com/150?text=Avatar',
} as const;

// ─── User fixtures ────────────────────────────────────────────────────────────

/**
 * Creates a user directly in the DB (bypasses HTTP to allow role assignment).
 * Returns username/email/password/id and a fresh JWT token.
 */
export async function createUserFixture(
  app: INestApplication,
  opts: {
    username: string;
    email: string;
    password?: string;
    role?: Role;
    avatarUrl?: string;
  },
): Promise<TestUser> {
  const prisma = app.get(PrismaService);
  const password = opts.password ?? 'Password123!';
  const passwordHash = await bcrypt.hash(password, 10);

  const user = await prisma.user.create({
    data: {
      username: opts.username,
      email: opts.email,
      passwordHash,
      role: opts.role ?? Role.USER,
      avatarUrl: opts.avatarUrl ?? PLACEHOLDER.avatar,
    },
  });

  const token = await loginUser(app, opts.email, password);

  return { id: user.id, username: opts.username, email: opts.email, password, token };
}

// ─── Inventory fixtures ───────────────────────────────────────────────────────

export async function createBladeFixture(
  app: INestApplication,
  ownerId: string,
  overrides: Partial<{ name: string; type: BladeType; imageUrl: string }> = {},
) {
  const prisma = app.get(PrismaService);
  return prisma.blade.create({
    data: {
      name: overrides.name ?? 'Test Blade',
      type: overrides.type ?? BladeType.ATTACK,
      imageUrl: overrides.imageUrl ?? PLACEHOLDER.blade,
      ownerId,
    },
  });
}

export async function createRacketFixture(
  app: INestApplication,
  ownerId: string,
  overrides: Partial<{ name: string; type: EquipmentType; imageUrl: string }> = {},
) {
  const prisma = app.get(PrismaService);
  return prisma.racket.create({
    data: {
      name: overrides.name ?? 'Test Racket',
      type: overrides.type ?? EquipmentType.ATTACK,
      imageUrl: overrides.imageUrl ?? PLACEHOLDER.racket,
      ownerId,
    },
  });
}

export async function createTipFixture(
  app: INestApplication,
  ownerId: string,
  overrides: Partial<{ name: string; type: EquipmentType; imageUrl: string }> = {},
) {
  const prisma = app.get(PrismaService);
  return prisma.tip.create({
    data: {
      name: overrides.name ?? 'Test Tip',
      type: overrides.type ?? EquipmentType.STAMINA,
      imageUrl: overrides.imageUrl ?? PLACEHOLDER.bit,
      ownerId,
    },
  });
}

export async function createComboFixture(
  app: INestApplication,
  userId: string,
  overrides: Partial<{ bladeId: string; racketId: string; tipId: string }> = {},
) {
  const prisma = app.get(PrismaService);

  const blade  = overrides.bladeId  ? null : await createBladeFixture(app, userId);
  const racket = overrides.racketId ? null : await createRacketFixture(app, userId);
  const tip    = overrides.tipId    ? null : await createTipFixture(app, userId);

  return prisma.combo.create({
    data: {
      bladeId:  overrides.bladeId  ?? blade!.id,
      racketId: overrides.racketId ?? racket!.id,
      tipId:    overrides.tipId    ?? tip!.id,
      userId,
    },
    include: { blade: true, racket: true, tip: true },
  });
}

// ─── Tournament fixtures ──────────────────────────────────────────────────────

export async function createTournamentFixture(
  app: INestApplication,
  createdById: string,
  overrides: Partial<{
    name: string;
    type: string;
    config: Record<string, unknown>;
  }> = {},
) {
  const prisma = app.get(PrismaService);
  return prisma.tournament.create({
    data: {
      name: overrides.name ?? 'Test Tournament',
      type: (overrides.type ?? 'ROUND_ROBIN') as any,
      config: overrides.config ?? {},
      createdById,
    },
  });
}

/**
 * Full fixture set: 2 regular users + 1 admin, each with a full combo,
 * and a PENDING tournament created by the admin.
 */
export async function buildFullFixture(app: INestApplication) {
  const player1 = await createUserFixture(app, {
    username: 'player1_fx',
    email: 'player1@test.local',
  });
  const player2 = await createUserFixture(app, {
    username: 'player2_fx',
    email: 'player2@test.local',
  });
  const admin = await createUserFixture(app, {
    username: 'admin_fx',
    email: 'admin@test.local',
    role: Role.ADMIN,
  });

  const combo1 = await createComboFixture(app, player1.id);
  const combo2 = await createComboFixture(app, player2.id);

  const tournament = await createTournamentFixture(app, admin.id, {
    name: 'Fixture Tournament',
    type: 'ROUND_ROBIN',
  });

  return { player1, player2, admin, combo1, combo2, tournament };
}
