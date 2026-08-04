import { NavLink } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { SIDEBAR_ITEMS } from './sidebarConfig';

export const Sidebar = () => {
  const { user } = useAuth();

  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <NavLink to="/" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', textDecoration: 'none' }}>
          <img src="/logo.png" alt="Giverny" style={{ height: '42px', width: 'auto', objectFit: 'contain' }} />
        </NavLink>
      </div>

      <nav className="sidebar-nav">
        {SIDEBAR_ITEMS.filter(item => !item.permission || user?.permissions.includes(item.permission)).map(item => (
          <NavLink key={item.to} to={item.to} className="sidebar-link" end={item.end}>
            {item.icon}
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>


    </aside>
  );
};
