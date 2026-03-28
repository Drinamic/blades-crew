/**
 * Global teardown: runs once after all integration test suites complete.
 * The per-suite cleanup (deleteMany) is done in each spec's afterAll.
 * This file is intentionally minimal.
 */
export default async function globalTeardown() {
  console.log('\n[Global Teardown] Integration test run complete.');
}
