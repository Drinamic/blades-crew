#!/usr/bin/env bash
# =============================================================================
# run-tests.sh — Script di test completo per blades-crew backend
# =============================================================================
#
# Esegue:
#   1. Unit test (jest, con mock Prisma — no Docker richiesto)
#   2. Opzionalmente: e2e test su DB reale (richiede Docker)
#
# Utilizzo:
#   ./scripts/run-tests.sh              # solo unit test
#   ./scripts/run-tests.sh --e2e        # unit + e2e (avvia Docker automaticamente)
#   ./scripts/run-tests.sh --coverage   # unit test con report copertura
#
# =============================================================================

set -euo pipefail

# ─── Colori output ────────────────────────────────────────────────────────────
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# ─── Variabili ────────────────────────────────────────────────────────────────
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
BACKEND_DIR="$PROJECT_ROOT/backend"
COMPOSE_TEST="$PROJECT_ROOT/docker-compose.test.yml"

RUN_E2E=false
SHOW_COVERAGE=false

# ─── Parse args ───────────────────────────────────────────────────────────────
for arg in "$@"; do
  case $arg in
    --e2e)       RUN_E2E=true ;;
    --coverage)  SHOW_COVERAGE=true ;;
    --help|-h)
      echo "Utilizzo: $0 [--e2e] [--coverage]"
      exit 0
      ;;
  esac
done

# ─── Funzioni helper ──────────────────────────────────────────────────────────

log_step() { echo -e "${BLUE}▶ $1${NC}"; }
log_ok()   { echo -e "${GREEN}✓ $1${NC}"; }
log_warn() { echo -e "${YELLOW}⚠ $1${NC}"; }
log_err()  { echo -e "${RED}✗ $1${NC}"; }

cleanup_docker() {
  if [ "$RUN_E2E" = true ]; then
    log_step "Pulizia container di test..."
    docker compose -f "$COMPOSE_TEST" down -v 2>/dev/null || true
    log_ok "Container rimossi"
  fi
}

# Cleanup su uscita (anche in caso di errore)
trap cleanup_docker EXIT

# ─── Step 1: Build TypeScript ─────────────────────────────────────────────────
log_step "Build TypeScript..."
cd "$BACKEND_DIR"
npm run build
log_ok "Build completato"

# ─── Step 2: Unit test ────────────────────────────────────────────────────────
log_step "Esecuzione unit test..."

if [ "$SHOW_COVERAGE" = true ]; then
  npm run test:cov
else
  npm run test:ci
fi

log_ok "Unit test completati"

# ─── Step 3: E2E test (opzionale) ─────────────────────────────────────────────
if [ "$RUN_E2E" = true ]; then
  log_step "Avvio stack Docker di test..."

  docker compose -f "$COMPOSE_TEST" up -d --wait

  log_ok "Container pronti"

  # Variabili d'ambiente per il DB di test
  export DATABASE_URL="postgresql://beyblade_test:beyblade_test@localhost:5433/beyblade_test"
  export MINIO_ENDPOINT="localhost"
  export MINIO_PORT="9001"
  export MINIO_ACCESS_KEY="minioadmin"
  export MINIO_SECRET_KEY="minioadmin"
  export MINIO_USE_SSL="false"
  export JWT_SECRET="test-secret-key-for-ci"
  export JWT_EXPIRES_IN="1h"

  log_step "Applicazione schema Prisma al DB di test..."
  npx prisma db push --skip-generate

  log_ok "Schema applicato"

  log_step "Esecuzione e2e test..."
  npm run test:e2e
  log_ok "E2E test completati"
fi

# ─── Report finale ────────────────────────────────────────────────────────────
echo ""
echo -e "${GREEN}═══════════════════════════════════════${NC}"
echo -e "${GREEN}  Tutti i test completati con successo! ${NC}"
echo -e "${GREEN}═══════════════════════════════════════${NC}"

if [ "$SHOW_COVERAGE" = true ]; then
  echo -e "${BLUE}Coverage report: $BACKEND_DIR/coverage/index.html${NC}"
fi
