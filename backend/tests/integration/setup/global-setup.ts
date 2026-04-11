import { execSync } from 'child_process';
import * as path from 'path';
import * as fs from 'fs';

/**
 * Global setup: loads .env.test, sets DATABASE_URL, runs prisma migrate deploy.
 * Runs once before all integration test suites.
 */
export default async function globalSetup() {
  // Load .env.test into process.env
  const envTestPath = path.resolve(__dirname, '../../../.env.test');
  if (fs.existsSync(envTestPath)) {
    const lines = fs.readFileSync(envTestPath, 'utf-8').split('\n');
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx === -1) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      const val = trimmed.slice(eqIdx + 1).trim().replace(/^"(.*)"$/, '$1');
      process.env[key] = val;
    }
  }

  // Ensure DATABASE_URL points to test DB
  if (!process.env.DATABASE_URL?.includes('5433') && !process.env.DATABASE_URL?.includes('test')) {
    throw new Error(
      'DATABASE_URL does not look like a test database. ' +
      'Set DATABASE_URL in .env.test or environment before running integration tests.',
    );
  }

  const backendRoot = path.resolve(__dirname, '../../../');
  const migrationsDir = path.resolve(backendRoot, 'prisma/migrations');
  const hasMigrations = fs.existsSync(migrationsDir) && fs.readdirSync(migrationsDir).length > 0;
  const prismaCmd = hasMigrations ? 'npx prisma migrate deploy' : 'npx prisma db push';

  console.log(`\n[Global Setup] Applying schema to test DB (${hasMigrations ? 'migrate deploy' : 'db push'})...`);
  try {
    execSync(prismaCmd, {
      cwd: backendRoot,
      env: { ...process.env },
      stdio: 'inherit',
    });
    console.log('[Global Setup] Schema applied.\n');
  } catch (err) {
    console.error('[Global Setup] Schema apply failed:', err);
    throw err;
  }
}
