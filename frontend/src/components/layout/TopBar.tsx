import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faSun, faMoon, faBell } from '@fortawesome/free-solid-svg-icons';
import { useTheme } from '../../hooks/useTheme';
import './TopBar.css';

interface TopBarProps {
  title: string;
  subtitle?: string;
  showThemeToggle?: boolean;
  showNotifications?: boolean;
  right?: React.ReactNode;
}

export function TopBar({
  title,
  subtitle,
  showThemeToggle = true,
  showNotifications = false,
  right,
}: TopBarProps) {
  const { isDark, toggle } = useTheme();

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
            <button className="topbar__btn" aria-label="Notifiche">
              <FontAwesomeIcon icon={faBell} />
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
