/**
 * migrate-catalog.ts — Migrazione dati inventario → catalogo
 *
 * Questo script si applica a database che contengono dati PRECEDENTI al
 * refactoring del catalogo (commit 2/3). Esegue:
 *
 * 1. Legge tutte le blade/racket/tip esistenti tramite SQL raw
 *    (le colonne old-schema potrebbero non esistere più nel Prisma client)
 * 2. Crea voci di BladeCatalog/RacketCatalog/TipCatalog univoche per nome
 * 3. Aggiorna il FK bladeCatalogId / racketCatalogId / tipCatalogId su ogni riga
 * 4. Preserva tutti i dati utente (ownerId, statistiche, combos)
 *
 * UTILIZZO:
 *   npx tsx prisma/migrate-catalog.ts
 *
 * PRE-REQUISITI:
 *   - DATABASE_URL configurata in .env
 *   - Il database deve essere nel vecchio schema (con name/type su blades/rackets/tips)
 *   - Eseguire PRIMA di applicare prisma db push con il nuovo schema
 */

import { PrismaClient } from '@prisma/client';
import * as dotenv from 'dotenv';
import { resolve } from 'path';

dotenv.config({ path: resolve(__dirname, '../.env') });

const prisma = new PrismaClient();

// ─── Utility ─────────────────────────────────────────────────────────────────

/** Converte un nome in slug URL-safe (es. "Hell Scythe" → "hell-scythe") */
function toSlug(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[àáâäãåā]/g, 'a')
    .replace(/[èéêëē]/g, 'e')
    .replace(/[ìíîïī]/g, 'i')
    .replace(/[òóôöõøō]/g, 'o')
    .replace(/[ùúûüū]/g, 'u')
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

/** Garantisce uno slug unico aggiungendo un suffisso numerico se necessario */
function uniqueSlug(base: string, existing: Set<string>): string {
  let slug = base;
  let counter = 2;
  while (existing.has(slug)) {
    slug = `${base}-${counter++}`;
  }
  existing.add(slug);
  return slug;
}

// ─── Tipi row raw ─────────────────────────────────────────────────────────────

interface OldBlade {
  id: string;
  name: string;
  type: string;
  description: string | null;
  weight: number;
  balance: number;
  stamina: number;
  power: number;
  burst: number;
}

interface OldRacket {
  id: string;
  name: string;
  type: string;
  description?: string | null;
}

interface OldTip {
  id: string;
  name: string;
  type: string;
  description?: string | null;
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  console.log('🔄 Avvio migrazione catalogo...\n');

  // ── 1. BLADE ──────────────────────────────────────────────────────────────
  const oldBlades = await prisma.$queryRaw<OldBlade[]>`
    SELECT id, name, type, description, weight, balance, stamina, power, burst
    FROM blades
    WHERE "bladeCatalogId" IS NULL
  `;

  if (oldBlades.length > 0) {
    console.log(`⚔️  Trovate ${oldBlades.length} blade da migrare...`);

    const bladeSlugSet = new Set<string>();
    // Carica slug già esistenti nel catalogo
    const existingBladeSlugs = await prisma.bladeCatalog.findMany({ select: { slug: true } });
    existingBladeSlugs.forEach((b) => bladeSlugSet.add(b.slug));

    // Raggruppa per nome (un catalog entry per nome univoco)
    const bladeByName = new Map<string, OldBlade>();
    for (const b of oldBlades) {
      if (!bladeByName.has(b.name)) bladeByName.set(b.name, b);
    }

    const bladeCatalogMap = new Map<string, string>(); // name → catalogId

    for (const [name, blade] of bladeByName) {
      // Cerca se esiste già nel catalogo
      let catalog = await prisma.bladeCatalog.findFirst({ where: { name } });

      if (!catalog) {
        const slug = uniqueSlug(toSlug(name), bladeSlugSet);
        catalog = await prisma.bladeCatalog.create({
          data: {
            name,
            slug,
            type: blade.type as never,
            description: blade.description ?? undefined,
            weight:  blade.weight  ?? 0,
            balance: blade.balance ?? 0,
            stamina: blade.stamina ?? 0,
            power:   blade.power   ?? 0,
            burst:   blade.burst   ?? 0,
          },
        });
        console.log(`  ✅ BladeCatalog creato: "${name}" (slug: ${slug})`);
      } else {
        console.log(`  ♻️  BladeCatalog esistente: "${name}"`);
      }

      bladeCatalogMap.set(name, catalog.id);
    }

    // Aggiorna ogni blade con il catalogId
    for (const blade of oldBlades) {
      const catalogId = bladeCatalogMap.get(blade.name)!;
      await prisma.$executeRaw`
        UPDATE blades SET "bladeCatalogId" = ${catalogId} WHERE id = ${blade.id}
      `;
    }
    console.log(`  ✅ ${oldBlades.length} blade aggiornate con bladeCatalogId\n`);
  } else {
    console.log('⚔️  Nessuna blade da migrare (già migrate o tabella vuota)\n');
  }

  // ── 2. RACKET ─────────────────────────────────────────────────────────────
  const oldRackets = await prisma.$queryRaw<OldRacket[]>`
    SELECT id, name, type
    FROM rackets
    WHERE "racketCatalogId" IS NULL
  `;

  if (oldRackets.length > 0) {
    console.log(`🛡️  Trovati ${oldRackets.length} racket da migrare...`);

    const racketSlugSet = new Set<string>();
    const existingRacketSlugs = await prisma.racketCatalog.findMany({ select: { slug: true } });
    existingRacketSlugs.forEach((r) => racketSlugSet.add(r.slug));

    const racketByName = new Map<string, OldRacket>();
    for (const r of oldRackets) {
      if (!racketByName.has(r.name)) racketByName.set(r.name, r);
    }

    const racketCatalogMap = new Map<string, string>();

    for (const [name, racket] of racketByName) {
      let catalog = await prisma.racketCatalog.findFirst({ where: { name } });

      if (!catalog) {
        const slug = uniqueSlug(toSlug(name), racketSlugSet);
        catalog = await prisma.racketCatalog.create({
          data: { name, slug, type: racket.type as never },
        });
        console.log(`  ✅ RacketCatalog creato: "${name}" (slug: ${slug})`);
      } else {
        console.log(`  ♻️  RacketCatalog esistente: "${name}"`);
      }
      racketCatalogMap.set(name, catalog.id);
    }

    for (const racket of oldRackets) {
      const catalogId = racketCatalogMap.get(racket.name)!;
      await prisma.$executeRaw`
        UPDATE rackets SET "racketCatalogId" = ${catalogId} WHERE id = ${racket.id}
      `;
    }
    console.log(`  ✅ ${oldRackets.length} racket aggiornati con racketCatalogId\n`);
  } else {
    console.log('🛡️  Nessun racket da migrare\n');
  }

  // ── 3. TIP ────────────────────────────────────────────────────────────────
  const oldTips = await prisma.$queryRaw<OldTip[]>`
    SELECT id, name, type
    FROM tips
    WHERE "tipCatalogId" IS NULL
  `;

  if (oldTips.length > 0) {
    console.log(`💠  Trovati ${oldTips.length} tip da migrare...`);

    const tipSlugSet = new Set<string>();
    const existingTipSlugs = await prisma.bitCatalog.findMany({ select: { slug: true } });
    existingTipSlugs.forEach((t) => tipSlugSet.add(t.slug));

    const tipByName = new Map<string, OldTip>();
    for (const t of oldTips) {
      if (!tipByName.has(t.name)) tipByName.set(t.name, t);
    }

    const tipCatalogMap = new Map<string, string>();

    for (const [name, tip] of tipByName) {
      let catalog = await prisma.bitCatalog.findFirst({ where: { name } });

      if (!catalog) {
        const slug = uniqueSlug(toSlug(name), tipSlugSet);
        catalog = await prisma.bitCatalog.create({
          data: { name, slug, type: tip.type as never },
        });
        console.log(`  ✅ TipCatalog creato: "${name}" (slug: ${slug})`);
      } else {
        console.log(`  ♻️  TipCatalog esistente: "${name}"`);
      }
      tipCatalogMap.set(name, catalog.id);
    }

    for (const tip of oldTips) {
      const catalogId = tipCatalogMap.get(tip.name)!;
      await prisma.$executeRaw`
        UPDATE tips SET "tipCatalogId" = ${catalogId} WHERE id = ${tip.id}
      `;
    }
    console.log(`  ✅ ${oldTips.length} tip aggiornati con tipCatalogId\n`);
  } else {
    console.log('💠  Nessun tip da migrare\n');
  }

  console.log('✅ Migrazione completata con successo!');
  console.log('   Puoi ora eseguire: npx prisma db push');
}

main()
  .catch((err) => {
    console.error('❌ Migrazione fallita:', err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
