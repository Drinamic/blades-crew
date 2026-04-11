import { INestApplication } from '@nestjs/common';
import { PrismaService } from '../../../src/prisma/prisma.service';
import { resetSharedCatalogIds } from '../helpers/fixtures';

/**
 * Truncates all tables in dependency-safe order.
 * Call in beforeAll / afterAll of each spec suite.
 */
export async function cleanDatabase(app: INestApplication): Promise<void> {
  const prisma = app.get(PrismaService);

  await prisma.$transaction([
    prisma.round.deleteMany(),
    prisma.match.deleteMany(),
    prisma.tournamentStanding.deleteMany(),
    prisma.tournamentRegistrationCombo.deleteMany(),
    prisma.tournamentRegistration.deleteMany(),
    prisma.tournament.deleteMany(),
    prisma.userMission.deleteMany(),
    prisma.userBadge.deleteMany(),
    prisma.mission.deleteMany(),
    prisma.badge.deleteMany(),
    prisma.combo.deleteMany(),
    prisma.tip.deleteMany(),
    prisma.racket.deleteMany(),
    prisma.blade.deleteMany(),
    prisma.user.deleteMany(),
    (prisma as any).bladeCatalog.deleteMany(),
    (prisma as any).racketCatalog.deleteMany(),
    (prisma as any).tipCatalog.deleteMany(),
  ]);

  resetSharedCatalogIds();
}
