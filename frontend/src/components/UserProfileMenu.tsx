import { useState, useRef, useEffect, type FormEvent } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { authAPI } from '../services/api';

export const UserProfileMenu = () => {
  const { user } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  
  // Password modal state
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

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
  }, [isOpen, isPasswordModalOpen]);

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    setPasswordError('');
    setPasswordSuccess(false);

    if (newPassword !== confirmPassword) {
      setPasswordError('Passwords do not match');
      return;
    }
    
    if (newPassword.length < 6) {
      setPasswordError('Password must be at least 6 characters');
      return;
    }

    if (!currentPassword) {
      setPasswordError('Current password is required');
      return;
    }

    try {
      setIsSubmitting(true);
      await authAPI.changePassword({ currentPassword, newPassword });
      setPasswordSuccess(true);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setTimeout(() => {
        setIsPasswordModalOpen(false);
        setPasswordSuccess(false);
      }, 2000);
    } catch (error: any) {
      setPasswordError(error.response?.data?.error || 'Failed to update password');
    } finally {
      setIsSubmitting(false);
    }
  };

  const formatPermission = (perm: string) => {
    return perm.replace('_', ' ').toLowerCase().replace(/\b\w/g, l => l.toUpperCase());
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
              <span className="badge badge-primary">
                {user?.permissions.length} Permissions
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
              <span className="profile-info-label">Permissions</span>
              <span className="profile-info-value" style={{ fontWeight: '500', display: 'flex', flexDirection: 'column', gap: '4px', alignItems: 'flex-end' }}>
                {user?.permissions.map(p => (
                  <span key={p} className="badge badge-success" style={{ fontSize: '0.7rem' }}>{formatPermission(p)}</span>
                ))}
              </span>
            </div>
            {user?.username !== import.meta.env.ADMIN_USERNAME && (
              <div style={{ marginTop: '1rem', display: 'flex', justifyContent: 'center' }}>
                <button 
                  className="btn btn-secondary btn-sm" 
                  style={{ width: '100%' }}
                  onClick={() => {
                    setIsOpen(false);
                    setIsPasswordModalOpen(true);
                    setPasswordError('');
                    setPasswordSuccess(false);
                    setCurrentPassword('');
                    setNewPassword('');
                    setConfirmPassword('');
                  }}
                >
                  Change Password
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Change Password Modal */}
      {isPasswordModalOpen && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div className="card" style={{ width: '400px', backgroundColor: 'var(--bg-primary)' }}>
            <h2 className="card-header">Change Password</h2>
            <div style={{ padding: '1.5rem' }}>
              {passwordSuccess ? (
                <div className="alert alert-success">
                  Password updated successfully!
                </div>
              ) : (
                <form onSubmit={handleChangePassword}>
                  <div className="form-group">
                    <label className="form-label">Current Password</label>
                    <input
                      type="password"
                      className="form-input"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">New Password</label>
                    <input
                      type="password"
                      className="form-input"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Confirm Password</label>
                    <input
                      type="password"
                      className="form-input"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      required
                    />
                  </div>

                  {passwordError && (
                    <div className="alert alert-error" style={{ marginBottom: '1rem' }}>
                      {passwordError}
                    </div>
                  )}

                  <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
                    <button
                      type="button"
                      onClick={() => setIsPasswordModalOpen(false)}
                      className="btn btn-secondary"
                      disabled={isSubmitting}
                    >
                      Cancel
                    </button>
                    <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
                      {isSubmitting ? 'Saving...' : 'Save Password'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
