import { useState, useMemo } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faSun, faCalendarWeek, faTrophy, faFilter } from '@fortawesome/free-solid-svg-icons';
import { Mission, MissionType } from '../../types';
import { MissionCard } from '../BadgeMissionCard';
import './MissionTabs.css';

// ─── Costanti ─────────────────────────────────────────────────────────────────

const TABS: { key: MissionType; label: string; icon: typeof faSun }[] = [
  { key: 'DAILY',      label: 'Daily',     icon: faSun },
  { key: 'WEEKLY',     label: 'Weekly',    icon: faCalendarWeek },
  { key: 'TOURNAMENT', label: 'Tornei',    icon: faTrophy },
];

// ─── Sort ─────────────────────────────────────────────────────────────────────

/**
 * Incomplete > near-complete first (desc progress%) > then completed.
 */
function sortMissions(missions: Mission[]): Mission[] {
  return [...missions].sort((a, b) => {
    const aCompleted = a.status === 'completed';
    const bCompleted = b.status === 'completed';
    if (aCompleted !== bCompleted) return aCompleted ? 1 : -1;
    // Among incomplete: higher progress % first (near-complete up top)
    const pctA = a.targetValue > 0 ? (a.currentValue ?? 0) / a.targetValue : 0;
    const pctB = b.targetValue > 0 ? (b.currentValue ?? 0) / b.targetValue : 0;
    return pctB - pctA;
  });
}

// ─── Component ────────────────────────────────────────────────────────────────

interface MissionTabsProps {
  missions: Mission[];
}

export function MissionTabs({ missions }: MissionTabsProps) {
  const [activeTab, setActiveTab] = useState<MissionType>('DAILY');
  const [onlyIncomplete, setOnlyIncomplete] = useState(false);

  // Per ogni tab: conta quante missioni attive (non complete, non scadute)
  const tabStats = useMemo(() =>
    TABS.map(tab => {
      const all = missions.filter(m => m.type === tab.key);
      const active = all.filter(m => m.status === 'active');
      return { key: tab.key, total: all.length, active: active.length };
    }),
  [missions]);

  // Lista filtrata e ordinata per il tab corrente
  const displayed = useMemo(() => {
    const forTab = missions.filter(m => m.type === activeTab);
    const sorted  = sortMissions(forTab);
    return onlyIncomplete ? sorted.filter(m => m.status !== 'completed') : sorted;
  }, [missions, activeTab, onlyIncomplete]);

  const completedCount = useMemo(
    () => missions.filter(m => m.type === activeTab && m.status === 'completed').length,
    [missions, activeTab],
  );
  const totalCount = useMemo(
    () => missions.filter(m => m.type === activeTab).length,
    [missions, activeTab],
  );

  return (
    <div className="mission-tabs">

      {/* ── Tab nav ─────────────────────────────────────────────── */}
      <div className="mission-tabs__nav" role="tablist" aria-label="Tipi di missione">
        {TABS.map(tab => {
          const stats   = tabStats.find(s => s.key === tab.key)!;
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              role="tab"
              aria-selected={isActive}
              aria-controls={`mission-panel-${tab.key}`}
              id={`mission-tab-${tab.key}`}
              className={`mission-tabs__tab${isActive ? ' mission-tabs__tab--active' : ''}`}
              onClick={() => setActiveTab(tab.key)}
            >
              <FontAwesomeIcon icon={tab.icon} className="mission-tabs__tab-icon" />
              <span className="mission-tabs__tab-label">{tab.label}</span>
              {stats.active > 0 && (
                <span className="mission-tabs__tab-badge" aria-hidden="true">
                  {stats.active}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* ── Toolbar ─────────────────────────────────────────────── */}
      <div className="mission-tabs__toolbar">
        <button
          className={`mission-tabs__filter-btn${onlyIncomplete ? ' mission-tabs__filter-btn--on' : ''}`}
          onClick={() => setOnlyIncomplete(v => !v)}
          aria-pressed={onlyIncomplete}
        >
          <FontAwesomeIcon icon={faFilter} />
          <span>Solo incomplete</span>
        </button>
        <span className="mission-tabs__progress-pill">
          {completedCount}/{totalCount}
        </span>
      </div>

      {/* ── Contenuto tab ───────────────────────────────────────── */}
      <div
        className="mission-tabs__panel"
        role="tabpanel"
        id={`mission-panel-${activeTab}`}
        aria-labelledby={`mission-tab-${activeTab}`}
      >
        {displayed.length === 0 ? (
          <div className="mission-tabs__empty">
            <span className="mission-tabs__empty-icon" aria-hidden="true">🎯</span>
            <p className="mission-tabs__empty-title">
              {onlyIncomplete ? 'Tutte completate!' : 'Nessuna missione qui'}
            </p>
            <p className="mission-tabs__empty-sub">
              {onlyIncomplete ? 'Disattiva il filtro per vedere la lista completa.' : 'Torna più tardi.'}
            </p>
          </div>
        ) : (
          <ul className="mission-tabs__list">
            {displayed.map(m => (
              <li key={m.id}>
                <MissionCard mission={m} hideType />
              </li>
            ))}
          </ul>
        )}
      </div>

    </div>
  );
}
