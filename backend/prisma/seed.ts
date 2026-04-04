/**
 * seed.ts — Popola BladeCatalog con le blade ufficiali.
 *
 * Utilizzo:
 *   npm run db:seed
 *   oppure: npx tsx prisma/seed.ts
 */

import { PrismaClient, BladeType } from '@prisma/client';
import * as dotenv from 'dotenv';
import { resolve } from 'path';

dotenv.config({ path: resolve(__dirname, '../.env') });

const prisma = new PrismaClient();

function toSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '');
}

const BLADE_NAMES: string[] = [
  'Aero Pegasus',
  'Bear Scratch',
  'Bite Croc',
  'Black Shell',
  'Brace Triceratops',
  'Clock Mirage',
  'Cobalt Drake',
  'Cobalt Dragoon',
  'Crimson Garuda',
  'Draciel S',
  'Dragoon Storm',
  'Dran Buster',
  'Dran Dagger',
  'Sword Dran',
  'Dranzer S',
  'Driger S',
  'Ghost Circle',
  'Gill Shark',
  'Hells Chain',
  'Hells Hammer',
  'Hells Reaper',
  'Hells Scythe',
  'Hover Wyvern',
  'Impact Drake',
  'Knife Shinobi',
  'Knight Lance',
  'Knight Mail',
  'Knight Shield',
  'Leon Claw',
  'Leon Crest',
  'Lightning L-Drago (Rapid-Hit)',
  'Lightning L-Drago (Upper)',
  'Mammoth Tusk',
  'Meteor Dragoon',
  'Mummy Curse',
  'Orochi Cluster',
  'Pegasus Blast',
  'Phoenix Feather',
  'Phoenix Rudder',
  'Phoenix Wing',
  'Ptera Swing',
  'Rhino Horn',
  'Ridge Triceratops',
  'Rock Golem',
  'Rock Leone',
  'Samurai Calibur',
  'Samurai Saber',
  'Savage Bear',
  'Scorpio Spear',
  'Shark Edge',
  'Shark Scale',
  'Shelter Drake',
  'Shinobi Shadow',
  'Silver Cobalt Drake',
  'Sterling Wolf',
  'Sphinx Cowl',
  'Steel Samurai',
  'Storm Pegasus',
  'Tackle Goat',
  'Talon Ptera',
  'Tyranno Roar',
  'Tyranno Beat',
  'Unicorn Sting',
  'Victory Valkyrie',
  'Viper Tail',
  'Weiss Tiger',
  'Whale Wave',
  'Wizard Arrow',
  'Wizard Rod',
  'Wizard Wand',
  'Wyvern Gale',
  'Xeno Xcalibur',
  'Yell Kong',
];

async function main() {
  // ── Blade catalog ────────────────────────────────────────────────────────
  console.log(`Seeding ${BLADE_NAMES.length} blade nel catalogo...`);

  const bladeData = BLADE_NAMES.map((name) => ({
    name,
    slug: toSlug(name),
    type: BladeType.BALANCE,
  }));

  const bladeResult = await prisma.bladeCatalog.createMany({
    data: bladeData,
    skipDuplicates: true,
  });

  console.log(`✓ ${bladeResult.count} blade inserite (duplicate ignorate).`);

  // ── Avatar catalog (per-utente) ───────────────────────────────────────────
  const users = await prisma.user.findMany({ select: { id: true } });
  const allAvatars = await prisma.avatar.findMany();

  if (allAvatars.length > 0) {
    console.log(
      `Seeding avatar catalog per ${users.length} utenti (${allAvatars.length} avatar ciascuno)...`,
    );

    const now = new Date();
    let avatarCount = 0;

    for (const user of users) {
      const records = allAvatars.map((avatar) => ({
        userId: user.id,
        avatarId: avatar.id,
        unlocked: avatar.isStarter,
        unlockedAt: avatar.isStarter ? now : null,
        equipped: false,
      }));

      const result = await prisma.avatarCatalog.createMany({
        data: records,
        skipDuplicates: true,
      });
      avatarCount += result.count;
    }

    console.log(`✓ ${avatarCount} record avatar inseriti (duplicate ignorati).`);
  } else {
    console.log('ℹ Avatar globali non trovati — esegui prima seed-avatars.ts');
  }
}

main()
  .catch((err) => {
    console.error('Seed fallito:', err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
