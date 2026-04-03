import { useState } from 'react';
import { AuthUser, AvatarItem } from '../../types';
import { AvatarCatalog } from '../AvatarCatalog';
import './ProfileHeader.css';

interface ProfileHeaderProps {
  user: AuthUser;
  avatars: AvatarItem[];
  onAvatarChange: (avatarName: string) => Promise<void>;
}

export function ProfileHeader({ user, avatars, onAvatarChange }: ProfileHeaderProps) {
  const [catalogOpen, setCatalogOpen] = useState(false);
  const initials = user.username.slice(0, 2).toUpperCase();

  const roleLabel =
    user.role === 'SUPER_ADMIN' ? 'Super Admin' : user.role === 'ADMIN' ? 'Admin' : null;

  /** Nome file dell'avatar corrente (estratto dall'URL MinIO) */
  const currentAvatarName = user.avatarUrl
    ? user.avatarUrl.split('/').pop()
    : undefined;

  return (
    <>
      <div className="profile-header">
        {/* Avatar con bottone di modifica */}
        <div className="profile-header__avatar-wrap">
          <button
            className="profile-header__avatar-btn"
            onClick={() => setCatalogOpen(true)}
            aria-label="Cambia avatar"
          >
            {user.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.username}
                className="profile-header__avatar-img"
              />
            ) : (
              <span className="profile-header__avatar-fallback">{initials}</span>
            )}
          </button>
          <span className="profile-header__avatar-edit" aria-hidden>✏️</span>
        </div>

        {/* Identità */}
        <div className="profile-header__identity">
          <h2 className="profile-header__username">{user.username}</h2>
          {roleLabel && (
            <span
              className={`profile-header__role profile-header__role--${user.role.toLowerCase()}`}
            >
              {roleLabel}
            </span>
          )}
        </div>
      </div>

      {catalogOpen && (
        <AvatarCatalog
          avatars={avatars}
          currentAvatarName={currentAvatarName}
          onConfirm={onAvatarChange}
          onClose={() => setCatalogOpen(false)}
        />
      )}
    </>
  );
}
