import { useState, useEffect } from 'react';
import { PageLayout } from '../components/layout/PageLayout';
import { TopBar } from '../components/layout/TopBar';
import { Button, SectionHeader, Spinner, Divider } from '../components/ui';
import { UserProfile } from '../components/UserProfile';
import { BadgeCard, MissionCard } from '../components/BadgeMissionCard';
import { useAuthContext } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { statsService } from '../services/statsService';
import { badgesService } from '../services/badgesService';
import { missionsService } from '../services/missionsService';
import { UserStats, AppBadge, Mission } from '../types';
import './Profilo.css';

export function ProfiloPage() {
  const { user, logout } = useAuthContext();
  const { addToast } = useToast();

  const [stats, setStats]       = useState<UserStats | null>(null);
  const [badges, setBadges]     = useState<AppBadge[]>([]);
  const [missions, setMissions] = useState<Mission[]>([]);
  const [loading, setLoading]   = useState(true);

  useEffect(() => {
    if (!user) return;
    Promise.all([
      statsService.getMyStats().catch(() => null),
      badgesService.getMy().catch(() => []),
      missionsService.getMy().catch(() => []),
    ]).then(([s, b, m]) => {
      setStats(s);
      setBadges(b as AppBadge[]);
      setMissions(m as Mission[]);
    }).catch(() => {
      addToast('info', 'Profilo', 'Impossibile caricare i dati del profilo.');
    }).finally(() => setLoading(false));
  }, [user, addToast]);

  const totalScore = stats
    ? stats.totalWins * 3 + (stats.tournamentsWon * 10)
    : undefined;

  return (
    <PageLayout header={<TopBar title="Profilo" />}>
      <div className="profilo-page animate-fade-in">
        {/* User Profile card */}
        {user && (
          <UserProfile
            user={user}
            stats={stats ?? undefined}
            totalScore={totalScore}
          />
        )}

        {loading && (
          <div className="profilo-page__loading"><Spinner size="md" /></div>
        )}

        {/* Badge */}
        {!loading && badges.length > 0 && (
          <section>
            <SectionHeader title={`🏅 Badge (${badges.length})`} />
            <div className="profilo-page__badge-list">
              {badges.map((b) => <BadgeCard key={b.id} badge={b} />)}
            </div>
          </section>
        )}

        {/* Missioni attive */}
        {!loading && missions.length > 0 && (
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
              {missions.map((m) => <MissionCard key={m.id} mission={m} />)}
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
