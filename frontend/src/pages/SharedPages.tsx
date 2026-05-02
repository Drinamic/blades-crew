import { useState, useEffect } from 'react';
import { PageLayout } from '../components/layout/PageLayout';
import { TopBar } from '../components/layout/TopBar';
import { SectionHeader, Spinner, EmptyState, Button } from '../components/ui';
import { BladeCard, RacketCard, BitCard } from '../components/PartCard';
import { ComboCard } from '../components/ComboCard';
import { AddBladeModal } from '../components/AddBladeModal';
import { AddCatalogModal } from '../components/AddCatalogModal';
import { tournamentService } from '../services/tournamentService';
import { statsService } from '../services/statsService';
import { useBlades } from '../hooks/useBlades';
import { useRackets } from '../hooks/useRackets';
import { useBits } from '../hooks/useBits';
import { useRacketCatalog } from '../hooks/useRacketCatalog';
import { useBitCatalog } from '../hooks/useBitCatalog';
import { useToast } from '../context/ToastContext';
import { useCombos } from '../hooks/useCombos';
import { ComboBuilderModal } from '../components/ComboBuilderModal';
import { ComboDetailModal } from '../components/ComboDetailModal';
import { Combo, UserStats, BladeStats, ComboStats, CreateComboPayload } from '../types';
import './SharedPages.css';

// ─── INVENTARIO ────────────────────────────────────────────────

type InvTab = 'blade' | 'racket' | 'bit';

interface InventoryTabsProps {
  activeTab: InvTab;
  onChange: (tab: InvTab) => void;
}

function InventoryTabs({ activeTab, onChange }: InventoryTabsProps) {
  return (
    <div className="inv-tabs">
      <button
        className={`inv-tab ${activeTab === 'blade' ? 'inv-tab--active' : ''}`}
        onClick={() => onChange('blade')}
      >
        ⚔️ Blade
      </button>
      <button
        className={`inv-tab ${activeTab === 'racket' ? 'inv-tab--active' : ''}`}
        onClick={() => onChange('racket')}
      >
        🛡️ Racket
      </button>
      <button
        className={`inv-tab ${activeTab === 'bit' ? 'inv-tab--active' : ''}`}
        onClick={() => onChange('bit')}
      >
        💠 Bit
      </button>
    </div>
  );
}

export function InventarioPage() {
  const { addToast } = useToast();
  const [activeTab, setActiveTab] = useState<InvTab>('blade');
  const [showAddBlade, setShowAddBlade]   = useState(false);
  const [showAddRacket, setShowAddRacket] = useState(false);
  const [showAddBit, setShowAddBit]       = useState(false);

  const { blades, loading: bladesLoading, error: bladesError, refresh: refreshBlades, addBlade, deleteBlade }    = useBlades();
  const { rackets, loading: racketsLoading, error: racketsError, refresh: refreshRackets, addRacket, deleteRacket } = useRackets();
  const { bits, loading: bitsLoading, error: bitsError, refresh: refreshBits, addBit, deleteBit }                  = useBits();

  const { catalog: racketCatalog, loading: racketCatalogLoading, fetch: fetchRacketCatalog } = useRacketCatalog();
  const { catalog: bitCatalog, loading: bitCatalogLoading, fetch: fetchBitCatalog }          = useBitCatalog();

  const handleAddBlade = async (bladeCatalogId: string) => {
    await addBlade(bladeCatalogId);
    addToast('success', 'Inventario', 'Blade aggiunta con successo!');
  };

  const handleAddRacket = async (racketCatalogId: string) => {
    await addRacket(racketCatalogId);
    addToast('success', 'Inventario', 'Racket aggiunto con successo!');
  };

  const handleAddBit = async (bitCatalogId: string) => {
    await addBit(bitCatalogId);
    addToast('success', 'Inventario', 'Bit aggiunto con successo!');
  };

  const handleDeleteBlade = async (id: string) => {
    await deleteBlade(id);
    addToast('success', 'Inventario', 'Elemento rimosso.');
  };

  const handleDeleteRacket = async (id: string) => {
    await deleteRacket(id);
    addToast('success', 'Inventario', 'Elemento rimosso.');
  };

  const handleDeleteBit = async (id: string) => {
    await deleteBit(id);
    addToast('success', 'Inventario', 'Elemento rimosso.');
  };

  return (
    <PageLayout header={<TopBar title="Inventario" />}>
      <div className="shared-page animate-fade-in">
        <AddBladeModal
          isOpen={showAddBlade}
          onClose={() => setShowAddBlade(false)}
          onAdd={handleAddBlade}
        />
        <AddCatalogModal
          isOpen={showAddRacket}
          onClose={() => setShowAddRacket(false)}
          title="Aggiungi Racket"
          catalog={racketCatalog}
          catalogLoading={racketCatalogLoading}
          bucket="rackets"
          imageFallback="🛡️"
          onFetchCatalog={fetchRacketCatalog}
          onAdd={handleAddRacket}
        />
        <AddCatalogModal
          isOpen={showAddBit}
          onClose={() => setShowAddBit(false)}
          title="Aggiungi Bit"
          catalog={bitCatalog}
          catalogLoading={bitCatalogLoading}
          bucket="tips"
          imageFallback="💠"
          onFetchCatalog={fetchBitCatalog}
          onAdd={handleAddBit}
        />

        <InventoryTabs activeTab={activeTab} onChange={setActiveTab} />

        {/* ── Blade tab ── */}
        {activeTab === 'blade' && (
          <section>
            <SectionHeader title={`Blade (${blades.length})`} />
            {bladesLoading ? (
              <div className="shared-page__loading"><Spinner size="lg" /></div>
            ) : bladesError ? (
              <EmptyState
                icon="⚠️"
                title="Errore nel caricamento"
                description="Impossibile caricare le blade."
                action={
                  <Button variant="secondary" size="sm" onClick={refreshBlades}>
                    Riprova
                  </Button>
                }
              />
            ) : blades.length === 0 ? (
              <EmptyState
                icon="⚔️"
                title="Non possiedi ancora nessuna blade"
                description="Seleziona una blade dal catalogo per aggiungerla al tuo inventario."
                action={
                  <Button variant="primary" size="sm" onClick={() => setShowAddBlade(true)}>
                    + Aggiungi Blade
                  </Button>
                }
              />
            ) : (
              <>
                <Button variant="secondary" fullWidth onClick={() => setShowAddBlade(true)}>
                  + Aggiungi Blade
                </Button>
                <div className="part-grid">
                  {blades.map((b) => <BladeCard key={b.id} blade={b} onDelete={handleDeleteBlade} />)}
                </div>
              </>
            )}
          </section>
        )}

        {/* ── Racket tab ── */}
        {activeTab === 'racket' && (
          <section>
            <SectionHeader title={`Racket (${rackets.length})`} />
            {racketsLoading ? (
              <div className="shared-page__loading"><Spinner size="lg" /></div>
            ) : racketsError ? (
              <EmptyState
                icon="⚠️"
                title="Errore nel caricamento"
                description="Impossibile caricare i racket."
                action={
                  <Button variant="secondary" size="sm" onClick={refreshRackets}>
                    Riprova
                  </Button>
                }
              />
            ) : rackets.length === 0 ? (
              <EmptyState
                icon="🛡️"
                title="Nessun Racket nel tuo inventario"
                description="Seleziona un racket dal catalogo per aggiungerlo."
                action={
                  <Button variant="primary" size="sm" onClick={() => setShowAddRacket(true)}>
                    + Aggiungi Racket
                  </Button>
                }
              />
            ) : (
              <>
                <Button variant="secondary" fullWidth onClick={() => setShowAddRacket(true)}>
                  + Aggiungi Racket
                </Button>
                <div className="part-grid">
                  {rackets.map((r) => <RacketCard key={r.id} racket={r} onDelete={handleDeleteRacket} />)}
                </div>
              </>
            )}
          </section>
        )}

        {/* ── Bit tab ── */}
        {activeTab === 'bit' && (
          <section>
            <SectionHeader title={`Bit (${bits.length})`} />
            {bitsLoading ? (
              <div className="shared-page__loading"><Spinner size="lg" /></div>
            ) : bitsError ? (
              <EmptyState
                icon="⚠️"
                title="Errore nel caricamento"
                description="Impossibile caricare i bit."
                action={
                  <Button variant="secondary" size="sm" onClick={refreshBits}>
                    Riprova
                  </Button>
                }
              />
            ) : bits.length === 0 ? (
              <EmptyState
                icon="💠"
                title="Nessun Bit nel tuo inventario"
                description="Seleziona un bit dal catalogo per aggiungerlo."
                action={
                  <Button variant="primary" size="sm" onClick={() => setShowAddBit(true)}>
                    + Aggiungi Bit
                  </Button>
                }
              />
            ) : (
              <>
                <Button variant="secondary" fullWidth onClick={() => setShowAddBit(true)}>
                  + Aggiungi Bit
                </Button>
                <div className="part-grid">
                  {bits.map((b) => <BitCard key={b.id} bit={b} onDelete={handleDeleteBit} />)}
                </div>
              </>
            )}
          </section>
        )}
      </div>
    </PageLayout>
  );
}

// ─── COMBO ─────────────────────────────────────────────────────

export function ComboPage() {
  const { addToast } = useToast();
  const { combos, loading, error, refresh, createCombo, deleteCombo } = useCombos();
  const [showBuilder, setShowBuilder]             = useState(false);
  const [selectedCombo, setSelectedCombo]         = useState<Combo | null>(null);
  const [registeredComboIds, setRegisteredComboIds] = useState<Set<string>>(new Set());

  // Tournament registrations are independent of combo CRUD — fetch separately
  useEffect(() => {
    tournamentService.getMyRegistrations()
      .then((regs) => {
        const ids = new Set<string>(regs.flatMap((r) => r.combos.map((c) => c.id)));
        setRegisteredComboIds(ids);
      })
      .catch(() => {});
  }, []);

  const handleCreate = async (payload: CreateComboPayload) => {
    await createCombo(payload);
    addToast('success', 'Combo', 'Combo creata con successo!');
  };

  const handleDelete = async (id: string) => {
    await deleteCombo(id);
    addToast('success', 'Combo', 'Combo eliminata.');
  };

  return (
    <PageLayout header={<TopBar title="Combo" />}>
      <div className="shared-page animate-fade-in">
        <ComboBuilderModal
          isOpen={showBuilder}
          onClose={() => setShowBuilder(false)}
          onCreated={handleCreate}
        />
        {selectedCombo && (
          <ComboDetailModal
            combo={selectedCombo}
            isSelectedForTournament={registeredComboIds.has(selectedCombo.id)}
            onClose={() => setSelectedCombo(null)}
            onDelete={handleDelete}
          />
        )}

        {loading ? (
          <div className="shared-page__loading"><Spinner size="lg" /></div>
        ) : error ? (
          <EmptyState
            icon="⚠️"
            title="Errore nel caricamento"
            description="Impossibile caricare le combo."
            action={
              <Button variant="secondary" size="sm" onClick={refresh}>
                Riprova
              </Button>
            }
          />
        ) : combos.length === 0 ? (
          <EmptyState
            icon="🔗"
            title="Non hai ancora combo"
            description="Costruisci la tua prima combo scegliendo blade, racket e bit."
            action={
              <Button variant="primary" size="sm" onClick={() => setShowBuilder(true)}>
                Crea la prima combo
              </Button>
            }
          />
        ) : (
          <>
            <Button variant="secondary" fullWidth onClick={() => setShowBuilder(true)}>
              + Nuova combo
            </Button>
            <div className="combo-list">
              {combos.map((c) => (
                <ComboCard
                  key={c.id}
                  combo={c}
                  isSelectedForTournament={registeredComboIds.has(c.id)}
                  onDelete={handleDelete}
                  onOpen={setSelectedCombo}
                />
              ))}
            </div>
          </>
        )}
      </div>
    </PageLayout>
  );
}

// ─── STATISTICHE ───────────────────────────────────────────────

export function StatistichePage() {
  const { addToast } = useToast();
  const [stats, setStats]           = useState<UserStats | null>(null);
  const [bladeStats, setBladeStats] = useState<BladeStats[]>([]);
  const [comboStats, setComboStats] = useState<ComboStats[]>([]);
  const [loading, setLoading]       = useState(true);

  useEffect(() => {
    Promise.all([
      statsService.getMyStats().catch(() => null),
      statsService.getMyBladeStats().catch(() => []),
      statsService.getMyComboStats().catch(() => []),
    ]).then(([s, b, c]) => {
      setStats(s);
      setBladeStats(b as BladeStats[]);
      setComboStats(c as ComboStats[]);
    }).catch(() => {
      addToast('info', 'Statistiche', 'Impossibile caricare le statistiche.');
    }).finally(() => setLoading(false));
  }, [addToast]);

  const winRate = stats && (stats.totalWins + stats.totalLosses) > 0
    ? Math.round((stats.totalWins / (stats.totalWins + stats.totalLosses)) * 100)
    : null;

  return (
    <PageLayout header={<TopBar title="Statistiche" />}>
      <div className="shared-page animate-fade-in">
        {loading && <div className="shared-page__loading"><Spinner size="lg" /></div>}

        {/* Global stats */}
        {stats && (
          <section>
            <SectionHeader title="📊 Panoramica" />
            <div className="stats-grid">
              <StatBox label="Winrate"         value={winRate != null ? `${winRate}%` : '—'} highlight />
              <StatBox label="Vittorie"         value={String(stats.totalWins)}  />
              <StatBox label="Sconfitte"        value={String(stats.totalLosses)} />
              <StatBox label="Tornei giocati"   value={String(stats.tournamentsPlayed)} />
              <StatBox label="Tornei vinti"     value={String(stats.tournamentsWon)} />
              {stats.bestCombo && (
                <StatBox label="Miglior combo" value={stats.bestCombo.name ?? `${stats.bestCombo.blade.id} combo`} />
              )}
            </div>
          </section>
        )}

        {/* Blade performance */}
        {bladeStats.length > 0 && (
          <section>
            <SectionHeader title="⚔️ Performance Blade" />
            <div className="stats-table">
              <div className="stats-table__header">
                <span>Blade</span>
                <span>W</span>
                <span>L</span>
                <span>WR</span>
              </div>
              {bladeStats
                .slice()
                .sort((a, b) => b.winRate - a.winRate)
                .map((bs) => (
                  <div key={bs.blade.id} className="stats-table__row">
                    <span className="stats-table__name">{bs.blade.id}</span>
                    <span className="stats-table__win">{bs.wins}</span>
                    <span className="stats-table__loss">{bs.losses}</span>
                    <WinRateBar pct={Math.round(bs.winRate * 100)} />
                  </div>
                ))}
            </div>
          </section>
        )}

        {/* Combo usage */}
        {comboStats.length > 0 && (
          <section>
            <SectionHeader title="🔗 Utilizzo Combo" />
            <div className="stats-table">
              <div className="stats-table__header">
                <span>Combo</span>
                <span>Match</span>
                <span>WR</span>
              </div>
              {comboStats
                .slice()
                .sort((a, b) => b.usageCount - a.usageCount)
                .map((cs) => (
                  <div key={cs.combo.id} className="stats-table__row">
                    <span className="stats-table__name">
                      {cs.combo.name ?? `${cs.combo.blade.id} · ${cs.combo.racket.id}`}
                    </span>
                    <span className="stats-table__neutral">{cs.usageCount}</span>
                    <WinRateBar pct={Math.round(cs.winRate * 100)} />
                  </div>
                ))}
            </div>
          </section>
        )}

        {!loading && !stats && (
          <EmptyState
            icon="📈"
            title="Statistiche"
            description="Le tue statistiche appariranno qui dopo le prime sfide."
          />
        )}
      </div>
    </PageLayout>
  );
}

function StatBox({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className={`stat-box ${highlight ? 'stat-box--highlight' : ''}`}>
      <span className="stat-box__value">{value}</span>
      <span className="stat-box__label">{label}</span>
    </div>
  );
}

function WinRateBar({ pct }: { pct: number }) {
  return (
    <div className="wr-bar">
      <div className="wr-bar__fill" style={{ width: `${pct}%` }} />
      <span className="wr-bar__label">{pct}%</span>
    </div>
  );
}