import { useState, useRef, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';

export const UserProfileMenu = () => {
  const { user } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const getRoleBadgeClass = (role?: string) => {
    switch (role) {
      case 'ADMIN':
        return 'badge-danger';
      case 'LINE_PRODUCTION':
        return 'badge-primary';
      default:
        return 'badge-success';
    }
  };

  return (
    <div className="profile-menu-wrapper" ref={dropdownRef} style={{ position: 'relative' }}>
      <button
        className="profile-btn"
        onClick={() => setIsOpen(!isOpen)}
        aria-label="User Profile"
        title="View Profile Details"
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
          <circle cx="12" cy="7" r="4" />
        </svg>
      </button>

      {isOpen && (
        <div className="profile-dropdown-card">
          <div className="profile-dropdown-header">
            <div className="profile-avatar-circle">
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                <circle cx="12" cy="7" r="4" />
              </svg>
            </div>
            <div className="profile-header-info">
              <div className="profile-header-name">{user?.username}</div>
              <span className={`badge ${getRoleBadgeClass(user?.role)}`}>
                {user?.role}
              </span>
            </div>
          </div>

          <div className="profile-dropdown-divider" />

          <div className="profile-dropdown-body">
            <div className="profile-info-row">
              <span className="profile-info-label">Email</span>
              <span className="profile-info-value">{user?.email || '-'}</span>
            </div>
            {user?.id && (
              <div className="profile-info-row">
                <span className="profile-info-label">User ID</span>
                <span className="profile-info-value">#{user.id}</span>
              </div>
            )}
            <div className="profile-info-row">
              <span className="profile-info-label">Role</span>
              <span className="profile-info-value" style={{ fontWeight: '500' }}>
                {user?.role}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
