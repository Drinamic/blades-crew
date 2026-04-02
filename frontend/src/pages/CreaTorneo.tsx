import { useState, FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowLeft } from '@fortawesome/free-solid-svg-icons';
import { PageLayout } from '../components/layout/PageLayout';
import { Button } from '../components/ui';
import { tournamentService } from '../services/tournamentService';
import { isFutureDatetime } from '../utils/comboValidation';
import { TournamentType } from '../types';
import './CreaTorneo.css';

// ─── Meta per ogni tipo ───────────────────────────────────────────────────────

const TYPE_META: Record<TournamentType, { label: string; icon: string }> = {
  ROUND_ROBIN:        { label: 'Round Robin',          icon: '🔄' },
  SINGLE_ELIMINATION: { label: 'Eliminazione Diretta', icon: '⚔️' },
  GROUPS_ELIMINATION: { label: 'Gironi + Eliminazione', icon: '🏟️' },
  SWISS:              { label: 'Swiss',                icon: '🇨🇭' },
};

const VALID_TYPES = Object.keys(TYPE_META) as TournamentType[];

// ─── Stato del form ───────────────────────────────────────────────────────────

interface FormState {
  name: string;
  maxParticipants: string;
  // Scheduling
  date: string;
  time: string;
  // GROUPS_ELIMINATION
  groupSize: string;
  qualifiedPerGroup: string;
  // SWISS
  swissRounds: string;
  topCut: string;
}

const DEFAULT_FORM: FormState = {
  name:              '',
  maxParticipants:   '',
  date:              '',
  time:              '',
  groupSize:         '4',
  qualifiedPerGroup: '2',
  swissRounds:       '',
  topCut:            '4',
};

// ─── Component ────────────────────────────────────────────────────────────────

export function CreaTorneoPage() {
  const { type } = useParams<{ type: string }>();
  const navigate  = useNavigate();

  const [form, setForm]       = useState<FormState>(DEFAULT_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError]     = useState<string | null>(null);

  // Guard: redirect if type is invalid
  const tournamentType = VALID_TYPES.includes(type as TournamentType)
    ? (type as TournamentType)
    : null;

  if (!tournamentType) {
    return (
      <PageLayout>
        <div className="crea-torneo animate-fade-in">
          <button className="crea-torneo__back" onClick={() => navigate('/tornei/nuovo')}>
            <FontAwesomeIcon icon={faArrowLeft} /> Indietro
          </button>
          <p className="crea-torneo__error-msg">Tipo di torneo non valido.</p>
        </div>
      </PageLayout>
    );
  }

  const meta = TYPE_META[tournamentType];

  const set = (field: keyof FormState) => (
    e: React.ChangeEvent<HTMLInputElement>
  ) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const buildConfig = (): Record<string, unknown> => {
    const cfg: Record<string, unknown> = {};

    const maxP = parseInt(form.maxParticipants, 10);
    if (!isNaN(maxP) && maxP > 0) cfg.maxParticipants = maxP;

    if (tournamentType === 'GROUPS_ELIMINATION') {
      cfg.groupSize         = parseInt(form.groupSize, 10) || 4;
      cfg.qualifiedPerGroup = parseInt(form.qualifiedPerGroup, 10) || 2;
    }

    if (tournamentType === 'SWISS') {
      const rounds = parseInt(form.swissRounds, 10);
      if (!isNaN(rounds) && rounds > 0) cfg.swissRounds = rounds;
      cfg.topCut = parseInt(form.topCut, 10) || 4;
    }

    return cfg;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const name = form.name.trim();
    if (name.length < 3) {
      setError('Il nome deve avere almeno 3 caratteri.');
      return;
    }

    // Validate date + time if both are filled in
    if (form.date || form.time) {
      if (!form.date || !form.time) {
        setError('Inserisci sia la data che l\'ora di inizio.');
        return;
      }
      if (!isFutureDatetime(form.date, form.time)) {
        setError('La data e l\'ora di inizio devono essere nel futuro.');
        return;
      }
    }

    setSubmitting(true);
    try {
      // TODO: include startDate once the backend DTO accepts it
      const tournament = await tournamentService.create({
        name,
        type: tournamentType,
        config: buildConfig(),
      });
      navigate(`/tornei/${tournament.id}`, { replace: true });
    } catch {
      setError('Creazione fallita. Riprova.');
      setSubmitting(false);
    }
  };

  return (
    <PageLayout>
      <div className="crea-torneo animate-fade-in">
        {/* Back */}
        <button className="crea-torneo__back" onClick={() => navigate('/tornei/nuovo')}>
          <FontAwesomeIcon icon={faArrowLeft} /> Cambia tipo
        </button>

        {/* Hero */}
        <div className="crea-torneo__hero">
          <span className="crea-torneo__type-badge">
            {meta.icon} {meta.label}
          </span>
          <h1 className="crea-torneo__title">Crea Torneo</h1>
        </div>

        {/* Form */}
        <form className="crea-torneo__form" onSubmit={handleSubmit} noValidate>

          {/* Nome */}
          <div className="crea-field">
            <label className="crea-field__label" htmlFor="t-name">Nome torneo</label>
            <input
              id="t-name"
              className="crea-field__input"
              type="text"
              placeholder="es. Campionato Primavera 2025"
              value={form.name}
              onChange={set('name')}
              minLength={3}
              maxLength={100}
              autoFocus
              required
            />
          </div>

          {/* Max partecipanti (tutti i tipi, opzionale) */}
          <div className="crea-field">
            <label className="crea-field__label" htmlFor="t-max">
              Max partecipanti <span className="crea-field__optional">(opzionale)</span>
            </label>
            <input
              id="t-max"
              className="crea-field__input"
              type="number"
              placeholder="Illimitati"
              min={2}
              max={512}
              value={form.maxParticipants}
              onChange={set('maxParticipants')}
            />
          </div>

          {/* Data e ora di inizio */}
          <div className="crea-config-section">
            <p className="crea-config-section__title">Data e ora di inizio</p>
            <div className="crea-config-row">
              <div className="crea-field">
                <label className="crea-field__label" htmlFor="t-date">Data</label>
                <input
                  id="t-date"
                  className="crea-field__input"
                  type="date"
                  value={form.date}
                  onChange={set('date')}
                  required
                />
              </div>
              <div className="crea-field">
                <label className="crea-field__label" htmlFor="t-time">Ora</label>
                <input
                  id="t-time"
                  className="crea-field__input"
                  type="time"
                  value={form.time}
                  onChange={set('time')}
                  required
                />
              </div>
            </div>
          </div>

          {/* GROUPS_ELIMINATION config */}
          {tournamentType === 'GROUPS_ELIMINATION' && (
            <div className="crea-config-section">
              <p className="crea-config-section__title">Configurazione gironi</p>
              <div className="crea-config-row">
                <div className="crea-field">
                  <label className="crea-field__label" htmlFor="t-gsize">Giocatori per girone</label>
                  <input
                    id="t-gsize"
                    className="crea-field__input"
                    type="number"
                    min={3}
                    max={16}
                    value={form.groupSize}
                    onChange={set('groupSize')}
                  />
                </div>
                <div className="crea-field">
                  <label className="crea-field__label" htmlFor="t-qual">Qualificati per girone</label>
                  <input
                    id="t-qual"
                    className="crea-field__input"
                    type="number"
                    min={1}
                    max={8}
                    value={form.qualifiedPerGroup}
                    onChange={set('qualifiedPerGroup')}
                  />
                </div>
              </div>
            </div>
          )}

          {/* SWISS config */}
          {tournamentType === 'SWISS' && (
            <div className="crea-config-section">
              <p className="crea-config-section__title">Configurazione Swiss</p>
              <div className="crea-config-row">
                <div className="crea-field">
                  <label className="crea-field__label" htmlFor="t-rounds">
                    Turni <span className="crea-field__optional">(auto se vuoto)</span>
                  </label>
                  <input
                    id="t-rounds"
                    className="crea-field__input"
                    type="number"
                    placeholder="Auto"
                    min={1}
                    max={20}
                    value={form.swissRounds}
                    onChange={set('swissRounds')}
                  />
                </div>
                <div className="crea-field">
                  <label className="crea-field__label" htmlFor="t-topcut">Top cut</label>
                  <input
                    id="t-topcut"
                    className="crea-field__input"
                    type="number"
                    min={2}
                    max={64}
                    value={form.topCut}
                    onChange={set('topCut')}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Error */}
          {error && <p className="crea-torneo__error-msg">{error}</p>}

          {/* Submit */}
          <Button
            type="submit"
            variant="primary"
            fullWidth
            loading={submitting}
            disabled={
              form.name.trim().length < 3 ||
              // Disable if only one of date/time is filled (partial = invalid)
              (!!form.date !== !!form.time) ||
              // Disable if both are filled but datetime is not in the future
              (!!form.date && !!form.time && !isFutureDatetime(form.date, form.time))
            }
          >
            Crea Torneo
          </Button>

        </form>
      </div>
    </PageLayout>
  );
}
