/**
 * seed-missions.ts — Popola il DB con le missioni di gioco.
 *
 * Utilizzo:
 *   npx tsx prisma/seed-missions.ts
 */

import { PrismaClient, MissionType } from '@prisma/client';
import * as dotenv from 'dotenv';
import { resolve } from 'path';

dotenv.config({ path: resolve(__dirname, '../.env') });

const prisma = new PrismaClient();

const MISSIONS: Array<{
  name: string;
  description: string;
  type: MissionType;
  condition: object;
}> = [
  // ── Primo contatto ─────────────────────────────────────────────────────────
  {
    name: 'Primo Accesso',
    description: 'Accedi all\'app per la prima volta.',
    type: MissionType.TOURNAMENT,
    condition: { type: 'firstLogin', target: 1 },
  },
  {
    name: 'Prima Sfida',
    description: 'Gioca il tuo primo match.',
    type: MissionType.TOURNAMENT,
    condition: { type: 'firstMatch', target: 1 },
  },

  // ── Match ──────────────────────────────────────────────────────────────────
  {
    name: 'Guerriero',
    description: 'Gioca 5 match (vinti o persi).',
    type: MissionType.WEEKLY,
    condition: { type: 'matchesPlayed', target: 5 },
  },
  {
    name: 'Campione',
    description: 'Vinci 3 match.',
    type: MissionType.WEEKLY,
    condition: { type: 'matchesWon', target: 3 },
  },
  {
    name: 'Maestro del Ring',
    description: 'Vinci 10 match in totale.',
    type: MissionType.TOURNAMENT,
    condition: { type: 'matchesWon', target: 10 },
  },

  // ── Round ──────────────────────────────────────────────────────────────────
  {
    name: 'Resistente',
    description: 'Gioca 20 round.',
    type: MissionType.WEEKLY,
    condition: { type: 'roundsPlayed', target: 20 },
  },
  {
    name: 'Preciso',
    description: 'Vinci 10 round.',
    type: MissionType.WEEKLY,
    condition: { type: 'roundsWon', target: 10 },
  },

  // ── Finish speciali ────────────────────────────────────────────────────────
  {
    name: 'Dominio Totale',
    description: 'Ottieni 3 finish di qualsiasi tipo come vincitore.',
    type: MissionType.DAILY,
    condition: { type: 'anyFinish', target: 3 },
  },
  {
    name: 'Collezionista',
    description: 'Ottieni almeno un finish di tutti e 4 i tipi (Spin, Over, Burst, Extreme).',
    type: MissionType.TOURNAMENT,
    condition: { type: 'allFinishTypes', target: 4 },
  },
  {
    name: 'Schiacciante',
    description: 'Ottieni 2 Burst Finish in un singolo match.',
    type: MissionType.WEEKLY,
    condition: { type: 'multiBurst', target: 2 },
  },
  {
    name: 'Limite Estremo',
    description: 'Ottieni 3 Extreme Finish.',
    type: MissionType.WEEKLY,
    condition: { type: 'extremeFinish', target: 3 },
  },
  {
    name: 'Esplosivo',
    description: 'Ottieni 5 Burst Finish.',
    type: MissionType.TOURNAMENT,
    condition: { type: 'burstFinish', target: 5 },
  },

  // ── Vittorie speciali ──────────────────────────────────────────────────────
  {
    name: 'Match Perfetto',
    description: 'Vinci un match senza che l\'avversario conquisti nessun round.',
    type: MissionType.TOURNAMENT,
    condition: { type: 'perfectMatch', target: 1 },
  },

  // ── Login ──────────────────────────────────────────────────────────────────
  {
    name: 'Fedele',
    description: 'Accedi per 3 giorni consecutivi.',
    type: MissionType.WEEKLY,
    condition: { type: 'dailyStreak', target: 3 },
  },
  {
    name: 'Devoto',
    description: 'Accedi per 7 giorni consecutivi.',
    type: MissionType.WEEKLY,
    condition: { type: 'dailyStreak', target: 7 },
  },

  // ── Tornei ─────────────────────────────────────────────────────────────────
  {
    name: 'Partecipante',
    description: 'Partecipa a un torneo.',
    type: MissionType.TOURNAMENT,
    condition: { type: 'tournamentParticipation', target: 1 },
  },
  {
    name: 'Campione del Torneo',
    description: 'Vinci un torneo.',
    type: MissionType.TOURNAMENT,
    condition: { type: 'tournamentWin', target: 1 },
  },
];

async function main() {
  console.log('🎯 Seeding missions...');

  let created = 0;
  let skipped = 0;

  for (const m of MISSIONS) {
    const existing = await prisma.mission.findFirst({ where: { name: m.name } });
    if (existing) {
      skipped++;
      continue;
    }
    await prisma.mission.create({ data: m });
    created++;
  }

  console.log(`✅ Missioni: ${created} create, ${skipped} già esistenti.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
