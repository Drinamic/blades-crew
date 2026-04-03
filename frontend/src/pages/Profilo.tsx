import { useState, useEffect } from 'react';
import { PageLayout } from '../components/layout/PageLayout';
import { TopBar } from '../components/layout/TopBar';
import { Button, SectionHeader, Spinner, Divider } from '../components/ui';
import { MissionCard } from '../components/BadgeMissionCard';
import { ProfileHeader } from '../components/ProfileHeader';
import { StatsSection } from '../components/StatsSection';
import { BadgeGrid } from '../components/BadgeGrid';
import { useProfile } from '../hooks/useProfile';
import { useAuthContext } from '../context/AuthContext';
import { missionsService } from '../services/missionsService';
import { Mission } from '../types';
import './Profilo.css';

export function ProfiloPage() {
  const { logout } = useAuthContext();
  const { user, stats, badges, avatars, loading, updateAvatar } = useProfile();

  const [missions, setMissions] = useState<Mission[]>([]);
  const [missionsLoading, setMissionsLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    missionsService
      .getMy()
      .catch(() => [] as Mission[])
      .then((m) => setMissions(m as Mission[]))
      .finally(() => setMissionsLoading(false));
  }, [user]);

  return (
    <PageLayout header={<TopBar title="Profilo" />}>
      <div className="profilo-page animate-fade-in">
        {/* Header: avatar + identity */}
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

        {/* Missioni attive */}
        {!missionsLoading && missions.length > 0 && (
          <section>
            <SectionHeader
              title="🎯 Missioni"
              action={
                <span className="profilo-page__mission-count">
                  {missions.filter((m) => m.status === 'completed').length}/{missions.length}
                </span>
              }
            />
            <div className="profilo-page__mission-list">
              {missions.map((m) => (
                <MissionCard key={m.id} mission={m} />
              ))}
            </div>
          </section>
        )}

        <Divider />

        {/* Logout */}
        <Button variant="danger" fullWidth onClick={logout}>
          Logout
        </Button>
      </div>
    </PageLayout>
  );
}
