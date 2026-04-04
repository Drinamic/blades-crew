/**
 * seed-bit.ts — Popola TipCatalog con i bit/tip ufficiali.
 *
 * Utilizzo:
 *   npx tsx prisma/seed-bit.ts
 */

import { PrismaClient, EquipmentType } from '@prisma/client';
import * as dotenv from 'dotenv';
import { resolve } from 'path';

dotenv.config({ path: resolve(__dirname, '../.env') });

const prisma = new PrismaClient();

function toSlug(name: string): string {
  return name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
}

const TIP_NAMES: string[] = [
  'accel', 'ball', 'bound-spike', 'cyclone', 'disk-ball', 'dot', 'elevate',
  'flat', 'free-ball', 'free-flat', 'gear-ball', 'gear-flat', 'gear-needle',
  'glide', 'hexa', 'jolt', 'level', 'low-flat', 'low-rush', 'merge',
  'metal-needle', 'needle', 'orb', 'point', 'quake', 'rubber-accel',
  'rush', 'spike', 'taper', 'trans-point', 'under-flat', 'under-needle',
  'unite', 'zap'
];

async function main() {
  console.log(`Seeding ${TIP_NAMES.length} tip nel catalogo...`);

  const data = TIP_NAMES.map((name) => ({
    name,
    slug: toSlug(name),
    type: EquipmentType.BALANCE, // fallback generico
  }));

  const result = await prisma.bitCatalog.createMany({
    data,
    skipDuplicates: true,
  });

  console.log(`✓ ${result.count} tip inseriti (duplicate ignorate).`);
}

main()
  .catch((err) => {
    console.error('Seed fallito:', err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());