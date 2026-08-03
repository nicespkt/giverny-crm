import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { ThemeToggle } from './ThemeToggle';
import { UserProfileMenu } from './UserProfileMenu';
import { Sidebar } from './Sidebar';

interface LayoutProps {
  children: ReactNode;
}

export const Layout = ({ children }: LayoutProps) => {
  const { logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="page">
      <Sidebar />
      <div className="page-with-sidebar">
        <nav className="navbar">
          <div className="navbar-content" style={{ padding: '0 2rem' }}>
            <div style={{ flex: 1 }}></div>
            <div className="navbar-actions">
              <ThemeToggle />
              <UserProfileMenu />
              <button className="btn btn-secondary btn-sm" onClick={handleLogout}>
                Logout
              </button>
            </div>
          </div>
        </nav>
        <div className="page-content">
          {children}
        </div>
      </div>
    </div>
  );
};
