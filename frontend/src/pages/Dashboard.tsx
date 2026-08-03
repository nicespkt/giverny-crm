import { useState, useEffect } from 'react';
import { Layout } from '../components/Layout';
import { ordersAPI, productionAPI } from '../services/api';
import type { Order, ProductionQueueItem } from '../types';

export const Dashboard = () => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [queue, setQueue] = useState<ProductionQueueItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [dateFilter, setDateFilter] = useState<'today' | 'yesterday' | '3days' | 'all'>('today');

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 5000);
    return () => clearInterval(interval);
  }, []);

  const loadData = async () => {
    try {
      const [ordersRes, queueRes] = await Promise.all([
        ordersAPI.getAll(),
        productionAPI.getQueue()
      ]);
      setOrders(ordersRes.data);
      setQueue(queueRes.data);
    } catch (err) {
      console.error('Load data error:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const filterOrdersByDate = (orderList: Order[]) => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    return orderList.filter(o => {
      const orderDate = new Date(o.created_at);
      const orderDay = new Date(orderDate.getFullYear(), orderDate.getMonth(), orderDate.getDate());

      if (dateFilter === 'today') {
        return orderDay.getTime() === today.getTime();
      } else if (dateFilter === 'yesterday') {
        const yesterday = new Date(today);
        yesterday.setDate(yesterday.getDate() - 1);
        return orderDay.getTime() === yesterday.getTime();
      } else if (dateFilter === '3days') {
        const threeDaysAgo = new Date(today);
        threeDaysAgo.setDate(threeDaysAgo.getDate() - 3);
        return orderDay.getTime() >= threeDaysAgo.getTime();
      }
      return true; // all
    });
  };

  const filteredOrders = filterOrdersByDate(orders);

  const todayOrders = orders.filter(o => {
    const orderDate = new Date(o.created_at);
    const today = new Date();
    return orderDate.toDateString() === today.toDateString();
  });

  const pendingOrders = queue.filter(q => q.status === 'PENDING');
  const inProgressOrders = queue.filter(q => q.status === 'IN_PROGRESS');
  const completedToday = todayOrders.filter(o => o.status === 'COMPLETED');

  const todayRevenue = completedToday.reduce((sum, o) => sum + Number(o.total_amount || 0), 0);

  const getTimeDuration = (order: Order) => {
    const start = new Date(order.created_at);
    const end = order.status === 'COMPLETED' && order.updated_at
      ? new Date(order.updated_at)
      : new Date();

    const diffMs = end.getTime() - start.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);
    const remainingMins = diffMins % 60;

    if (order.status === 'COMPLETED') {
      if (diffHours > 0) {
        return `${diffHours}h ${remainingMins}m`;
      }
      return `${diffMins}m`;
    } else {
      if (diffHours > 0) {
        return `${diffHours}h ${remainingMins}m ago`;
      }
      return `${diffMins}m ago`;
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
        <h1 className="page-title">Dashboard</h1>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '1rem', marginBottom: '2rem' }}>
        <div className="card" style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '2.5rem', fontWeight: '700', color: 'var(--warning)' }}>
            {pendingOrders.length}
          </div>
          <div style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginTop: '0.5rem' }}>
            Pending Orders
          </div>
        </div>

        <div className="card" style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '2.5rem', fontWeight: '700', color: 'var(--primary)' }}>
            {inProgressOrders.length}
          </div>
          <div style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginTop: '0.5rem' }}>
            In Production
          </div>
        </div>

        <div className="card" style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '2.5rem', fontWeight: '700', color: 'var(--success)' }}>
            {completedToday.length}
          </div>
          <div style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginTop: '0.5rem' }}>
            Completed Today
          </div>
        </div>

        <div className="card" style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '2.5rem', fontWeight: '700', color: 'var(--success)' }}>
            ฿{todayRevenue.toFixed(2)}
          </div>
          <div style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginTop: '0.5rem' }}>
            Today's Revenue
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
        <div className="card">
          <h2 className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>Pending Orders</span>
            <span className="badge badge-warning">{pendingOrders.length}</span>
          </h2>
          {pendingOrders.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-secondary)' }}>
              No pending orders
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {pendingOrders.slice(0, 5).map(item => (
                <div
                  key={item.id}
                  style={{
                    padding: '1rem',
                    backgroundColor: 'var(--bg-tertiary)',
                    borderRadius: '0.5rem',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center'
                  }}
                >
                  <div>
                    <div style={{ fontWeight: '600', marginBottom: '0.25rem' }}>
                      {item.order_number}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                      {new Date(item.created_at).toLocaleTimeString()}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontWeight: '600' }}>
                      ฿{Number(item.total_amount || 0).toFixed(2)}
                    </div>
                    {item.order_items && (
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                        {item.order_items.length} items
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <h2 className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>In Production</span>
            <span className="badge badge-primary">{inProgressOrders.length}</span>
          </h2>
          {inProgressOrders.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-secondary)' }}>
              No orders in production
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {inProgressOrders.slice(0, 5).map(item => (
                <div
                  key={item.id}
                  style={{
                    padding: '1rem',
                    backgroundColor: 'var(--bg-tertiary)',
                    borderRadius: '0.5rem',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center'
                  }}
                >
                  <div>
                    <div style={{ fontWeight: '600', marginBottom: '0.25rem' }}>
                      {item.order_number}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                      By {item.assigned_to_username || 'Unassigned'}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontWeight: '600' }}>
                      ฿{Number(item.total_amount || 0).toFixed(2)}
                    </div>
                    {item.order_items && (
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                        {item.order_items.length} items
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="card" style={{ marginTop: '1.5rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1.5rem', borderBottom: '1px solid var(--border-color)' }}>
          <h2 style={{ fontSize: '1.25rem', fontWeight: '600', margin: 0 }}>All Orders</h2>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button
              onClick={() => setDateFilter('today')}
              className={`btn btn-sm ${dateFilter === 'today' ? 'btn-primary' : 'btn-secondary'}`}
            >
              Today
            </button>
            <button
              onClick={() => setDateFilter('3days')}
              className={`btn btn-sm ${dateFilter === '3days' ? 'btn-primary' : 'btn-secondary'}`}
            >
              Last 3 Days
            </button>
            <button
              onClick={() => setDateFilter('all')}
              className={`btn btn-sm ${dateFilter === 'all' ? 'btn-primary' : 'btn-secondary'}`}
            >
              All
            </button>
          </div>
        </div>
        {filteredOrders.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-secondary)' }}>
            No orders yet
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ borderBottom: '2px solid var(--border-color)' }}>
                  <th style={{ padding: '1rem', textAlign: 'left', fontWeight: '600' }}>Order Number</th>
                  <th style={{ padding: '1rem', textAlign: 'left', fontWeight: '600' }}>Status</th>
                  <th style={{ padding: '1rem', textAlign: 'left', fontWeight: '600' }}>Duration</th>
                  <th style={{ padding: '1rem', textAlign: 'left', fontWeight: '600' }}>Time</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrders.map((order) => (
                  <tr
                    key={order.id}
                    style={{
                      borderBottom: '1px solid var(--border-color)',
                      transition: 'background-color 0.2s'
                    }}
                  >
                    <td style={{ padding: '1rem', fontWeight: '500' }}>
                      {order.order_number}
                    </td>
                    <td style={{ padding: '1rem' }}>
                      <span className={`badge ${
                        order.status === 'COMPLETED' ? 'badge-success' :
                        order.status === 'IN_PRODUCTION' ? 'badge-primary' :
                        'badge-secondary'
                      }`}>
                        {order.status}
                      </span>
                    </td>
                    <td style={{ padding: '1rem', fontWeight: '500', color: order.status === 'COMPLETED' ? 'var(--success)' : 'var(--warning)' }}>
                      {getTimeDuration(order)}
                    </td>
                    <td style={{ padding: '1rem', fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                      {new Date(order.created_at).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Layout>
  );
};

