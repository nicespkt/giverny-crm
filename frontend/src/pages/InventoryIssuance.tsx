import { useState, useEffect } from 'react';
import { inventoryAPI } from '../services/api';
import type { MaterialRequest } from '../types';
import { Layout } from '../components/Layout';

export const InventoryIssuance = () => {
  const [requests, setRequests] = useState<MaterialRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchRequests = async () => {
    try {
      const { data } = await inventoryAPI.getRequests();
      setRequests(data);
    } catch (err) {
      setError('Failed to load request queue');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRequests();
    
    // Polling every 15 seconds
    const interval = setInterval(fetchRequests, 15000);
    return () => clearInterval(interval);
  }, []);

  const handleFulfill = async (id: number) => {
    if (!window.confirm('Are you sure you want to fulfill this request? This will deduct the stock automatically.')) {
      return;
    }

    try {
      await inventoryAPI.fulfillRequest(id);
      fetchRequests();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to fulfill request');
    }
  };

  if (loading && requests.length === 0) {
    return (
      <Layout>
        <div className="page-container" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
          <div style={{ textAlign: 'center' }}>
            <div style={{
              width: '48px', height: '48px', border: '4px solid var(--border-color)',
              borderTopColor: 'var(--primary)', borderRadius: '50%',
              animation: 'spin 0.8s linear infinite', margin: '0 auto 1rem',
            }} />
            <p style={{ color: 'var(--text-secondary)', fontSize: '1rem' }}>Loading request queue...</p>
          </div>
        </div>
      </Layout>
    );
  }

  const pendingRequests = requests.filter(r => r.status === 'PENDING');
  const historyRequests = requests.filter(r => r.status !== 'PENDING');

  return (
    <Layout>
      <div className="page-container" style={{ maxWidth: '1200px', margin: '0 auto', padding: '2rem 1.5rem' }}>
        
        {/* Error Message */}
        {error && (
          <div style={{
            padding: '0.875rem 1.25rem',
            backgroundColor: 'rgba(239, 68, 68, 0.1)',
            border: '1px solid rgba(239, 68, 68, 0.3)',
            color: '#ef4444',
            borderRadius: '0.75rem',
            marginBottom: '1.25rem',
            fontWeight: 600,
            fontSize: '0.9375rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
          }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <circle cx="12" cy="12" r="10" /><line x1="15" y1="9" x2="9" y2="15" /><line x1="9" y1="9" x2="15" y2="15" />
            </svg>
            {error}
          </div>
        )}

        {/* Page Header */}
        <div style={{ marginBottom: '2.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
            <div style={{
              width: '48px', height: '48px', borderRadius: '0.85rem',
              background: 'linear-gradient(135deg, var(--primary), #818cf8)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff',
              boxShadow: '0 4px 14px rgba(99, 102, 241, 0.3)',
            }}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
              </svg>
            </div>
            <div>
              <h1 style={{ fontSize: '1.875rem', fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>
                Inventory Issuance
              </h1>
              <p style={{ color: 'var(--text-secondary)', margin: '0.2rem 0 0 0', fontSize: '0.9375rem' }}>
                คิวเบิกของ — Review and fulfill material requests
              </p>
            </div>
          </div>
        </div>

        {/* Pending Requests Section */}
        <div style={{ marginBottom: '3.5rem' }}>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            Pending Requests
            {pendingRequests.length > 0 && (
              <span style={{
                backgroundColor: 'var(--primary)', color: '#fff',
                fontSize: '0.75rem', fontWeight: 700,
                padding: '0.15rem 0.6rem', borderRadius: '9999px',
                boxShadow: '0 2px 8px rgba(99, 102, 241, 0.4)'
              }}>
                {pendingRequests.length}
              </span>
            )}
          </h2>
          
          {pendingRequests.length === 0 ? (
            <div className="card" style={{ padding: '3.5rem 2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
              <div style={{
                width: '64px', height: '64px', borderRadius: '50%',
                backgroundColor: 'var(--bg-secondary)',
                display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                marginBottom: '1rem', color: 'var(--text-tertiary)',
              }}>
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z" />
                  <path d="M9 12l2 2 4-4" />
                </svg>
              </div>
              <div style={{ fontSize: '1.125rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '0.35rem' }}>
                All Caught Up!
              </div>
              <p style={{ margin: 0, fontSize: '0.9375rem' }}>
                There are no pending requests to fulfill at this time.
              </p>
            </div>
          ) : (
            <div style={{
              display: 'grid',
              gap: '1.5rem',
              gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))'
            }}>
              {pendingRequests.map(req => (
                <div key={req.id} className="card" style={{ 
                  padding: 0, 
                  display: 'flex', 
                  flexDirection: 'column',
                  overflow: 'hidden',
                  borderTop: '4px solid #f59e0b'
                }}>
                  {/* Card Header */}
                  <div style={{ 
                    padding: '1.25rem', 
                    borderBottom: '1px solid var(--border-color)',
                    backgroundColor: 'var(--bg-secondary)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start'
                  }}>
                    <div>
                      <div style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.2rem' }}>
                        REQ #{String(req.id).padStart(4, '0')}
                      </div>
                      <div style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                        {req.requested_by_username}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)', marginTop: '0.25rem' }}>
                        {new Date(req.created_at).toLocaleString(undefined, {
                          month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
                        })}
                      </div>
                    </div>
                    <span style={{
                      backgroundColor: 'rgba(245, 158, 11, 0.15)',
                      color: '#d97706',
                      border: '1px solid rgba(245, 158, 11, 0.3)',
                      padding: '0.25rem 0.6rem',
                      borderRadius: '9999px',
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      letterSpacing: '0.5px'
                    }}>
                      PENDING
                    </span>
                  </div>
                  
                  {/* Card Body (Items) */}
                  <div style={{ padding: '1.25rem', flexGrow: 1 }}>
                    <div style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '0.75rem' }}>
                      Requested Items
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', marginBottom: '1rem' }}>
                      {req.items?.map(item => (
                        <div key={item.id} style={{ 
                          display: 'flex', 
                          justifyContent: 'space-between', 
                          alignItems: 'center',
                          padding: '0.5rem 0.75rem',
                          backgroundColor: 'var(--bg-secondary)',
                          borderRadius: '0.5rem',
                          border: '1px solid var(--border-color)'
                        }}>
                          <span style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                            {item.ingredient_name}
                          </span>
                          <span style={{ fontSize: '0.875rem', fontWeight: 700, color: 'var(--primary)' }}>
                            {item.quantity} {item.unit}
                          </span>
                        </div>
                      ))}
                    </div>
                    
                    {req.notes && (
                      <div style={{
                        padding: '0.75rem',
                        backgroundColor: 'rgba(245, 158, 11, 0.08)',
                        borderLeft: '3px solid #f59e0b',
                        borderRadius: '0.35rem',
                        fontSize: '0.875rem',
                        color: 'var(--text-secondary)',
                        fontStyle: 'italic'
                      }}>
                        <span style={{ fontWeight: 600, fontStyle: 'normal' }}>Notes:</span> {req.notes}
                      </div>
                    )}
                  </div>

                  {/* Card Footer (Action) */}
                  <div style={{ padding: '1.25rem', borderTop: '1px solid var(--border-color)', backgroundColor: 'var(--bg-primary)' }}>
                    <button 
                      onClick={() => handleFulfill(req.id)}
                      className="btn"
                      style={{
                        width: '100%',
                        backgroundColor: '#10b981',
                        color: '#fff',
                        border: 'none',
                        padding: '0.75rem',
                        borderRadius: '0.5rem',
                        fontWeight: 600,
                        fontSize: '0.9375rem',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.5rem',
                        boxShadow: '0 4px 12px rgba(16, 185, 129, 0.25)',
                        transition: 'transform 0.1s, box-shadow 0.2s',
                        cursor: 'pointer'
                      }}
                      onMouseEnter={e => {
                        e.currentTarget.style.transform = 'translateY(-1px)';
                        e.currentTarget.style.boxShadow = '0 6px 16px rgba(16, 185, 129, 0.35)';
                      }}
                      onMouseLeave={e => {
                        e.currentTarget.style.transform = 'translateY(0)';
                        e.currentTarget.style.boxShadow = '0 4px 12px rgba(16, 185, 129, 0.25)';
                      }}
                    >
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                      Fulfill & Deduct Stock
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* History Section */}
        <div>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '1.25rem' }}>
            Request History
          </h2>
          
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <div className="table-responsive">
              <table className="table" style={{ margin: 0 }}>
                <thead>
                  <tr>
                    <th style={{ width: '90px' }}>Request ID</th>
                    <th style={{ width: '150px' }}>Date</th>
                    <th style={{ width: '140px' }}>Requested By</th>
                    <th>Items</th>
                    <th style={{ width: '130px', textAlign: 'center' }}>Status</th>
                    <th style={{ width: '140px' }}>Fulfilled By</th>
                  </tr>
                </thead>
                <tbody>
                  {historyRequests.map((req) => (
                    <tr key={req.id}>
                      <td style={{ fontWeight: 600, color: 'var(--text-secondary)' }}>
                        #{String(req.id).padStart(4, '0')}
                      </td>
                      <td style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>
                        {new Date(req.created_at).toLocaleString(undefined, {
                          year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
                        })}
                      </td>
                      <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                        {req.requested_by_username}
                      </td>
                      <td>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                          {req.items?.map(i => (
                            <span key={i.id} style={{
                              backgroundColor: 'var(--bg-secondary)',
                              border: '1px solid var(--border-color)',
                              padding: '0.2rem 0.5rem',
                              borderRadius: '0.35rem',
                              fontSize: '0.8125rem',
                              fontWeight: 500,
                              color: 'var(--text-primary)'
                            }}>
                              {i.ingredient_name} <span style={{ color: 'var(--primary)', fontWeight: 700, marginLeft: '0.2rem' }}>{i.quantity}</span> {i.unit}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <span style={{
                          backgroundColor: req.status === 'COMPLETED' ? 'rgba(16, 185, 129, 0.12)' : 'rgba(239, 68, 68, 0.12)',
                          color: req.status === 'COMPLETED' ? '#10b981' : '#ef4444',
                          border: `1px solid ${req.status === 'COMPLETED' ? 'rgba(16, 185, 129, 0.3)' : 'rgba(239, 68, 68, 0.3)'}`,
                          padding: '0.25rem 0.6rem',
                          borderRadius: '9999px',
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          letterSpacing: '0.5px'
                        }}>
                          {req.status}
                        </span>
                      </td>
                      <td style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>
                        {req.fulfilled_by_username || '-'}
                      </td>
                    </tr>
                  ))}
                  {historyRequests.length === 0 && (
                    <tr>
                      <td colSpan={6} style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ margin: '0 auto 0.5rem', opacity: 0.5 }}>
                          <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
                        </svg>
                        No request history found
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
        
      </div>
    </Layout>
  );
};
