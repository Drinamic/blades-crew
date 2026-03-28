import { PageLayout } from '../components/layout/PageLayout';
import { TopBar } from '../components/layout/TopBar';
import { Card, Button, Badge, SectionHeader, Spinner, EmptyState } from '../components/ui';
import { useAuthContext } from '../context/AuthContext';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faUser, faSignOut, faTrophy, faMedal, faShield,
} from '@fortawesome/free-solid-svg-icons';
import './Profilo.css';

export function ProfiloPage() {
  const { user, logout } = useAuthContext();

  return (
    <PageLayout header={<TopBar title="Profilo" />}>
      <div className="profilo-page animate-fade-in">
        {/* Avatar + identity */}
        <div className="profilo-page__hero">
          <div className="profilo-page__avatar">
            {user?.avatarUrl ? (
              <img src={user.avatarUrl} alt={user.username} />
            ) : (
              <FontAwesomeIcon icon={faUser} />
            )}
          </div>
          <div>
            <h2 className="profilo-page__username">{user?.username ?? '—'}</h2>
            <p className="profilo-page__email">{user?.email ?? '—'}</p>
            {user?.role !== 'USER' && (
              <Badge variant="accent">{user?.role}</Badge>
            )}
          </div>
        </div>

        {/* Quick stats */}
        <div className="profilo-page__stats">
          {[
            { icon: faTrophy,  label: 'Tornei',  value: '—' },
            { icon: faMedal,   label: 'Vittorie', value: '—' },
            { icon: faShield,  label: 'Winrate',  value: '—' },
          ].map(({ icon, label, value }) => (
            <Card key={label} className="profilo-page__stat">
              <FontAwesomeIcon icon={icon} className="profilo-page__stat-icon" />
              <p className="profilo-page__stat-val">{value}</p>
              <p className="profilo-page__stat-lbl">{label}</p>
            </Card>
          ))}
        </div>

        <SectionHeader title="Account" />
        <Card>
          <Button variant="danger" fullWidth onClick={logout}>
            <FontAwesomeIcon icon={faSignOut} /> Logout
          </Button>
        </Card>
      </div>
    </PageLayout>
  );
}
