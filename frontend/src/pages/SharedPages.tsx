import { useState, useEffect } from 'react';
import { PageLayout } from '../components/layout/PageLayout';
import { TopBar } from '../components/layout/TopBar';
import { Card, Badge, SectionHeader, Spinner, EmptyState } from '../components/ui';
import { bladeService, racketService, bitService } from '../services/inventoryService';
import { comboService } from '../services/comboService';
import { Blade, Racket, Bit, Combo } from '../types';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faBoxOpen, faLayerGroup, faChartLine, faStar } from '@fortawesome/free-solid-svg-icons';
import './SharedPages.css';

// ─── INVENTARIO ────────────────────────────────────────────────
const TYPE_VARIANT: Record<string, 'danger' | 'accent' | 'success' | 'warning'> = {
  attack:  'danger',
  defense: 'accent',
  stamina: 'success',
  balance: 'warning',
};

function PartCard({ name, type, imageUrl }: { name: string; type: string; imageUrl?: string }) {
  return (
    <Card className="part-card">
      <div className="part-card__img">
        {imageUrl ? <img src={imageUrl} alt={name} /> : <FontAwesomeIcon icon={faStar} />}
      </div>
      <p className="part-card__name">{name}</p>
      <Badge variant={TYPE_VARIANT[type] ?? 'neutral'}>{type}</Badge>
    </Card>
  );
}

export function InventarioPage() {
  const [blades, setBlades]   = useState<Blade[]>([]);
  const [rackets, setRackets] = useState<Racket[]>([]);
  const [bits, setBits]       = useState<Bit[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([bladeService.getMy(), racketService.getMy(), bitService.getMy()])
      .then(([b, r, bi]) => { setBlades(b); setRackets(r); setBits(bi); })
      .finally(() => setLoading(false));
  }, []);

  return (
    <PageLayout header={<TopBar title="Inventario" />}>
      <div className="shared-page animate-fade-in">
        {loading ? (
          <div className="shared-page__loading"><Spinner size="lg" /></div>
        ) : (
          <>
            <section>
              <SectionHeader title={`⚔️ Blade (${blades.length})`} />
              {blades.length === 0
                ? <EmptyState icon={<FontAwesomeIcon icon={faBoxOpen} />} title="Nessuna blade" />
                : <div className="part-grid">{blades.map((b) => <PartCard key={b.id} {...b} />)}</div>
              }
            </section>

            <section>
              <SectionHeader title={`🛡 Racket (${rackets.length})`} />
              {rackets.length === 0
                ? <EmptyState icon={<FontAwesomeIcon icon={faBoxOpen} />} title="Nessun racket" />
                : <div className="part-grid">{rackets.map((r) => <PartCard key={r.id} {...r} />)}</div>
              }
            </section>

            <section>
              <SectionHeader title={`💠 Bit (${bits.length})`} />
              {bits.length === 0
                ? <EmptyState icon={<FontAwesomeIcon icon={faBoxOpen} />} title="Nessun bit" />
                : <div className="part-grid">{bits.map((bi) => <PartCard key={bi.id} {...bi} />)}</div>
              }
            </section>
          </>
        )}
      </div>
    </PageLayout>
  );
}

// ─── COMBO ─────────────────────────────────────────────────────
function ComboCard({ combo }: { combo: Combo }) {
  return (
    <Card className="combo-card" glow="accent">
      <div className="combo-card__parts">
        <span className="combo-card__part combo-card__part--blade">{combo.blade.name}</span>
        <span className="combo-card__sep">·</span>
        <span className="combo-card__part combo-card__part--racket">{combo.racket.name}</span>
        <span className="combo-card__sep">·</span>
        <span className="combo-card__part combo-card__part--bit">{combo.bit.name}</span>
      </div>
      {combo.name && <p className="combo-card__name">{combo.name}</p>}
      {combo.winRate !== undefined && (
        <div className="combo-card__winrate">
          <div
            className="combo-card__bar"
            style={{ width: `${Math.round(combo.winRate * 100)}%` }}
          />
          <span>{Math.round(combo.winRate * 100)}% WR</span>
        </div>
      )}
    </Card>
  );
}

export function ComboPage() {
  const [combos, setCombos] = useState<Combo[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    comboService.getMy().then(setCombos).finally(() => setLoading(false));
  }, []);

  return (
    <PageLayout header={<TopBar title="Combo" />}>
      <div className="shared-page animate-fade-in">
        {loading ? (
          <div className="shared-page__loading"><Spinner size="lg" /></div>
        ) : combos.length === 0 ? (
          <EmptyState
            icon={<FontAwesomeIcon icon={faLayerGroup} />}
            title="Nessuna combo"
            description="Crea la tua prima combo dall'inventario."
          />
        ) : (
          <div className="combo-list">
            {combos.map((c) => <ComboCard key={c.id} combo={c} />)}
          </div>
        )}
      </div>
    </PageLayout>
  );
}

// ─── STATISTICHE ───────────────────────────────────────────────
export function StatistichePage() {
  return (
    <PageLayout header={<TopBar title="Statistiche" />}>
      <div className="shared-page animate-fade-in">
        <EmptyState
          icon={<FontAwesomeIcon icon={faChartLine} />}
          title="Statistiche"
          description="Le tue statistiche appariranno qui dopo le prime sfide."
        />
      </div>
    </PageLayout>
  );
}
