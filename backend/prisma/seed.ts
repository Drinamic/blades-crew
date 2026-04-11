/**
 * seed.ts — Seed unificato da seed-data.json
 *
 * Popola:
 *   - BladeCatalog   (blade ufficiali)
 *   - BitCatalog     (tip/bit ufficiali)
 *   - RacketCatalog  (ratchet ufficiali)
 *   - Mission        (missioni di gioco)
 *   - Avatar         (catalogo avatar globale)
 *   - AvatarCatalog  (assegnazione avatar agli utenti esistenti)
 *
 * Utilizzo:
 *   npx tsx prisma/seed.ts
 */

import { PrismaClient, BladeType, EquipmentType, MissionType } from '@prisma/client';
import * as dotenv from 'dotenv';
import { resolve } from 'path';
import seedData from './seed-data.json';

dotenv.config({ path: resolve(__dirname, '../.env') });

const prisma = new PrismaClient();

// ── Tipi locali derivati dal JSON ─────────────────────────────────────────────

interface BitEntry {
  name: string;
  slug: string;
  type: string;
}

interface RatchetEntry {
  name: string;
  slug: string;
  type: string;
}

interface MissionCondition {
  type: string;
  target: number;
}

interface MissionReward {
  type: 'avatar' | 'points';
  avatarId?: string | null;
  points?: number;
}

interface MissionEntry {
  name: string;
  description: string;
  type: string;
  condition: MissionCondition;
  reward: MissionReward | null;
}

interface BladeEntry {
  name: string;
  slug: string;
  type: string;
}

interface AvatarEntry {
  name: string;
  imageKey: string;
  isStarter: boolean;
  rarity: string;
}

// ── Helper: mappa string → enum ───────────────────────────────────────────────

function toEquipmentType(value: string): EquipmentType {
  const map: Record<string, EquipmentType> = {
    ATTACK:   EquipmentType.ATTACK,
    DEFENSE:  EquipmentType.DEFENSE,
    STAMINA:  EquipmentType.STAMINA,
    BALANCE:  EquipmentType.BALANCE,
    EXTREME:  EquipmentType.EXTREME,
  };
  const result = map[value.toUpperCase()];
  if (!result) throw new Error(`EquipmentType non valido: "${value}"`);
  return result;
}

function toMissionType(value: string): MissionType {
  const map: Record<string, MissionType> = {
    DAILY:      MissionType.DAILY,
    WEEKLY:     MissionType.WEEKLY,
    TOURNAMENT: MissionType.TOURNAMENT,
  };
  const result = map[value.toUpperCase()];
  if (!result) throw new Error(`MissionType non valido: "${value}"`);
  return result;
}

// ── Seeder functions ──────────────────────────────────────────────────────────

async function seedBlades(blades: BladeEntry[]) {
  console.log(`\n⏳ Seeding ${blades.length} blade nel catalogo...`);

  const result = await prisma.bladeCatalog.createMany({
    data: blades.map((b) => ({
      name: b.name,
      slug: b.slug,
      type: b.type as BladeType,
    })),
    skipDuplicates: true,
  });

  console.log(`✓ ${result.count} blade inserite (duplicate ignorati).`);
}

async function seedBits(bits: BitEntry[]) {
  console.log(`\n⏳ Seeding ${bits.length} bit nel catalogo...`);

  const result = await prisma.bitCatalog.createMany({
    data: bits.map((b) => ({
      name: b.name,
      slug: b.slug,
      type: toEquipmentType(b.type),
    })),
    skipDuplicates: true,
  });

  console.log(`✓ ${result.count} bit inseriti (duplicate ignorati).`);
}

async function seedRatchets(ratchets: RatchetEntry[]) {
  console.log(`\n⏳ Seeding ${ratchets.length} ratchet nel catalogo...`);

  const result = await prisma.racketCatalog.createMany({
    data: ratchets.map((r) => ({
      name: r.name,
      slug: r.slug,
      type: toEquipmentType(r.type),
    })),
    skipDuplicates: true,
  });

  console.log(`✓ ${result.count} ratchet inseriti (duplicate ignorati).`);
}

async function seedMissions(missions: MissionEntry[]) {
  console.log(`\n⏳ Seeding ${missions.length} missioni...`);

  let created = 0;
  let updated = 0;
  let skipped = 0;

  for (const m of missions) {
    // Risolvi il rewardAvatarId dal nome avatar (se presente)
    let rewardAvatarId: string | null = null;

    if (m.reward?.type === 'avatar' && m.reward.avatarId) {
      const avatar = await prisma.avatar.findFirst({
        where: { name: m.reward.avatarId },
        select: { id: true },
      });

      if (avatar) {
        rewardAvatarId = avatar.id;
      } else {
        console.warn(
          `  ⚠ Avatar "${m.reward.avatarId}" non trovato per la missione "${m.name}" — reward ignorato.`,
        );
      }
    }

    const existing = await prisma.mission.findFirst({ where: { name: m.name } });

    if (existing) {
      // Aggiorna il rewardAvatarId se è cambiato rispetto al DB
      if (existing.rewardAvatarId !== rewardAvatarId) {
        await prisma.mission.update({
          where: { id: existing.id },
          data:  { rewardAvatarId },
        });
        updated++;
      } else {
        skipped++;
      }
      continue;
    }

    await prisma.mission.create({
      data: {
        name:           m.name,
        description:    m.description,
        type:           toMissionType(m.type),
        condition:      m.condition as object,
        rewardAvatarId,
        isActive:       true,
      },
    });

    created++;
  }

  console.log(`✓ ${created} missioni create, ${updated} aggiornate, ${skipped} invariate.`);
}

async function seedAvatars(avatars: AvatarEntry[]) {
  console.log(`\n⏳ Seeding ${avatars.length} avatar nel catalogo globale...`);

  const result = await prisma.avatar.createMany({
    data: avatars.map((a) => ({
      name:      a.name,
      imageKey:  a.imageKey,
      isStarter: a.isStarter,
      rarity:    a.rarity,
    })),
    skipDuplicates: true,
  });

  console.log(`✓ ${result.count} avatar inseriti (duplicate ignorati).`);

  // ── Assegna avatar catalog a tutti gli utenti esistenti ───────────────────
  const users = await prisma.user.findMany({ select: { id: true } });
  const allAvatars = await prisma.avatar.findMany();

  if (users.length === 0) {
    console.log('ℹ Nessun utente trovato — AvatarCatalog verrà popolato alla registrazione.');
    return;
  }

  console.log(`\n⏳ Assegnazione AvatarCatalog a ${users.length} utenti...`);

  const now = new Date();
  let count = 0;

  for (const user of users) {
    const records = allAvatars.map((avatar) => ({
      userId:     user.id,
      avatarId:   avatar.id,
      unlocked:   avatar.isStarter,
      unlockedAt: avatar.isStarter ? now : null,
      equipped:   false,
    }));

    const res = await prisma.avatarCatalog.createMany({
      data: records,
      skipDuplicates: true,
    });
    count += res.count;
  }

  console.log(`✓ ${count} record AvatarCatalog inseriti.`);
}

// ── Main ──────────────────────────────────────────────────────────────────────

async function main() {
  console.log('🚀 Avvio seed unificato da seed-data.json...');

  await seedBlades(seedData.blades as BladeEntry[]);
  await seedBits(seedData.bits as BitEntry[]);
  await seedRatchets(seedData.ratchets as RatchetEntry[]);
  await seedMissions(seedData.missions as MissionEntry[]);
  await seedAvatars(seedData.avatars as AvatarEntry[]);

  console.log('\n✅ Seed completato.');
}

main()
  .catch((err) => {
    console.error('❌ Seed fallito:', err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());