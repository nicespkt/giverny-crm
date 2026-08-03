import { useState, useEffect, type FormEvent } from 'react';
import type { Order, MenuItem } from '../types';
import { ordersAPI, menusAPI } from '../services/api';
import { Layout } from '../components/Layout';

export const Orders = () => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [menus, setMenus] = useState<MenuItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showCreateForm, setShowCreateForm] = useState(false);

  const [formData, setFormData] = useState({
    customer_name: '',
    notes: '',
    items: [] as Array<{ menu_id: number; quantity: number }>,
  });

  const [selectedMenu, setSelectedMenu] = useState('');
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [ordersRes, menusRes] = await Promise.all([
        ordersAPI.getAll(),
        menusAPI.getAll()
      ]);
      setOrders(ordersRes.data);
      setMenus(menusRes.data);
    } catch (err) {
      console.error('Load data error:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleAddItem = () => {
    if (!selectedMenu) return;

    const menuId = parseInt(selectedMenu);
    const existingIndex = formData.items.findIndex(item => item.menu_id === menuId);

    if (existingIndex >= 0) {
      const newItems = [...formData.items];
      newItems[existingIndex].quantity += quantity;
      setFormData({ ...formData, items: newItems });
    } else {
      setFormData({
        ...formData,
        items: [...formData.items, { menu_id: menuId, quantity }]
      });
    }

    setSelectedMenu('');
    setQuantity(1);
  };

  const handleRemoveItem = (index: number) => {
    const newItems = formData.items.filter((_, i) => i !== index);
    setFormData({ ...formData, items: newItems });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (formData.items.length === 0) {
      alert('Please add at least one item');
      return;
    }

    try {
      await ordersAPI.create(formData);
      setFormData({ customer_name: '', notes: '', items: [] });
      setShowCreateForm(false);
      await loadData();
      alert('Order created successfully');
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to create order');
    }
  };

  const getMenuName = (menuId: number) => {
    return menus.find(m => m.id === menuId)?.name || 'Unknown';
  };

  const getMenuPrice = (menuId: number) => {
    return menus.find(m => m.id === menuId)?.price || 0;
  };

  const calculateTotal = () => {
    return formData.items.reduce((sum, item) => {
      const price = getMenuPrice(item.menu_id);
      return sum + (price * item.quantity);
    }, 0);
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
        <h1 className="page-title">Orders</h1>
        <button
          onClick={() => setShowCreateForm(!showCreateForm)}
          className="btn btn-primary"
        >
          {showCreateForm ? 'Cancel' : 'Create Order'}
        </button>
      </div>

      {showCreateForm && (
        <div className="card" style={{ marginBottom: '1.5rem' }}>
          <h2 className="card-header">Create New Order</h2>
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label">Notes</label>
              <input
                type="text"
                className="form-input"
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                placeholder="Order notes (optional)"
              />
            </div>

            <div className="form-group" style={{ marginTop: '1rem' }}>
              <label className="form-label">Add Menu Items</label>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <select
                  className="form-select"
                  value={selectedMenu}
                  onChange={(e) => setSelectedMenu(e.target.value)}
                  style={{ flex: 2 }}
                >
                  <option value="">Select menu</option>
                  {menus.map(menu => (
                    <option key={menu.id} value={menu.id}>
                      {menu.name} - ฿{Number(menu.price).toFixed(2)}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min="1"
                  className="form-input"
                  value={quantity}
                  onChange={(e) => setQuantity(parseInt(e.target.value) || 1)}
                  style={{ width: '100px' }}
                />
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={handleAddItem}
                  disabled={!selectedMenu}
                >
                  Add
                </button>
              </div>
            </div>

            {formData.items.length > 0 && (
              <div style={{ marginTop: '1rem' }}>
                <h3 style={{ fontSize: '0.9375rem', fontWeight: '600', marginBottom: '0.75rem' }}>
                  Order Items
                </h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  {formData.items.map((item, index) => (
                    <div
                      key={index}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '0.75rem',
                        backgroundColor: 'var(--bg-tertiary)',
                        borderRadius: '0.5rem'
                      }}
                    >
                      <div>
                        <span style={{ fontWeight: '500' }}>{getMenuName(item.menu_id)}</span>
                        <span style={{ color: 'var(--text-secondary)', marginLeft: '0.5rem' }}>
                          x{item.quantity}
                        </span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                        <span style={{ fontWeight: '600' }}>
                          ฿{(getMenuPrice(item.menu_id) * item.quantity).toFixed(2)}
                        </span>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => handleRemoveItem(index)}
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
                <div style={{
                  marginTop: '1rem',
                  padding: '0.75rem',
                  backgroundColor: 'var(--primary-light)',
                  borderRadius: '0.5rem',
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontWeight: '600'
                }}>
                  <span>Total</span>
                  <span>฿{calculateTotal().toFixed(2)}</span>
                </div>
              </div>
            )}

            <div style={{ marginTop: '1.5rem' }}>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={formData.items.length === 0}
              >
                Create Order
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="card">
        <h2 className="card-header">All Orders</h2>
        {orders.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-secondary)' }}>
            No orders yet
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {orders.map(order => (
              <div
                key={order.id}
                className="card"
                style={{ padding: '1.25rem', backgroundColor: 'var(--bg-tertiary)' }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1rem' }}>
                  <div>
                    <div style={{ fontWeight: '600', fontSize: '1.125rem', marginBottom: '0.25rem' }}>
                      {order.order_number}
                    </div>
                    <div style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                      {order.customer_name || 'No customer name'} • Created by {order.created_by_username}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <span className={`badge ${
                      order.status === 'COMPLETED' ? 'badge-success' :
                      order.status === 'IN_PRODUCTION' ? 'badge-primary' :
                      'badge-secondary'
                    }`}>
                      {order.status}
                    </span>
                    <div style={{ marginTop: '0.5rem', fontWeight: '600', fontSize: '1.125rem' }}>
                      ฿{Number(order.total_amount).toFixed(2)}
                    </div>
                  </div>
                </div>

                {order.notes && (
                  <div style={{ marginBottom: '0.75rem', fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                    Notes: {order.notes}
                  </div>
                )}

                {order.items && order.items.length > 0 && (
                  <div>
                    <div style={{ fontSize: '0.875rem', fontWeight: '600', marginBottom: '0.5rem' }}>
                      Items:
                    </div>
                    {order.items.map(item => (
                      <div
                        key={item.id}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          padding: '0.5rem 0',
                          fontSize: '0.875rem'
                        }}
                      >
                        <span>{item.menu_name} x{item.quantity}</span>
                        <span>฿{Number(item.subtotal).toFixed(2)}</span>
                      </div>
                    ))}
                  </div>
                )}

                <div style={{ marginTop: '0.75rem', fontSize: '0.75rem', color: 'var(--text-tertiary)' }}>
                  {new Date(order.created_at).toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
};
