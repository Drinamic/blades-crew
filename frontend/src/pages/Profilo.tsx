import { useState, useEffect } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faRightFromBracket } from '@fortawesome/free-solid-svg-icons';
import { PageLayout } from '../components/layout/PageLayout';
import { TopBar } from '../components/layout/TopBar';
import { SectionHeader, Spinner, Divider } from '../components/ui';
import { ProfileHeader } from '../components/ProfileHeader';
import { StatsSection } from '../components/StatsSection';
import { BadgeGrid } from '../components/BadgeGrid';
import { MissionTabs } from '../components/MissionTabs';
import { useProfile } from '../hooks/useProfile';
import { useAuthContext } from '../context/AuthContext';
import { missionsService } from '../services/missionsService';
import { Mission } from '../types';
import './Profilo.css';

export function ProfiloPage() {
  const { logout } = useAuthContext();
  const { user, stats, badges, avatars, loading, updateAvatar } = useProfile();

  const [missions, setMissions]         = useState<Mission[]>([]);
  const [missionsLoading, setMissionsLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    missionsService
      .getMy()
      .catch(() => [] as Mission[])
      .then((m) => setMissions(m as Mission[]))
      .finally(() => setMissionsLoading(false));
  }, [user]);

  const logoutButton = (
    <button
      className="topbar__btn topbar__btn--logout"
      onClick={logout}
      aria-label="Logout"
      title="Logout"
    >
      <FontAwesomeIcon icon={faRightFromBracket} />
    </button>
  );

  return (
    <PageLayout header={<TopBar title="Profilo" right={logoutButton} />}>
      <div className="profilo-page animate-fade-in">

        {/* Avatar + identity */}
        {user && (
          <ProfileHeader user={user} avatars={avatars} onAvatarChange={updateAvatar} />
        )}

        {/* Stats */}
        <StatsSection stats={stats} />

        {loading && (
          <div className="profilo-page__loading">
            <Spinner size="md" />
          </div>
        )}

        {/* Badge */}
        {!loading && (
          <section>
            <SectionHeader
              title={`🏅 Badge${badges.length > 0 ? ` (${badges.filter((b) => b.unlockedAt).length}/${badges.length})` : ''}`}
            />
            <BadgeGrid badges={badges} />
          </section>
        )}

        {/* Missioni — tabs per tipo */}
        {!missionsLoading && (
          <section>
            <SectionHeader title="🎯 Missioni" />
            <MissionTabs missions={missions} />
          </section>
        )}

        {missionsLoading && (
          <div className="profilo-page__loading">
            <Spinner size="sm" />
          </div>
        )}

        <Divider />
      </div>
    </PageLayout>
  );
}
