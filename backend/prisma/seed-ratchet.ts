/**
 * seed-ratchet.ts — Popola RacketCatalog con i ratchet ufficiali.
 *
 * Utilizzo:
 *   npx tsx prisma/seed-ratchet.ts
 */

import { PrismaClient, EquipmentType } from '@prisma/client';
import * as dotenv from 'dotenv';
import { resolve } from 'path';

dotenv.config({ path: resolve(__dirname, '../.env') });

const prisma = new PrismaClient();

function toSlug(name: string): string {
  return name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
}

const RATCHET_NAMES: string[] = [
  'm-85', '9-80', '9-60', '7-80', '6-70', '5-80', '5-60', '4-80',
  '4-70', '4-60', '3-80', '3-60', '2-80', '2-60', '1-70', '9-70',
  '9-65', '7-70', '7-60', '7-55', '5-70', '4-50', '3-85', '3-70',
  '2-70', '1-80', '1-60', '0-80', '0-70'
];

async function main() {
  console.log(`Seeding ${RATCHET_NAMES.length} ratchet nel catalogo...`);

  const data = RATCHET_NAMES.map((name) => ({
    name,
    slug: toSlug(name),
    type: EquipmentType.BALANCE, // fallback generico
  }));

  const result = await prisma.racketCatalog.createMany({
    data,
    skipDuplicates: true,
  });

  console.log(`✓ ${result.count} ratchet inseriti (duplicate ignorate).`);
}

main()
  .catch((err) => {
    console.error('Seed fallito:', err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());