import { useState, useEffect } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faRightFromBracket } from '@fortawesome/free-solid-svg-icons';
import { PageLayout } from '../components/layout/PageLayout';
import { TopBar } from '../components/layout/TopBar';
import { SectionHeader, Spinner, Divider } from '../components/ui';
import { ProfileHeader } from '../components/ProfileHeader';
import { StatsSection } from '../components/StatsSection';
import { MissionTabs } from '../components/MissionTabs';
import { AvatarUnlockModal } from '../components/AvatarUnlockModal';
import { useProfile } from '../hooks/useProfile';
import { useAuthContext } from '../context/AuthContext';
import { missionsService } from '../services/missionsService';
import { Mission } from '../types';
import './Profilo.css';

// ─── Helpers per tracciare i reward già mostrati ──────────────────────────────

const SHOWN_KEY = 'blades_shown_avatar_rewards';

function getShown(): Set<string> {
  try {
    const raw = localStorage.getItem(SHOWN_KEY);
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}

function markShown(missionId: string): void {
  const shown = getShown();
  shown.add(missionId);
  try { localStorage.setItem(SHOWN_KEY, JSON.stringify([...shown])); } catch { /* ignore */ }
}

// ─────────────────────────────────────────────────────────────────────────────

interface AvatarReward {
  missionId: string;
  name: string;
  url: string;
}

export function ProfiloPage() {
  const { logout } = useAuthContext();
  const { user, stats, avatars, loading, updateAvatar, refreshAvatars } = useProfile();

  const [missions, setMissions] = useState<Mission[]>([]);
  const [missionsLoading, setMissionsLoading] = useState(true);
  const [avatarUnlockQueue, setAvatarUnlockQueue] = useState<AvatarReward[]>([]);

  useEffect(() => {
    if (!user) return;
    missionsService
      .getMy()
      .catch(() => [] as Mission[])
      .then((m) => {
        const list = m as Mission[];
        setMissions(list);

        // Rileva missioni appena completate con avatar reward non ancora mostrate
        const shown = getShown();
        const newRewards: AvatarReward[] = list
          .filter((ms) => ms.status === 'completed' && ms.rewardAvatarUrl && !shown.has(ms.id))
          .map((ms) => ({ missionId: ms.id, name: ms.reward!, url: ms.rewardAvatarUrl! }));

        if (newRewards.length > 0) {
          setAvatarUnlockQueue(newRewards);
        }

        // Sempre: claim retroattivo + refresh catalogo (idempotente)
        missionsService.claimRewards()
          .then(() => refreshAvatars())
          .catch(() => refreshAvatars());
      })
      .finally(() => setMissionsLoading(false));
  }, [user, refreshAvatars]);

  const handleRewardClose = () => {
    setAvatarUnlockQueue((prev) => {
      if (prev.length > 0) markShown(prev[0].missionId);
      return prev.slice(1);
    });
  };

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

      {/* Modal sblocco avatar (coda) */}
      {avatarUnlockQueue.length > 0 && (
        <AvatarUnlockModal
          key={avatarUnlockQueue[0].missionId}
          name={avatarUnlockQueue[0].name}
          imageUrl={avatarUnlockQueue[0].url}
          onClose={handleRewardClose}
        />
      )}
    </PageLayout>
  );
}
