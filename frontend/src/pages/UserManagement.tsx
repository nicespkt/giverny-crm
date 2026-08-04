import { useState, useEffect, type FormEvent } from 'react';
import type { User } from '../types';
import { Permission } from '../types';
import { usersAPI } from '../services/api';
import { Layout } from '../components/Layout';
import { SIDEBAR_ITEMS } from '../components/sidebarConfig';

export const UserManagement = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingUserId, setEditingUserId] = useState<number | null>(null);
  const [editPermissions, setEditPermissions] = useState<Permission[]>([]);

  const [formData, setFormData] = useState({
    username: '',
    email: '',
    password: '',
    permissions: [] as Permission[],
  });

  useEffect(() => {
    loadUsers();
  }, []);

  const loadUsers = async () => {
    try {
      const response = await usersAPI.getAll();
      setUsers(response.data);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to load users');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateUser = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await usersAPI.create(formData);
      setFormData({ username: '', email: '', password: '', permissions: [] });
      setShowCreateForm(false);
      await loadUsers();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to create user');
    }
  };

  const handleResetPassword = async (userId: number) => {
    if (!confirm("Are you sure you want to reset this user's password to the default?")) return;

    try {
      await usersAPI.update(userId, { reset_to_default: true } as any);
      alert('Password reset to default successfully');
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to reset password');
    }
  };

  const openEditPermissions = (user: User) => {
    setEditingUserId(user.id);
    setEditPermissions(user.permissions || []);
  };

  const handleSavePermissions = async () => {
    if (!editingUserId) return;
    try {
      await usersAPI.update(editingUserId, { permissions: editPermissions });
      await loadUsers();
      setEditingUserId(null);
      alert('Permissions updated successfully');
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to change permissions');
    }
  };

  const handleTogglePermission = (perm: Permission, isEditing: boolean) => {
    if (isEditing) {
      setEditPermissions(prev => 
        prev.includes(perm) ? prev.filter(p => p !== perm) : [...prev, perm]
      );
    } else {
      setFormData(prev => ({
        ...prev,
        permissions: prev.permissions.includes(perm) 
          ? prev.permissions.filter(p => p !== perm) 
          : [...prev.permissions, perm]
      }));
    }
  };

  const formatPermission = (perm: string) => {
    const items = SIDEBAR_ITEMS.filter(item => item.permission === perm);
    if (items.length > 0) {
      return items.map(i => i.label).join(', ');
    }
    return perm.replace('_', ' ').toLowerCase().replace(/\b\w/g, l => l.toUpperCase());
  };

  const handleDeleteUser = async (userId: number, username: string) => {
    if (!confirm(`Delete user "${username}"?`)) return;

    try {
      await usersAPI.delete(userId);
      await loadUsers();
      alert('User deleted successfully');
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to delete user');
    }
  };

  if (isLoading) {
    return (
      <Layout>
        <div className="loading">Loading...</div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="page-header">
        <h1 className="page-title">User Management</h1>
        <button
          onClick={() => setShowCreateForm(!showCreateForm)}
          className="btn btn-primary"
        >
          {showCreateForm ? 'Cancel' : 'Create User'}
        </button>
      </div>

      {error && (
        <div className="alert alert-error">
          {error}
        </div>
      )}

      {showCreateForm && (
        <div className="card" style={{ marginBottom: '1.5rem' }}>
          <h2 className="card-header">Create New User</h2>
          <form onSubmit={handleCreateUser}>
            <div style={{ display: 'grid', gap: '1rem', gridTemplateColumns: '1fr 1fr' }}>
              <div className="form-group">
                <label className="form-label">Username</label>
                <input
                  type="text"
                  className="form-input"
                  value={formData.username}
                  onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                  required
                  placeholder="Enter username"
                />
              </div>

              <div className="form-group">
                <label className="form-label">Email</label>
                <input
                  type="email"
                  className="form-input"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  required
                  placeholder="Enter email"
                />
              </div>

              <div className="form-group">
                <label className="form-label">Password</label>
                <input
                  type="password"
                  className="form-input"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  required
                  placeholder="Enter password"
                />
              </div>

              <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                <label className="form-label">Permissions</label>
                <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
                  {Object.values(Permission).map(perm => (
                    <label key={perm} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                      <input 
                        type="checkbox"
                        checked={formData.permissions.includes(perm)}
                        onChange={() => handleTogglePermission(perm, false)}
                      />
                      {formatPermission(perm)}
                    </label>
                  ))}
                </div>
              </div>
            </div>

            <div style={{ marginTop: '1rem' }}>
              <button type="submit" className="btn btn-primary">
                Create User
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="table-container">
        <table className="table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Username</th>
              <th>Email</th>
              <th>Permissions</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.map((user) => (
              <tr key={user.id}>
                <td>#{user.id}</td>
                <td style={{ fontWeight: '500' }}>{user.username}</td>
                <td style={{ color: 'var(--text-secondary)' }}>{user.email}</td>
                <td>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                    {Array.from(new Set(user.permissions || [])).map(p => (
                      <span key={p} className="badge badge-success" style={{ fontSize: '0.7rem' }}>
                        {formatPermission(p)}
                      </span>
                    ))}
                  </div>
                </td>
                <td>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button
                      onClick={() => handleResetPassword(user.id)}
                      className="btn btn-secondary btn-sm"
                      disabled={user.username === import.meta.env.ADMIN_USERNAME}
                      title={user.username === import.meta.env.ADMIN_USERNAME ? "Cannot reset the admin password" : ""}
                    >
                      Reset Password
                    </button>
                    <button
                      onClick={() => openEditPermissions(user)}
                      className="btn btn-secondary btn-sm"
                      disabled={user.username === import.meta.env.ADMIN_USERNAME}
                      title={user.username === import.meta.env.ADMIN_USERNAME ? "Cannot edit the admin permissions" : ""}
                    >
                      Edit Permissions
                    </button>
                    <button
                      onClick={() => handleDeleteUser(user.id, user.username)}
                      className="btn btn-danger btn-sm"
                      disabled={user.username === import.meta.env.ADMIN_USERNAME}
                      title={user.username === import.meta.env.ADMIN_USERNAME ? "Cannot delete the admin account" : undefined}
                    >
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Edit Permissions Modal */}
      {editingUserId && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div className="card" style={{ width: '400px' }}>
            <h2 className="card-header">Edit Permissions</h2>
            <div style={{ padding: '1.5rem' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {Object.values(Permission).map(perm => (
                  <label key={perm} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                    <input 
                      type="checkbox"
                      checked={editPermissions.includes(perm)}
                      onChange={() => handleTogglePermission(perm, true)}
                    />
                    {formatPermission(perm)}
                  </label>
                ))}
              </div>
              <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1.5rem', justifyContent: 'flex-end' }}>
                <button className="btn btn-secondary" onClick={() => setEditingUserId(null)}>Cancel</button>
                <button className="btn btn-primary" onClick={handleSavePermissions}>Save</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {users.length === 0 && (
        <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-secondary)' }}>
          No users found
        </div>
      )}
    </Layout>
  );
};
