import { useNavigate } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faSun, faMoon, faBell } from '@fortawesome/free-solid-svg-icons';
import { useTheme } from '../../hooks/useTheme';
import './TopBar.css';

interface TopBarProps {
  title: string;
  subtitle?: string;
  showThemeToggle?: boolean;
  showNotifications?: boolean;
  /** Red dot on the bell when there are unread notifications */
  unreadCount?: number;
  right?: React.ReactNode;
}

export function TopBar({
  title,
  subtitle,
  showThemeToggle = true,
  showNotifications = false,
  unreadCount = 0,
  right,
}: TopBarProps) {
  const { isDark, toggle } = useTheme();
  const navigate = useNavigate();

  return (
    <header className="topbar">
      <div className="topbar__inner container">
        <div className="topbar__titles">
          <h1 className="topbar__title">{title}</h1>
          {subtitle && <p className="topbar__subtitle">{subtitle}</p>}
        </div>

        <div className="topbar__actions">
          {right}
          {showNotifications && (
            <button
              className="topbar__btn topbar__btn--bell"
              aria-label={`Notifiche${unreadCount > 0 ? ` (${unreadCount} non lette)` : ''}`}
              onClick={() => navigate('/notifiche')}
            >
              <FontAwesomeIcon icon={faBell} />
              {unreadCount > 0 && (
                <span className="topbar__bell-badge" aria-hidden="true">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>
          )}
          {showThemeToggle && (
            <button className="topbar__btn" onClick={toggle} aria-label="Cambia tema">
              <FontAwesomeIcon icon={isDark ? faSun : faMoon} />
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
