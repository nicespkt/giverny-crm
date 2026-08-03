import { useState, useEffect } from 'react';
import type { ProductionQueueItem } from '../types';
import { productionAPI } from '../services/api';
import { Layout } from '../components/Layout';

export const Production = () => {
  const [queue, setQueue] = useState<ProductionQueueItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [expandedItem, setExpandedItem] = useState<number | null>(null);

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
                  <div style={{ marginTop: '0.5rem', fontWeight: '600' }}>
                    ฿{Number(item.total_amount || 0).toFixed(2)}
                  </div>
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
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                        <div>
                          <span style={{ fontWeight: '600', fontSize: '1.0625rem' }}>
                            {orderItem.menu_name}
                          </span>
                          <span style={{ marginLeft: '0.5rem', color: 'var(--text-secondary)' }}>
                            x{orderItem.quantity}
                          </span>
                        </div>
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={() => setExpandedItem(expandedItem === idx ? null : idx)}
                        >
                          {expandedItem === idx ? 'Hide Details' : 'Show Details'}
                        </button>
                      </div>

                      {expandedItem === idx && (
                        <div style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid var(--border-color)' }}>
                          {orderItem.category && (
                            <div style={{ marginBottom: '0.5rem', fontSize: '0.875rem' }}>
                              <span style={{ color: 'var(--text-secondary)' }}>Category: </span>
                              <span className="badge badge-secondary">{orderItem.category}</span>
                            </div>
                          )}

                          {orderItem.description && (
                            <div style={{ marginBottom: '1rem', fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                              {orderItem.description}
                            </div>
                          )}

                          {orderItem.ingredients && orderItem.ingredients.length > 0 && (
                            <div style={{ marginBottom: '1rem' }}>
                              <div style={{ fontWeight: '600', fontSize: '0.875rem', marginBottom: '0.5rem' }}>
                                Ingredients:
                              </div>
                              <div style={{ display: 'grid', gap: '0.5rem' }}>
                                {orderItem.ingredients.map((ing, ingIdx) => (
                                  <div
                                    key={ingIdx}
                                    style={{
                                      display: 'flex',
                                      justifyContent: 'space-between',
                                      padding: '0.5rem',
                                      backgroundColor: 'var(--bg-primary)',
                                      borderRadius: '0.375rem',
                                      fontSize: '0.8125rem'
                                    }}
                                  >
                                    <span>{ing.ingredient_name}</span>
                                    <span style={{ color: 'var(--text-secondary)' }}>
                                      {(ing.quantity * orderItem.quantity).toFixed(1)} {ing.unit}
                                      {ing.notes && ` (${ing.notes})`}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {orderItem.recipe_instructions && (
                            <div>
                              <div style={{ fontWeight: '600', fontSize: '0.875rem', marginBottom: '0.5rem' }}>
                                Recipe:
                              </div>
                              <div
                                style={{
                                  padding: '0.75rem',
                                  backgroundColor: 'var(--bg-primary)',
                                  borderRadius: '0.375rem',
                                  fontSize: '0.8125rem',
                                  whiteSpace: 'pre-line',
                                  color: 'var(--text-secondary)'
                                }}
                              >
                                {orderItem.recipe_instructions}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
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
    </Layout>
  );
};
