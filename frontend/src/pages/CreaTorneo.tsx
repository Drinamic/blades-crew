import { useState, FormEvent, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowLeft, faLock, faSearch, faTimes } from '@fortawesome/free-solid-svg-icons';
import { PageLayout } from '../components/layout/PageLayout';
import { Button } from '../components/ui';
import { tournamentService, SimpleUser } from '../services/tournamentService';
import { useAuthContext } from '../context/AuthContext';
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
  startDate: string;          // datetime-local string (es. "2026-05-01T14:30")
  // GROUPS_ELIMINATION
  groupSize: string;
  qualifiedPerGroup: string;
  // SWISS
  swissRounds: string;
  topCut: string;
  // Privato
  isPrivate: boolean;
}

const DEFAULT_FORM: FormState = {
  name:              '',
  maxParticipants:   '',
  startDate:         '',
  groupSize:         '4',
  qualifiedPerGroup: '2',
  swissRounds:       '',
  topCut:            '4',
  isPrivate:         false,
};

/** Converte un datetime-local string ("2026-05-01T14:30") in ISO 8601 UTC */
function localToISO(local: string): string {
  return new Date(local).toISOString();
}

/** Controlla che la data sia nel futuro */
function isFuture(local: string): boolean {
  return !!local && new Date(local) > new Date();
}

// ─── User Picker ─────────────────────────────────────────────────────────────

function UserPicker({
  selected,
  onAdd,
  onRemove,
}: {
  selected: SimpleUser[];
  onAdd: (user: SimpleUser) => void;
  onRemove: (id: string) => void;
}) {
  const [query, setQuery]       = useState('');
  const [results, setResults]   = useState<SimpleUser[]>([]);
  const [loading, setLoading]   = useState(false);
  const debounceRef             = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);

    if (!query.trim()) {
      setResults([]);
      return;
    }

    debounceRef.current = setTimeout(async () => {
      setLoading(true);
      try {
        const users = await tournamentService.getSimpleUsers(query.trim());
        // Filtra già selezionati
        const selectedIds = new Set(selected.map((u) => u.id));
        setResults(users.filter((u) => !selectedIds.has(u.id)));
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 300);
  }, [query, selected]);

  return (
    <div className="user-picker">
      {/* Selected chips */}
      {selected.length > 0 && (
        <div className="user-picker__chips">
          {selected.map((u) => (
            <span key={u.id} className="user-picker__chip">
              {u.username}
              <button
                type="button"
                className="user-picker__chip-remove"
                onClick={() => onRemove(u.id)}
                aria-label={`Rimuovi ${u.username}`}
              >
                <FontAwesomeIcon icon={faTimes} />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Search input */}
      <div className="user-picker__search-wrap">
        <FontAwesomeIcon icon={faSearch} className="user-picker__search-icon" />
        <input
          className="crea-field__input user-picker__search-input"
          type="text"
          placeholder="Cerca utente per nome…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      {/* Dropdown results */}
      {(loading || results.length > 0) && (
        <ul className="user-picker__dropdown">
          {loading && <li className="user-picker__dropdown-item user-picker__dropdown-item--loading">Ricerca…</li>}
          {!loading && results.map((u) => (
            <li key={u.id} className="user-picker__dropdown-item">
              <button
                type="button"
                className="user-picker__dropdown-btn"
                onClick={() => {
                  onAdd(u);
                  setQuery('');
                  setResults([]);
                }}
              >
                {u.username}
              </button>
            </li>
          ))}
        </ul>
      )}

      {!loading && query.trim() && results.length === 0 && (
        <p className="user-picker__no-results">Nessun utente trovato</p>
      )}
    </div>
  );
}

// ─── Component ────────────────────────────────────────────────────────────────

export function CreaTorneoPage() {
  const { type } = useParams<{ type: string }>();
  const navigate  = useNavigate();
  const { user }  = useAuthContext();

  const isSuperAdmin = user?.role === 'SUPER_ADMIN';

  const [form, setForm]                 = useState<FormState>(DEFAULT_FORM);
  const [invitedUsers, setInvitedUsers] = useState<SimpleUser[]>([]);
  const [submitting, setSubmitting]     = useState(false);
  const [error, setError]               = useState<string | null>(null);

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

  const setCheck = (field: keyof FormState) => (
    e: React.ChangeEvent<HTMLInputElement>
  ) => setForm((f) => ({ ...f, [field]: e.target.checked }));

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

    if (form.startDate && !isFuture(form.startDate)) {
      setError('La data di inizio deve essere nel futuro.');
      return;
    }

    if (form.isPrivate && invitedUsers.length === 0) {
      setError('Aggiungi almeno un utente invitato per il torneo privato.');
      return;
    }

    setSubmitting(true);
    try {
      const tournament = await tournamentService.create({
        name,
        type: tournamentType,
        config: buildConfig(),
        startDate: form.startDate ? localToISO(form.startDate) : undefined,
        isPrivate: form.isPrivate || undefined,
        invitedUserIds: form.isPrivate ? invitedUsers.map((u) => u.id) : undefined,
      });
      navigate(`/tornei/${tournament.id}`, { replace: true });
    } catch {
      setError('Creazione fallita. Riprova.');
      setSubmitting(false);
    }
  };

  const isDateInvalid = !!form.startDate && !isFuture(form.startDate);
  const isPrivateInvalid = form.isPrivate && invitedUsers.length === 0;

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
              placeholder="es. Campionato Primavera 2026"
              value={form.name}
              onChange={set('name')}
              minLength={3}
              maxLength={100}
              autoFocus
            />
          </div>

          {/* Max partecipanti */}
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
          <div className="crea-field">
            <label className="crea-field__label" htmlFor="t-start">
              Data e ora di inizio <span className="crea-field__optional">(opzionale)</span>
            </label>
            <input
              id="t-start"
              className={`crea-field__input${isDateInvalid ? ' crea-field__input--error' : ''}`}
              type="datetime-local"
              value={form.startDate}
              onChange={set('startDate')}
            />
            {isDateInvalid && (
              <span className="crea-field__hint crea-field__hint--error">
                La data deve essere nel futuro
              </span>
            )}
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

          {/* Torneo privato — solo SUPER_ADMIN */}
          {isSuperAdmin && (
            <div className={`crea-config-section${form.isPrivate ? ' crea-config-section--private' : ''}`}>
              {/* Toggle */}
              <div className="crea-private-header">
                <div className="crea-private-header__info">
                  <FontAwesomeIcon icon={faLock} className="crea-private-header__icon" />
                  <div>
                    <p className="crea-config-section__title" style={{ marginBottom: 2 }}>
                      Torneo privato
                    </p>
                    <p className="crea-private-header__desc">
                      Solo gli utenti selezionati possono iscriversi
                    </p>
                  </div>
                </div>
                <label className="crea-toggle" htmlFor="t-private">
                  <input
                    id="t-private"
                    type="checkbox"
                    className="crea-toggle__input"
                    checked={form.isPrivate}
                    onChange={(e) => {
                      setCheck('isPrivate')(e);
                      if (!e.target.checked) setInvitedUsers([]);
                    }}
                  />
                  <span className="crea-toggle__track" />
                </label>
              </div>

              {/* Selezione utenti invitati */}
              {form.isPrivate && (
                <div className="crea-private-fields">
                  <label className="crea-field__label">
                    Utenti invitati{' '}
                    <span className="crea-field__optional">
                      ({invitedUsers.length} selezionat{invitedUsers.length === 1 ? 'o' : 'i'})
                    </span>
                  </label>
                  <UserPicker
                    selected={invitedUsers}
                    onAdd={(u) => setInvitedUsers((prev) => [...prev, u])}
                    onRemove={(id) => setInvitedUsers((prev) => prev.filter((u) => u.id !== id))}
                  />
                  {isPrivateInvalid && (
                    <span className="crea-field__hint crea-field__hint--error">
                      Aggiungi almeno un utente invitato
                    </span>
                  )}
                </div>
              )}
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
              isDateInvalid ||
              isPrivateInvalid
            }
          >
            Crea Torneo
          </Button>

        </form>
      </div>
    </PageLayout>
  );
}
