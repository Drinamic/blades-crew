import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageLayout } from '../components/layout/PageLayout';
import { TopBar } from '../components/layout/TopBar';
import { SectionHeader, Spinner, EmptyState, Button, Divider } from '../components/ui';
import { BladeCard, RacketCard, BitCard } from '../components/PartCard';
import { ComboCard } from '../components/ComboCard';
import { AddBladeModal } from '../components/AddBladeModal';
import { racketService, bitService } from '../services/inventoryService';
import { comboService } from '../services/comboService';
import { tournamentService } from '../services/tournamentService';
import { statsService } from '../services/statsService';
import { useBlades } from '../hooks/useBlades';
import { useToast } from '../context/ToastContext';
import { Racket, Bit, Combo, UserStats, BladeStats, ComboStats } from '../types';
import './SharedPages.css';

// ─── INVENTARIO ────────────────────────────────────────────────

export function InventarioPage() {
  const navigate = useNavigate();
  const { addToast } = useToast();

  // Blades via hook (catalog-based)
  const { blades, loading: bladesLoading, addBlade } = useBlades();
  const [showAddBlade, setShowAddBlade] = useState(false);

  const [rackets, setRackets]   = useState<Racket[]>([]);
  const [bits, setBits]         = useState<Bit[]>([]);
  const [partsLoading, setPartsLoading] = useState(true);

  const [selected, setSelected] = useState<{
    blade?: typeof blades[number]; racket?: Racket; bit?: Bit;
  }>({});
  const [comboStep, setComboStep] = useState<'idle' | 'blade' | 'racket' | 'bit' | 'confirm'>('idle');
  const [comboName, setComboName] = useState('');
  const [saving, setSaving]     = useState(false);

  useEffect(() => {
    Promise.all([racketService.getMy(), bitService.getMy()])
      .then(([r, bi]) => { setRackets(r); setBits(bi); })
      .finally(() => setPartsLoading(false));
  }, []);

  const loading = bladesLoading || partsLoading;

  const handleAddBlade = async (bladeCatalogId: string) => {
    try {
      await addBlade(bladeCatalogId);
      addToast('info', 'Inventario', 'Blade aggiunta con successo!');
    } catch {
      addToast('info', 'Errore', 'Impossibile aggiungere la blade.');
      throw new Error('add failed');
    }
  };

  const startCombo = () => {
    setSelected({});
    setComboName('');
    setComboStep('blade');
  };

  const cancelCombo = () => setComboStep('idle');

  const saveCombo = async () => {
    if (!selected.blade || !selected.racket || !selected.bit) return;
    setSaving(true);
    try {
      await comboService.create({
        bladeId: selected.blade.id,
        racketId: selected.racket.id,
        bitId: selected.bit.id,
        name: comboName || undefined,
      });
      setComboStep('idle');
      navigate('/combo');
    } catch {
      addToast('info', 'Errore', 'Impossibile salvare la combo.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <PageLayout header={<TopBar title="Inventario" />}>
        <div className="shared-page__loading"><Spinner size="lg" /></div>
      </PageLayout>
    );
  }

  return (
    <PageLayout header={<TopBar title="Inventario" />}>
      <div className="shared-page animate-fade-in">
        {/* Modali */}
        <AddBladeModal
          isOpen={showAddBlade}
          onClose={() => setShowAddBlade(false)}
          onAdd={handleAddBlade}
        />

        {/* CTA buttons */}
        {comboStep === 'idle' && (
          <div className="shared-page__actions">
            <Button variant="secondary" fullWidth onClick={() => setShowAddBlade(true)}>
              + Aggiungi Blade
            </Button>
            <Button variant="primary" fullWidth onClick={startCombo}>
              + Crea Combo
            </Button>
          </div>
        )}

        {/* === Wizard Crea Combo === */}
        {comboStep !== 'idle' && (
          <div className="combo-wizard">
            <div className="combo-wizard__header">
              <p className="combo-wizard__title">
                {comboStep === 'blade'   && '1/3 — Scegli la Blade'}
                {comboStep === 'racket'  && '2/3 — Scegli il Racket'}
                {comboStep === 'bit'     && '3/3 — Scegli il Bit'}
                {comboStep === 'confirm' && 'Conferma Combo'}
              </p>
              <button className="combo-wizard__cancel" onClick={cancelCombo}>✕</button>
            </div>

            {comboStep === 'blade' && (
              <div className="combo-wizard__list">
                {blades.map((b) => (
                  <BladeCard
                    key={b.id}
                    blade={b}
                    selected={selected.blade?.id === b.id}
                    onClick={(blade) => {
                      setSelected((s) => ({ ...s, blade }));
                      setComboStep('racket');
                    }}
                  />
                ))}
                {blades.length === 0 && <p className="combo-wizard__empty">Nessuna blade disponibile.</p>}
              </div>
            )}

            {comboStep === 'racket' && (
              <div className="combo-wizard__list">
                {rackets.map((r) => (
                  <RacketCard
                    key={r.id}
                    racket={r}
                    selected={selected.racket?.id === r.id}
                    onClick={(racket) => {
                      setSelected((s) => ({ ...s, racket }));
                      setComboStep('bit');
                    }}
                  />
                ))}
                {rackets.length === 0 && <p className="combo-wizard__empty">Nessun racket disponibile.</p>}
              </div>
            )}

            {comboStep === 'bit' && (
              <div className="combo-wizard__list">
                {bits.map((bi) => (
                  <BitCard
                    key={bi.id}
                    bit={bi}
                    selected={selected.bit?.id === bi.id}
                    onClick={(bit) => {
                      setSelected((s) => ({ ...s, bit }));
                      setComboStep('confirm');
                    }}
                  />
                ))}
                {bits.length === 0 && <p className="combo-wizard__empty">Nessun bit disponibile.</p>}
              </div>
            )}

            {comboStep === 'confirm' && selected.blade && selected.racket && selected.bit && (
              <div className="combo-wizard__confirm">
                <div className="combo-wizard__summary">
                  <SummaryRow label="Blade"  value={`${selected.blade.bladeCatalog.name} (${selected.blade.bladeCatalog.type})`}  />
                  <SummaryRow label="Racket" value={`${selected.racket.name} (${selected.racket.type})`} />
                  <SummaryRow label="Bit"    value={`${selected.bit.name} (${selected.bit.type})`}       />
                </div>
                <input
                  className="combo-wizard__name-input"
                  type="text"
                  placeholder="Nome combo (opzionale)"
                  value={comboName}
                  onChange={(e) => setComboName(e.target.value)}
                  maxLength={40}
                />
                <Button variant="primary" fullWidth onClick={saveCombo} loading={saving}>
                  Salva Combo
                </Button>
                <Button variant="ghost" fullWidth onClick={() => setComboStep('blade')}>
                  Ricomincia
                </Button>
              </div>
            )}
          </div>
        )}

        <Divider />

        {/* Blade */}
        <section>
          <SectionHeader title={`⚔️ Blade (${blades.length})`} />
          {blades.length === 0 ? (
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
            <div className="part-grid">
              {blades.map((b) => <BladeCard key={b.id} blade={b} />)}
            </div>
          )}
        </section>

        {/* Racket */}
        <section>
          <SectionHeader title={`🛡️ Racket (${rackets.length})`} />
          {rackets.length === 0 ? (
            <EmptyState
              icon="🛡️"
              title="Nessun dato disponibile"
              description="Aggiungi il tuo primo racket dal catalogo."
            />
          ) : (
            <div className="part-grid">
              {rackets.map((r) => <RacketCard key={r.id} racket={r} />)}
            </div>
          )}
        </section>

        {/* Bit */}
        <section>
          <SectionHeader title={`💠 Bit (${bits.length})`} />
          {bits.length === 0 ? (
            <EmptyState
              icon="💠"
              title="Nessun dato disponibile"
              description="Aggiungi il tuo primo bit dal catalogo."
            />
          ) : (
            <div className="part-grid">
              {bits.map((bi) => <BitCard key={bi.id} bit={bi} />)}
            </div>
          )}
        </section>
      </div>
    </PageLayout>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="summary-row">
      <span className="summary-row__label">{label}</span>
      <span className="summary-row__value">{value}</span>
    </div>
  );
}

// ─── COMBO ─────────────────────────────────────────────────────

export function ComboPage() {
  const { addToast } = useToast();
  const [combos, setCombos]           = useState<Combo[]>([]);
  const [registeredComboIds, setRegisteredComboIds] = useState<Set<string>>(new Set());
  const [loading, setLoading]         = useState(true);

  const fetchData = useCallback(async () => {
    try {
      const [cs, regs] = await Promise.all([
        comboService.getMy(),
        tournamentService.getMyRegistrations().catch(() => []),
      ]);
      setCombos(cs);
      const ids = new Set<string>(
        regs.flatMap((r) => r.combos.map((c) => c.id)),
      );
      setRegisteredComboIds(ids);
    } catch {
      addToast('info', 'Combo', 'Impossibile caricare le combo.');
    }
  }, [addToast]);

  useEffect(() => {
    fetchData().finally(() => setLoading(false));
  }, [fetchData]);

  return (
    <PageLayout header={<TopBar title="Combo" />}>
      <div className="shared-page animate-fade-in">
        {loading ? (
          <div className="shared-page__loading"><Spinner size="lg" /></div>
        ) : combos.length === 0 ? (
          <EmptyState
            icon="🔗"
            title="Nessuna combo"
            description="Crea la tua prima combo dall'inventario."
          />
        ) : (
          <div className="combo-list">
            {combos.map((c) => (
              <ComboCard
                key={c.id}
                combo={c}
                isSelectedForTournament={registeredComboIds.has(c.id)}
              />
            ))}
          </div>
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
                <StatBox label="Miglior combo" value={stats.bestCombo.name ?? `${stats.bestCombo.blade.name} combo`} />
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
                    <span className="stats-table__name">{bs.blade.name}</span>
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
                      {cs.combo.name ?? `${cs.combo.blade.name} · ${cs.combo.racket.name}`}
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
