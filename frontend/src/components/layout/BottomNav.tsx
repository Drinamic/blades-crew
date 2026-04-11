import { NavLink, useLocation } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faHouse,
  faTrophy,
  faUser,
  faBoxOpen,
  faLayerGroup,
} from '@fortawesome/free-solid-svg-icons';
import './BottomNav.css';

const NAV_ITEMS = [
  { to: '/home',       icon: faHouse,      label: 'Home'      },
  { to: '/tornei',     icon: faTrophy,     label: 'Tornei'    },
  { to: '/inventario', icon: faBoxOpen,    label: 'Inventario'},
  { to: '/combo',      icon: faLayerGroup, label: 'Combo'     },
  { to: '/profilo',    icon: faUser,       label: 'Profilo'   },
];

export function BottomNav() {
  const location = useLocation();

  return (
    <nav className="bottom-nav" aria-label="Navigazione principale">
      <div className="bottom-nav__track">
        {NAV_ITEMS.map(({ to, icon, label }) => {
          const isActive =
            to === '/home' ? location.pathname === '/home' : location.pathname.startsWith(to);

          return (
            <NavLink
              key={to}
              to={to}
              className={`bottom-nav__item ${isActive ? 'bottom-nav__item--active' : ''}`}
              aria-label={label}
            >
              <span className="bottom-nav__icon-wrap">
                <FontAwesomeIcon icon={icon} className="bottom-nav__icon" />
                {isActive && <span className="bottom-nav__dot" aria-hidden="true" />}
              </span>
              <span className="bottom-nav__label">{label}</span>
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
