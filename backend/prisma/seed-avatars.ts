/**
 * seed-avatars.ts — Popola il catalogo Avatar globale.
 *
 * Utilizzo:
 *   npx tsx prisma/seed-avatars.ts
 */

import { PrismaClient } from '@prisma/client';
import * as dotenv from 'dotenv';
import { resolve } from 'path';

dotenv.config({ path: resolve(__dirname, '../.env') });

const prisma = new PrismaClient();

interface AvatarSeed {
  name: string;
  imageKey: string;
  isStarter: boolean;
  description?: string;
  rarity?: string;
}

const AVATARS: AvatarSeed[] = [
  { name: 'Dragoon',       imageKey: 'dragoon.jpg',          isStarter: true,  rarity: 'common' },
  { name: 'Dranzer',       imageKey: 'dranzer.jpg',          isStarter: true,  rarity: 'common' },
  { name: 'Driger',        imageKey: 'driger-1.jpg',         isStarter: true,  rarity: 'common' },
  { name: 'Driger Alt',    imageKey: 'driger-2.jpg',         isStarter: false, rarity: 'uncommon' },
  { name: 'Kai Hiwatari',  imageKey: 'kai-hiwatari-1.jpg',   isStarter: false, rarity: 'rare' },
  { name: 'Kai Hiwatari Alt', imageKey: 'kai-hiwatari-2.jpg', isStarter: false, rarity: 'rare' },
  { name: 'Ray Kon',       imageKey: 'ray-kon-1.jpg',        isStarter: false, rarity: 'rare' },
  { name: 'Ray Kon Alt',   imageKey: 'ray-kon-2.jpg',        isStarter: false, rarity: 'rare' },
  { name: 'Max Tate',      imageKey: 'max-tate-1.jpg',       isStarter: false, rarity: 'uncommon' },
  { name: 'Takao Aoki',    imageKey: 'takao-aoki-1.jpg',     isStarter: false, rarity: 'uncommon' },
  { name: 'Tsubasa Otori', imageKey: 'tsubasa-otori.jpg',    isStarter: false, rarity: 'epic' },
  { name: 'Shu Kurenai',   imageKey: 'shu-Kurenai.jpg',      isStarter: false, rarity: 'epic' },
  { name: 'Lain Valhalla', imageKey: 'lain-valhalla.jpg',    isStarter: false, rarity: 'legendary' },
  { name: 'Daigo Kurogami', imageKey: 'daigo-kKurogami-1.jpg', isStarter: false, rarity: 'rare' },
  { name: 'Manab Saien',   imageKey: 'manab-saien-1.jpg',    isStarter: false, rarity: 'uncommon' },
  { name: 'Manab Saien Alt', imageKey: 'manab-saien-2.jpg',  isStarter: false, rarity: 'uncommon' },
];

async function main() {
  console.log(`Seeding ${AVATARS.length} avatar nel catalogo globale...`);

  const result = await prisma.avatar.createMany({
    data: AVATARS,
    skipDuplicates: true,
  });

  console.log(`✓ ${result.count} avatar inseriti (duplicate ignorati).`);
}

main()
  .catch((err) => {
    console.error('Seed avatar fallito:', err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
