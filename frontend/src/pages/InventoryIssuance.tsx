import { useState, useEffect } from 'react';
import { inventoryAPI } from '../services/api';
import type { MaterialRequest } from '../types';
import { Layout } from '../components/Layout';

export const InventoryIssuance = () => {
  const [requests, setRequests] = useState<MaterialRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedRequest, setSelectedRequest] = useState<MaterialRequest | null>(null);
  const [historyPage, setHistoryPage] = useState(1);
  const [historyItemsPerPage, setHistoryItemsPerPage] = useState(10);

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

  const handleAccept = async (id: number) => {
    try {
      await inventoryAPI.acceptRequest(id);
      fetchRequests();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to accept request');
    }
  };

  const handleCancel = async (id: number) => {
    if (!window.confirm('Are you sure you want to cancel this request?')) {
      return;
    }
    try {
      await inventoryAPI.cancelRequest(id);
      fetchRequests();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to cancel request');
    }
  };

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

  const pendingRequests = requests
    .filter(r => r.status === 'PENDING' || r.status === 'ACCEPTED')
    .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
    
  const historyRequests = requests
    .filter(r => r.status !== 'PENDING' && r.status !== 'ACCEPTED')
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  const historyTotalPages = Math.ceil(historyRequests.length / historyItemsPerPage) || 1;
  const paginatedHistory = historyRequests.slice(
    (historyPage - 1) * historyItemsPerPage,
    historyPage * historyItemsPerPage
  );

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
              display: 'flex',
              gap: '1.5rem',
              overflowX: 'auto',
              paddingBottom: '1.5rem',
              paddingTop: '0.5rem',
              scrollSnapType: 'x mandatory',
              WebkitOverflowScrolling: 'touch'
            }}>
              {pendingRequests.map(req => (
                <div key={req.id} className="card" style={{ 
                  flex: '0 0 340px',
                  scrollSnapAlign: 'start',
                  padding: 0, 
                  display: 'flex', 
                  flexDirection: 'column',
                  overflow: 'hidden',
                  borderTop: req.status === 'ACCEPTED' ? '4px solid #3b82f6' : '4px solid #f59e0b'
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
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <span style={{
                        backgroundColor: req.status === 'ACCEPTED' ? 'rgba(59, 130, 246, 0.15)' : 'rgba(245, 158, 11, 0.15)',
                        color: req.status === 'ACCEPTED' ? '#3b82f6' : '#d97706',
                        border: req.status === 'ACCEPTED' ? '1px solid rgba(59, 130, 246, 0.3)' : '1px solid rgba(245, 158, 11, 0.3)',
                        padding: '0.25rem 0.6rem',
                        borderRadius: '9999px',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        letterSpacing: '0.5px'
                      }}>
                        {req.status === 'ACCEPTED' ? 'กำลังจัดเตรียม (ACCEPTED)' : 'PENDING'}
                      </span>
                      <button 
                        onClick={() => handleCancel(req.id)}
                        style={{
                          background: 'none',
                          border: 'none',
                          cursor: 'pointer',
                          padding: '0.35rem',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          borderRadius: '50%',
                          transition: 'background-color 0.2s',
                          color: '#ef4444'
                        }}
                        onMouseEnter={e => e.currentTarget.style.backgroundColor = 'rgba(239, 68, 68, 0.1)'}
                        onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'}
                        title="Cancel Request"
                      >
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                          <line x1="18" y1="6" x2="6" y2="18"></line>
                          <line x1="6" y1="6" x2="18" y2="18"></line>
                        </svg>
                      </button>
                    </div>
                  </div>
                  
                  {/* Card Body (Items) */}
                  <div style={{ padding: '1.25rem', flexGrow: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                    {req.order_number && (
                      <div style={{ marginBottom: '1.25rem', textAlign: 'center', padding: '0.75rem', backgroundColor: 'var(--bg-secondary)', borderRadius: '0.5rem', border: '1px solid var(--border-color)' }}>
                        <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '0.2rem' }}>
                          Linked Order
                        </div>
                        <div style={{ fontSize: '1.125rem', fontWeight: 700, color: 'var(--primary)' }}>
                          #{req.order_number}
                        </div>
                      </div>
                    )}
                    
                    <button
                      onClick={() => setSelectedRequest(req)}
                      className="btn"
                      style={{
                        padding: '0.75rem',
                        backgroundColor: 'transparent',
                        border: '1px solid var(--border-color)',
                        borderRadius: '0.5rem',
                        color: 'var(--text-primary)',
                        fontWeight: 600,
                        fontSize: '0.875rem',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.5rem',
                        width: '100%',
                        transition: 'all 0.2s'
                      }}
                      onMouseEnter={e => e.currentTarget.style.backgroundColor = 'var(--bg-secondary)'}
                      onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'}
                    >
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                        <line x1="8" y1="6" x2="21" y2="6"></line>
                        <line x1="8" y1="12" x2="21" y2="12"></line>
                        <line x1="8" y1="18" x2="21" y2="18"></line>
                        <line x1="3" y1="6" x2="3.01" y2="6"></line>
                        <line x1="3" y1="12" x2="3.01" y2="12"></line>
                        <line x1="3" y1="18" x2="3.01" y2="18"></line>
                      </svg>
                      ดูรายการเบิก ({req.items?.length || 0})
                    </button>
                  </div>

                  {/* Card Footer (Action) */}
                  <div style={{ padding: '1.25rem', borderTop: '1px solid var(--border-color)', backgroundColor: 'var(--bg-primary)' }}>
                    {req.status === 'PENDING' ? (
                      <button 
                        onClick={() => handleAccept(req.id)}
                        className="btn"
                        style={{
                          width: '100%',
                          backgroundColor: 'var(--primary)',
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
                          transition: 'all 0.2s ease',
                          boxShadow: '0 2px 8px rgba(99, 102, 241, 0.25)',
                        }}
                      >
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                          <path d="M5 13l4 4L19 7" />
                        </svg>
                        รับเรื่อง (Accept)
                      </button>
                    ) : (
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
                          transition: 'all 0.2s ease',
                          boxShadow: '0 2px 8px rgba(16, 185, 129, 0.25)',
                        }}
                      >
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                          <path d="M5 12l5 5L20 7" />
                        </svg>
                        จัดของเสร็จเเล้ว (Complete)
                      </button>
                    )}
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
                  {paginatedHistory.map((req) => (
                    <tr key={req.id} onClick={() => setSelectedRequest(req)} style={{ cursor: 'pointer' }}>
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
                      <td style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', fontWeight: 500 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                            <line x1="8" y1="6" x2="21" y2="6"></line>
                            <line x1="8" y1="12" x2="21" y2="12"></line>
                            <line x1="8" y1="18" x2="21" y2="18"></line>
                            <line x1="3" y1="6" x2="3.01" y2="6"></line>
                            <line x1="3" y1="12" x2="3.01" y2="12"></line>
                            <line x1="3" y1="18" x2="3.01" y2="18"></line>
                          </svg>
                          {req.items?.length || 0} รายการ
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

            {/* Pagination Controls */}
            {historyRequests.length > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1rem 1.5rem', borderTop: '1px solid var(--border-color)', backgroundColor: 'var(--bg-primary)', borderBottomLeftRadius: '0.75rem', borderBottomRightRadius: '0.75rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <span style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>Show</span>
                  <select 
                    value={historyItemsPerPage}
                    onChange={(e) => {
                      setHistoryItemsPerPage(Number(e.target.value));
                      setHistoryPage(1);
                    }}
                    style={{ 
                      padding: '0.35rem 1.75rem 0.35rem 0.75rem', 
                      borderRadius: '0.35rem', 
                      border: '1px solid var(--border-color)',
                      backgroundColor: 'var(--bg-secondary)',
                      color: 'var(--text-primary)',
                      fontSize: '0.875rem',
                      appearance: 'none',
                      backgroundSize: '12px',
                      backgroundPosition: 'calc(100% - 10px) center',
                      backgroundRepeat: 'no-repeat',
                      backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%236b7280' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E")`
                    }}
                  >
                    <option value={10}>10</option>
                    <option value={20}>20</option>
                    <option value={50}>50</option>
                  </select>
                  <span style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>entries</span>
                </div>
                
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                  <span style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                    Page <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{historyPage}</span> of {historyTotalPages}
                  </span>
                  <div style={{ display: 'flex', gap: '0.25rem' }}>
                    <button
                      onClick={() => setHistoryPage(p => Math.max(1, p - 1))}
                      disabled={historyPage === 1}
                      style={{
                        padding: '0.35rem 0.75rem',
                        backgroundColor: historyPage === 1 ? 'var(--bg-secondary)' : 'var(--bg-tertiary)',
                        border: '1px solid var(--border-color)',
                        borderRadius: '0.35rem',
                        color: historyPage === 1 ? 'var(--text-tertiary)' : 'var(--text-primary)',
                        cursor: historyPage === 1 ? 'not-allowed' : 'pointer',
                        fontSize: '0.875rem',
                        fontWeight: 500,
                        transition: 'all 0.2s'
                      }}
                      onMouseEnter={e => { if (historyPage !== 1) e.currentTarget.style.backgroundColor = 'var(--bg-hover)' }}
                      onMouseLeave={e => { if (historyPage !== 1) e.currentTarget.style.backgroundColor = 'var(--bg-tertiary)' }}
                    >
                      Prev
                    </button>
                    <button
                      onClick={() => setHistoryPage(p => Math.min(historyTotalPages, p + 1))}
                      disabled={historyPage === historyTotalPages}
                      style={{
                        padding: '0.35rem 0.75rem',
                        backgroundColor: historyPage === historyTotalPages ? 'var(--bg-secondary)' : 'var(--bg-tertiary)',
                        border: '1px solid var(--border-color)',
                        borderRadius: '0.35rem',
                        color: historyPage === historyTotalPages ? 'var(--text-tertiary)' : 'var(--text-primary)',
                        cursor: historyPage === historyTotalPages ? 'not-allowed' : 'pointer',
                        fontSize: '0.875rem',
                        fontWeight: 500,
                        transition: 'all 0.2s'
                      }}
                      onMouseEnter={e => { if (historyPage !== historyTotalPages) e.currentTarget.style.backgroundColor = 'var(--bg-hover)' }}
                      onMouseLeave={e => { if (historyPage !== historyTotalPages) e.currentTarget.style.backgroundColor = 'var(--bg-tertiary)' }}
                    >
                      Next
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
        
      </div>

      {/* Items Modal */}
      {selectedRequest && (
        <div className="modal-backdrop" onClick={() => setSelectedRequest(null)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: '500px' }}>
            <div className="modal-header">
              <h2 className="modal-title">รายการเบิก (Request #{String(selectedRequest.id).padStart(4, '0')})</h2>
              <button 
                onClick={() => setSelectedRequest(null)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '1.5rem', lineHeight: 1, padding: '0.2rem', color: 'var(--text-secondary)' }}
              >
                &times;
              </button>
            </div>
            
            <div className="modal-body">
              {selectedRequest.order_number && (
                <div style={{ marginBottom: '1.25rem', padding: '0.75rem 1rem', backgroundColor: 'var(--bg-secondary)', borderRadius: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--primary)" strokeWidth="2.5">
                    <circle cx="9" cy="21" r="1"></circle>
                    <circle cx="20" cy="21" r="1"></circle>
                    <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path>
                  </svg>
                  <div>
                    <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase' }}>Linked Order</div>
                    <div style={{ fontSize: '0.9375rem', fontWeight: 700, color: 'var(--text-primary)' }}>#{selectedRequest.order_number}</div>
                  </div>
                </div>
              )}

              <div style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '0.75rem' }}>
                Requested Items
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {selectedRequest.items?.map(item => (
                  <div key={item.id} style={{ 
                    display: 'flex', 
                    justifyContent: 'space-between', 
                    alignItems: 'center',
                    padding: '0.75rem 1rem',
                    backgroundColor: 'var(--bg-primary)',
                    borderRadius: '0.5rem',
                    border: '1px solid var(--border-color)'
                  }}>
                    <span style={{ fontSize: '0.9375rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                      {item.ingredient_name}
                    </span>
                    <span style={{ fontSize: '0.9375rem', fontWeight: 700, color: 'var(--primary)' }}>
                      {item.quantity} {item.unit}
                    </span>
                  </div>
                ))}
              </div>

              {selectedRequest.notes && (
                <div style={{
                  marginTop: '1.25rem',
                  padding: '1rem',
                  backgroundColor: 'rgba(245, 158, 11, 0.08)',
                  borderLeft: '3px solid #f59e0b',
                  borderRadius: '0.35rem',
                  fontSize: '0.875rem',
                  color: 'var(--text-secondary)'
                }}>
                  <div style={{ fontWeight: 600, marginBottom: '0.25rem' }}>Notes:</div>
                  <div style={{ fontStyle: 'italic', lineHeight: 1.5 }}>{selectedRequest.notes}</div>
                </div>
              )}
            </div>
            
            <div className="modal-footer" style={{ borderTop: 'none', paddingTop: 0 }}>
              <button 
                type="button" 
                className="btn btn-secondary" 
                onClick={() => setSelectedRequest(null)}
                style={{ width: '100%' }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
};
