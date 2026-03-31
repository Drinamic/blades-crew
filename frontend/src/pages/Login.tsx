import { useState, FormEvent } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faEye, faEyeSlash } from '@fortawesome/free-solid-svg-icons';
import { useAuthContext } from '../context/AuthContext';
import { Button } from '../components/ui';
import './Login.css';

type Mode = 'login' | 'register';

export function LoginPage() {
  const { isAuthenticated, login, register, isLoading, error, clearError } = useAuthContext();
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>('login');
  const [showPwd, setShowPwd] = useState(false);
  const [form, setForm] = useState({ username: '', email: '', password: '' });

  if (isAuthenticated) return <Navigate to="/home" replace />;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    clearError();
    if (mode === 'login') {
      await login({ identifier: form.email || form.username, password: form.password });
    } else {
      await register({ username: form.username, email: form.email, password: form.password });
    }
    navigate('/');
  };

  const set = (key: string) => (e: React.ChangeEvent<HTMLInputElement>) => {
    clearError();
    setForm((f) => ({ ...f, [key]: e.target.value }));
  };

  return (
    <div className="login-page">
      {/* Background decoration */}
      <div className="login-page__bg" aria-hidden>
        <div className="login-page__orb login-page__orb--1" />
        <div className="login-page__orb login-page__orb--2" />
      </div>

      <div className="login-page__card">
        {/* Logo */}
        <div className="login-page__logo">
          <span className="login-page__logo-icon">⚡</span>
          <h1 className="login-page__logo-text">Blades Crew</h1>
        </div>

        {/* Mode toggle */}
        <div className="login-page__toggle">
          <button
            className={`login-page__toggle-btn ${mode === 'login' ? 'login-page__toggle-btn--active' : ''}`}
            onClick={() => { setMode('login'); clearError(); }}
          >
            Accedi
          </button>
          <button
            className={`login-page__toggle-btn ${mode === 'register' ? 'login-page__toggle-btn--active' : ''}`}
            onClick={() => { setMode('register'); clearError(); }}
          >
            Registrati
          </button>
        </div>

        <form className="login-page__form" onSubmit={handleSubmit} noValidate>
          {/* Username (always shown for register, optional for login) */}
          {mode === 'register' && (
            <div className="login-page__field">
              <label className="login-page__label">Username</label>
              <input
                className="login-page__input"
                type="text"
                placeholder="il_tuo_username"
                value={form.username}
                onChange={set('username')}
                autoComplete="username"
                required
              />
            </div>
          )}

          {/* Email / identifier */}
          <div className="login-page__field">
            <label className="login-page__label">
              {mode === 'login' ? 'Email o Username' : 'Email'}
            </label>
            <input
              className="login-page__input"
              type={mode === 'register' ? 'email' : 'text'}
              placeholder={mode === 'login' ? 'email o username' : 'la@tuaemail.it'}
              value={form.email}
              onChange={set('email')}
              autoComplete="email"
              required
            />
          </div>

          {/* Password */}
          <div className="login-page__field">
            <label className="login-page__label">Password</label>
            <div className="login-page__input-wrap">
              <input
                className="login-page__input login-page__input--with-icon"
                type={showPwd ? 'text' : 'password'}
                placeholder="••••••••"
                value={form.password}
                onChange={set('password')}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                required
                minLength={6}
              />
              <button
                type="button"
                className="login-page__eye"
                onClick={() => setShowPwd((v) => !v)}
                aria-label={showPwd ? 'Nascondi password' : 'Mostra password'}
              >
                <FontAwesomeIcon icon={showPwd ? faEyeSlash : faEye} />
              </button>
            </div>
          </div>

          {/* Error */}
          {error && <p className="login-page__error">{error}</p>}

          <Button type="submit" variant="primary" fullWidth size="lg" loading={isLoading}>
            {mode === 'login' ? 'Entra' : 'Crea account'}
          </Button>
        </form>
      </div>
    </div>
  );
}
