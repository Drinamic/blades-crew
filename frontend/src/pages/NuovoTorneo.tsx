import { useNavigate } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowLeft } from '@fortawesome/free-solid-svg-icons';
import { PageLayout } from '../components/layout/PageLayout';
import { TournamentType } from '../types';
import './NuovoTorneo.css';

interface TournamentTypeOption {
  type: TournamentType;
  label: string;
  description: string;
  icon: string;
  configHint?: string;
}

const TYPES: TournamentTypeOption[] = [
  {
    type:        'ROUND_ROBIN',
    label:       'Round Robin',
    icon:        '🔄',
    description: 'Tutti contro tutti. Vince chi accumula più punti.',
  },
  {
    type:        'SINGLE_ELIMINATION',
    label:       'Eliminazione Diretta',
    icon:        '⚔️',
    description: 'Una sconfitta ed è fuori. Bracket a eliminazione singola.',
  },
  {
    type:        'GROUPS_ELIMINATION',
    label:       'Gironi + Eliminazione',
    icon:        '🏟️',
    description: 'Fase a gironi seguita da eliminazione diretta.',
    configHint:  'Richiede configurazione gironi',
  },
  {
    type:        'SWISS',
    label:       'Swiss',
    icon:        '🇨🇭',
    description: 'Turni con abbinamenti dinamici. Ideale per molti giocatori.',
    configHint:  'Richiede configurazione turni',
  },
];

export function NuovoTorneoPage() {
  const navigate = useNavigate();

  return (
    <PageLayout>
      <div className="nuovo-torneo animate-fade-in">
        <button className="nuovo-torneo__back" onClick={() => navigate('/tornei')}>
          <FontAwesomeIcon icon={faArrowLeft} /> Tornei
        </button>

        <div className="nuovo-torneo__hero">
          <h1 className="nuovo-torneo__title">Nuovo Torneo</h1>
          <p className="nuovo-torneo__subtitle">Seleziona il formato</p>
        </div>

        <div className="nuovo-torneo__grid">
          {TYPES.map((opt) => (
            <button
              key={opt.type}
              className="type-card"
              onClick={() => navigate(`/tornei/nuovo/${opt.type}`)}
            >
              <span className="type-card__icon" aria-hidden="true">{opt.icon}</span>
              <span className="type-card__label">{opt.label}</span>
              <span className="type-card__desc">{opt.description}</span>
              {opt.configHint && (
                <span className="type-card__hint">{opt.configHint}</span>
              )}
            </button>
          ))}
        </div>
      </div>
    </PageLayout>
  );
}
