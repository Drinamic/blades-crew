import { useState } from 'react';
import { AuthUser } from '../../types';
import { AvatarCatalog } from '../AvatarCatalog';
import './ProfileHeader.css';

interface ProfileHeaderProps {
  user: AuthUser;
  onAvatarChange: (avatarUrl: string) => Promise<void>;
}

function isUrl(str: string): boolean {
  return str.startsWith('http') || str.startsWith('/');
}

export function ProfileHeader({ user, onAvatarChange }: ProfileHeaderProps) {
  const [catalogOpen, setCatalogOpen] = useState(false);
  const initials = user.username.slice(0, 2).toUpperCase();

  const roleLabel =
    user.role === 'SUPER_ADMIN' ? 'Super Admin' : user.role === 'ADMIN' ? 'Admin' : null;

  return (
    <>
      <div className="profile-header">
        {/* Avatar with edit button */}
        <div className="profile-header__avatar-wrap">
          <button
            className="profile-header__avatar-btn"
            onClick={() => setCatalogOpen(true)}
            aria-label="Cambia avatar"
          >
            {user.avatarUrl ? (
              isUrl(user.avatarUrl) ? (
                <img
                  src={user.avatarUrl}
                  alt={user.username}
                  className="profile-header__avatar-img"
                />
              ) : (
                <span className="profile-header__avatar-emoji">{user.avatarUrl}</span>
              )
            ) : (
              <span className="profile-header__avatar-fallback">{initials}</span>
            )}
          </button>
          <span className="profile-header__avatar-edit" aria-hidden>✏️</span>
        </div>

        {/* Identity */}
        <div className="profile-header__identity">
          <h2 className="profile-header__username">{user.username}</h2>
          {roleLabel && (
            <span className={`profile-header__role profile-header__role--${user.role.toLowerCase()}`}>
              {roleLabel}
            </span>
          )}
        </div>
      </div>

      {catalogOpen && (
        <AvatarCatalog
          currentAvatar={user.avatarUrl}
          onConfirm={onAvatarChange}
          onClose={() => setCatalogOpen(false)}
        />
      )}
    </>
  );
}
