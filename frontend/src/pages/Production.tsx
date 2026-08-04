import { useState, useEffect } from 'react';
import type { ProductionQueueItem } from '../types';
import { productionAPI } from '../services/api';
import { Layout } from '../components/Layout';

export const Production = () => {
  const [queue, setQueue] = useState<ProductionQueueItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [detailsModal, setDetailsModal] = useState<{ isOpen: boolean; item: any | null }>({ isOpen: false, item: null });

  useEffect(() => {
    loadQueue();
    const interval = setInterval(loadQueue, 10000);
    return () => clearInterval(interval);
  }, []);

  const loadQueue = async () => {
    try {
      const response = await productionAPI.getQueue();
      setQueue(response.data);
    } catch (err) {
      console.error('Load queue error:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleAccept = async (id: number) => {
    try {
      await productionAPI.accept(id);
      await loadQueue();
      alert('Order accepted');
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to accept order');
    }
  };

  const handleComplete = async (id: number) => {
    try {
      await productionAPI.complete(id);
      await loadQueue();
      alert('Order completed');
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to complete order');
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
        <h1 className="page-title">Production Queue</h1>
        <span className="badge badge-primary" style={{ fontSize: '1rem' }}>
          {queue.filter(q => q.status !== 'COMPLETED').length} Active
        </span>
      </div>

      {queue.length === 0 ? (
        <div className="card">
          <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-secondary)' }}>
            No orders in queue
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {queue.map(item => (
            <div key={item.id} className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1rem' }}>
                <div>
                  <div style={{ fontWeight: '600', fontSize: '1.25rem', marginBottom: '0.25rem' }}>
                    {item.order_number}
                  </div>
                  <div style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                    {item.order_customer_name || 'No customer name'} • By {item.created_by_username}
                  </div>
                  {item.assigned_to_username && (
                    <div style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
                      Assigned to: {item.assigned_to_username}
                    </div>
                  )}
                </div>
                <div style={{ textAlign: 'right' }}>
                  <span className={`badge ${
                    item.status === 'COMPLETED' ? 'badge-success' :
                    item.status === 'IN_PROGRESS' ? 'badge-primary' :
                    'badge-secondary'
                  }`}>
                    {item.status}
                  </span>
                </div>
              </div>

              {item.order_items && item.order_items.length > 0 && (
                <div style={{ marginBottom: '1rem' }}>
                  <div style={{ fontWeight: '600', marginBottom: '0.5rem' }}>Order Items:</div>
                  {item.order_items.map((orderItem, idx) => (
                    <div
                      key={idx}
                      style={{
                        backgroundColor: 'var(--bg-tertiary)',
                        padding: '1rem',
                        borderRadius: '0.5rem',
                        marginBottom: '0.75rem'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.5rem' }}>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.5rem' }}>
                            <span style={{ fontWeight: '600', fontSize: '1.0625rem' }}>
                              {orderItem.menu_name}
                            </span>
                            <span style={{ color: 'var(--text-secondary)' }}>
                              x{orderItem.quantity}
                            </span>
                          </div>
                          {orderItem.notes && (
                            <div style={{ fontSize: '0.875rem', color: 'var(--danger)', marginTop: '0.25rem', fontWeight: '500' }}>
                              *หมายเหตุ: {orderItem.notes}
                            </div>
                          )}
                        </div>
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={() => setDetailsModal({ isOpen: true, item: orderItem })}
                        >
                          Show Details
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {item.notes && (
                <div style={{ marginBottom: '1rem', padding: '0.75rem', backgroundColor: 'var(--bg-tertiary)', borderRadius: '0.5rem', fontSize: '0.875rem' }}>
                  <strong>Notes:</strong> {item.notes}
                </div>
              )}

              <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1rem' }}>
                {item.status === 'PENDING' && (
                  <button
                    className="btn btn-primary"
                    onClick={() => handleAccept(item.id)}
                  >
                    Accept Order
                  </button>
                )}
                {item.status === 'IN_PROGRESS' && (
                  <button
                    className="btn btn-success"
                    onClick={() => handleComplete(item.id)}
                  >
                    Mark as Completed
                  </button>
                )}
                {item.status === 'COMPLETED' && (
                  <div style={{ color: 'var(--success)', fontWeight: '600', display: 'flex', alignItems: 'center' }}>
                    Completed {item.completed_at && `at ${new Date(item.completed_at).toLocaleString()}`}
                  </div>
                )}
              </div>

              <div style={{ marginTop: '0.75rem', fontSize: '0.75rem', color: 'var(--text-tertiary)' }}>
                Created: {new Date(item.created_at).toLocaleString()}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Details Modal */}
      {detailsModal.isOpen && detailsModal.item && (
        <div className="modal-backdrop" onClick={() => setDetailsModal({ isOpen: false, item: null })} style={{ zIndex: 1100 }}>
          <div className="modal" style={{ maxWidth: '800px', width: '95%', margin: 'auto', maxHeight: '90vh', display: 'flex', flexDirection: 'column' }} onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title" style={{ fontSize: '1.5rem' }}>{detailsModal.item.menu_name}</h2>
              <button onClick={() => setDetailsModal({ isOpen: false, item: null })} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)' }}>
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
              </button>
            </div>
            <div className="modal-body" style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '1.25rem', padding: '1.5rem' }}>
              
              {detailsModal.item.notes && (
                <div style={{ fontSize: '1.125rem', color: 'var(--danger)', fontWeight: '600', padding: '1rem', backgroundColor: 'rgba(239, 68, 68, 0.1)', borderRadius: '0.5rem', border: '1px solid var(--danger)' }}>
                  หมายเหตุ: {detailsModal.item.notes}
                </div>
              )}
              
              {detailsModal.item.category && (
                <div style={{ fontSize: '1rem' }}>
                  <span style={{ color: 'var(--text-secondary)' }}>Category: </span>
                  <span className="badge badge-secondary" style={{ fontSize: '0.875rem' }}>{detailsModal.item.category}</span>
                </div>
              )}

              {detailsModal.item.description && (
                <div style={{ fontSize: '1rem', color: 'var(--text-secondary)' }}>
                  {detailsModal.item.description}
                </div>
              )}

              {detailsModal.item.ingredients && detailsModal.item.ingredients.length > 0 && (
                <div>
                  <div style={{ fontWeight: '600', fontSize: '1.125rem', marginBottom: '0.75rem' }}>
                    Ingredients:
                  </div>
                  <div style={{ display: 'grid', gap: '0.5rem' }}>
                    {detailsModal.item.ingredients.map((ing: any, ingIdx: number) => (
                      <div
                        key={ingIdx}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          padding: '1rem',
                          backgroundColor: 'var(--bg-tertiary)',
                          borderRadius: '0.375rem',
                          fontSize: '1rem'
                        }}
                      >
                        <span>{ing.ingredient_name}</span>
                        <span style={{ color: 'var(--text-secondary)' }}>
                          {(ing.quantity * detailsModal.item.quantity).toFixed(1)} {ing.unit}
                          {ing.notes && ` (${ing.notes})`}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {detailsModal.item.recipe_instructions && (
                <div>
                  <div style={{ fontWeight: '600', fontSize: '1.125rem', marginBottom: '0.75rem' }}>
                    Recipe / Instructions:
                  </div>
                  <div
                    style={{
                      padding: '1.25rem',
                      backgroundColor: 'var(--bg-tertiary)',
                      borderRadius: '0.375rem',
                      fontSize: '1rem',
                      whiteSpace: 'pre-line',
                      lineHeight: '1.6'
                    }}
                  >
                    {detailsModal.item.recipe_instructions}
                  </div>
                </div>
              )}

            </div>
          </div>
        </div>
      )}

    </Layout>
  );
};
