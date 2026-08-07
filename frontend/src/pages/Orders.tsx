import { useState, useEffect } from 'react';
import type { Order, MenuItem } from '../types';
import { ordersAPI, menusAPI } from '../services/api';
import { Layout } from '../components/Layout';

export const Orders = () => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [menus, setMenus] = useState<MenuItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  
  // Filter State
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  
  // POS Mode State
  const [isPOSMode, setIsPOSMode] = useState(false);
  const [activeCategory, setActiveCategory] = useState<string>('ทั้งหมด');
  const [cartItems, setCartItems] = useState<Array<{ menu_id: number; quantity: number; notes: string; menu_name: string }>>([]);
  const [showCart, setShowCart] = useState(false);
  
  // Add Item Modal State
  const [itemModal, setItemModal] = useState<{ isOpen: boolean; menu: MenuItem | null; quantity: number; notes: string }>({
    isOpen: false,
    menu: null,
    quantity: 1,
    notes: ''
  });

  // Order Details Modal State
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [editingOrderId, setEditingOrderId] = useState<number | null>(null);

  // Form Data (Customer Info)
  const [customerName, setCustomerName] = useState('');
  const [orderNotes, setOrderNotes] = useState('');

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

  const categories = ['ทั้งหมด', ...Array.from(new Set(menus.map(m => m.category)))];
  const filteredMenus = activeCategory === 'ทั้งหมด' ? menus : menus.filter(m => m.category === activeCategory);

  const openItemModal = (menu: MenuItem) => {
    setItemModal({
      isOpen: true,
      menu,
      quantity: 1,
      notes: ''
    });
  };

  const handleAddToCart = () => {
    if (!itemModal.menu) return;
    
    // Check if exactly same item and notes exists
    const existingIndex = cartItems.findIndex(item => item.menu_id === itemModal.menu!.id && item.notes === itemModal.notes);
    
    if (existingIndex >= 0) {
      const newItems = [...cartItems];
      newItems[existingIndex].quantity += itemModal.quantity;
      setCartItems(newItems);
    } else {
      setCartItems([
        ...cartItems, 
        { 
          menu_id: itemModal.menu.id, 
          quantity: itemModal.quantity, 
          notes: itemModal.notes,
          menu_name: itemModal.menu.name
        }
      ]);
    }
    
    setItemModal({ isOpen: false, menu: null, quantity: 1, notes: '' });
  };

  const handleRemoveFromCart = (index: number) => {
    const newItems = cartItems.filter((_, i) => i !== index);
    setCartItems(newItems);
  };

  const handleCancelOrder = async (orderId: number) => {
    if (!window.confirm('Are you sure you want to cancel this order?')) return;
    try {
      await ordersAPI.cancel(orderId);
      setSelectedOrder(null);
      await loadData();
      alert('Order cancelled successfully');
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to cancel order');
    }
  };

  const handleEditOrder = (order: Order) => {
    // Populate POS state
    setCustomerName(order.customer_name || '');
    setOrderNotes(order.notes || '');
    setCartItems(order.items?.map(item => ({
      menu_id: item.menu_id,
      quantity: item.quantity,
      notes: item.notes || '',
      menu_name: item.menu_name || ''
    })) || []);
    
    setEditingOrderId(order.id);
    setSelectedOrder(null);
    setIsPOSMode(true);
  };

  const handleSubmitOrder = async () => {
    if (cartItems.length === 0) {
      alert('Please add at least one item');
      return;
    }

    try {
      if (editingOrderId) {
        await ordersAPI.update(editingOrderId, {
          customer_name: customerName,
          notes: orderNotes,
          items: cartItems.map(item => ({
            menu_id: item.menu_id,
            quantity: item.quantity,
            notes: item.notes
          }))
        });
        alert('Order updated successfully');
      } else {
        await ordersAPI.create({
          customer_name: customerName,
          notes: orderNotes,
          items: cartItems.map(item => ({
            menu_id: item.menu_id,
            quantity: item.quantity,
            notes: item.notes
          }))
        });
        alert('Order created successfully');
      }
      
      // Reset State
      setCartItems([]);
      setCustomerName('');
      setOrderNotes('');
      setShowCart(false);
      setIsPOSMode(false);
      setEditingOrderId(null);
      
      await loadData();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to save order');
    }
  };

  const totalItems = cartItems.reduce((sum, item) => sum + item.quantity, 0);

  if (isLoading) {
    return (
      <Layout>
        <div className="loading">Loading...</div>
      </Layout>
    );
  }

  const filteredOrders = statusFilter === 'ALL' 
    ? orders 
    : orders.filter(order => order.status === statusFilter);

  // NORMAL ORDERS LIST VIEW
  return (
    <Layout>
      {/* POS MODAL POPUP */}
      {isPOSMode && (
        <div className="modal-backdrop" onClick={() => { setIsPOSMode(false); setEditingOrderId(null); setCartItems([]); setCustomerName(''); setOrderNotes(''); }}>
          <div className="modal" style={{ maxWidth: '600px', width: '95%', height: '85vh', display: 'flex', flexDirection: 'column', backgroundColor: 'var(--bg-primary)', position: 'relative', overflow: 'hidden' }} onClick={e => e.stopPropagation()}>
            
            {/* POS Header */}
            <div style={{ padding: '1rem', borderBottom: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', backgroundColor: 'var(--bg-secondary)', gap: '1rem' }}>
              <button onClick={() => { setIsPOSMode(false); setEditingOrderId(null); setCartItems([]); setCustomerName(''); setOrderNotes(''); }} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)' }}>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
              </button>
              <div style={{ flex: 1, fontSize: '1.125rem', fontWeight: 'bold' }}>
                {editingOrderId ? 'แก้ไขออเดอร์' : 'สร้างออเดอร์ใหม่'}
              </div>
              <div style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                {new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })}
              </div>
            </div>

            {/* Categories Horizontal Scroll */}
            <div style={{ overflowX: 'auto', whiteSpace: 'nowrap', padding: '0.75rem 1rem', borderBottom: '1px solid var(--border-color)', backgroundColor: 'var(--bg-secondary)', display: 'flex', gap: '0.5rem', scrollbarWidth: 'none', flexShrink: 0 }}>
              {categories.map(cat => (
                <button
                  key={cat}
                  onClick={() => setActiveCategory(cat)}
                  className={`badge ${activeCategory === cat ? 'badge-primary' : 'badge-secondary'}`}
                  style={{ padding: '0.5rem 1rem', fontSize: '0.875rem', cursor: 'pointer', borderRadius: '20px', border: activeCategory === cat ? 'none' : '1px solid var(--border-color)' }}
                >
                  {cat}
                </button>
              ))}
            </div>

            {/* Menu List */}
            <div style={{ flex: 1, overflowY: 'auto', padding: '1rem', paddingBottom: '70px', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {filteredMenus.map(menu => (
                <div key={menu.id} className="card" style={{ padding: '0.75rem', display: 'flex', alignItems: 'center', gap: '1rem', backgroundColor: 'var(--bg-secondary)' }}>
                  {menu.image_url ? (
                    <img src={menu.image_url} alt={menu.name} style={{ width: '60px', height: '60px', objectFit: 'cover', borderRadius: '0.5rem' }} />
                  ) : (
                    <div style={{ width: '60px', height: '60px', backgroundColor: 'var(--bg-tertiary)', borderRadius: '0.5rem', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-tertiary)' }}>
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><polyline points="21 15 16 10 5 21"></polyline></svg>
                    </div>
                  )}
                  
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: '600', fontSize: '1rem' }}>{menu.name}</div>
                    <div style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>{menu.category}</div>
                  </div>
                  
                  <button 
                    onClick={() => openItemModal(menu)}
                    className="btn btn-primary btn-sm"
                    style={{ borderRadius: '20px', padding: '0.35rem 1rem' }}
                  >
                    เพิ่ม
                  </button>
                </div>
              ))}
            </div>

            {/* Bottom Sticky Bar */}
            <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: 'var(--bg-secondary)', borderTop: '1px solid var(--border-color)', display: 'flex', padding: '0', height: '60px', zIndex: 10 }}>
              <button 
                onClick={() => setShowCart(true)}
                style={{ flex: 1, background: 'var(--primary)', color: 'white', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1rem', fontWeight: '600', cursor: 'pointer', gap: '0.5rem' }}
                disabled={totalItems === 0}
              >
                สั่งออเดอร์ {totalItems > 0 && <span className="badge" style={{ backgroundColor: 'white', color: 'var(--primary)' }}>{totalItems}</span>}
              </button>
            </div>

            {/* Add Item Modal */}
            {itemModal.isOpen && itemModal.menu && (
              <div className="modal-backdrop" onClick={() => setItemModal({ isOpen: false, menu: null, quantity: 1, notes: '' })} style={{ zIndex: 1100 }}>
                <div className="modal" style={{ maxWidth: '350px', width: '90%', margin: 'auto' }} onClick={e => e.stopPropagation()}>
                  <div className="modal-header">
                    <h3 className="modal-title">{itemModal.menu.name}</h3>
                    <button onClick={() => setItemModal({ isOpen: false, menu: null, quantity: 1, notes: '' })} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)' }}>
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                    </button>
                  </div>
                  <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                    <div>
                      <label className="form-label">จำนวน</label>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                        <button 
                          onClick={() => setItemModal({...itemModal, quantity: Math.max(1, itemModal.quantity - 1)})}
                          className="btn btn-secondary" style={{ width: '40px', height: '40px', padding: 0, justifyContent: 'center' }}
                        >
                          -
                        </button>
                        <span style={{ fontSize: '1.25rem', fontWeight: '600', minWidth: '30px', textAlign: 'center' }}>{itemModal.quantity}</span>
                        <button 
                          onClick={() => setItemModal({...itemModal, quantity: itemModal.quantity + 1})}
                          className="btn btn-secondary" style={{ width: '40px', height: '40px', padding: 0, justifyContent: 'center' }}
                        >
                          +
                        </button>
                      </div>
                    </div>
                    <div>
                      <label className="form-label">หมายเหตุ (Notes)</label>
                      <textarea 
                        className="form-input" 
                        rows={3} 
                        placeholder=""
                        value={itemModal.notes}
                        onChange={(e) => setItemModal({...itemModal, notes: e.target.value})}
                      />
                    </div>
                    <button className="btn btn-primary" style={{ width: '100%', justifyContent: 'center', padding: '0.875rem' }} onClick={handleAddToCart}>
                      ยืนยัน
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Cart Modal / Drawer */}
            {showCart && (
              <div className="modal-backdrop" onClick={() => setShowCart(false)} style={{ zIndex: 1100 }}>
                <div className="modal" style={{ maxWidth: '400px', width: '100%', height: '80vh', marginTop: 'auto', borderBottomLeftRadius: '0', borderBottomRightRadius: '0', display: 'flex', flexDirection: 'column' }} onClick={e => e.stopPropagation()}>
                  <div className="modal-header">
                    <h3 className="modal-title">สรุปรายการ ({totalItems})</h3>
                    <button onClick={() => setShowCart(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)' }}>
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                    </button>
                  </div>
                  <div className="modal-body" style={{ flex: 1, overflowY: 'auto', padding: '1rem' }}>
                    {cartItems.length === 0 ? (
                      <div style={{ textAlign: 'center', color: 'var(--text-secondary)', padding: '2rem' }}>ไม่มีรายการ</div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                        {cartItems.map((item, index) => (
                          <div key={index} style={{ padding: '0.75rem', backgroundColor: 'var(--bg-tertiary)', borderRadius: '0.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                            <div>
                              <div style={{ fontWeight: '600' }}>{item.menu_name} <span style={{ color: 'var(--primary)', marginLeft: '0.5rem' }}>x{item.quantity}</span></div>
                              {item.notes && <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>หมายเหตุ: {item.notes}</div>}
                            </div>
                            <button onClick={() => handleRemoveFromCart(index)} style={{ background: 'none', border: 'none', color: 'var(--danger)', cursor: 'pointer', padding: '0.25rem' }}>
                              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="modal-footer" style={{ flexDirection: 'column', gap: '1rem', padding: '1rem' }}>
                    <input 
                      type="text" 
                      className="form-input" 
                      placeholder="ชื่อลูกค้า (Customer Name)" 
                      value={customerName}
                      onChange={e => setCustomerName(e.target.value)}
                    />
                    <button 
                      className="btn btn-primary" 
                      style={{ width: '100%', justifyContent: 'center', padding: '0.875rem' }} 
                      onClick={handleSubmitOrder}
                      disabled={cartItems.length === 0}
                    >
                      ยืนยันการสั่งออเดอร์
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Order Details Modal */}
      {selectedOrder && (
        <div className="modal-backdrop" onClick={() => setSelectedOrder(null)}>
          <div className="modal" style={{ maxWidth: '500px', width: '90%' }} onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">Order Details: {selectedOrder.order_number}</h3>
              <button onClick={() => setSelectedOrder(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)' }}>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
              </button>
            </div>
            <div className="modal-body">
              <div style={{ marginBottom: '1rem' }}>
                <strong>Customer:</strong> {selectedOrder.customer_name || 'No customer name'} <br />
                <strong>Status:</strong> <span className={`badge ${selectedOrder.status === 'COMPLETED' ? 'badge-success' : selectedOrder.status === 'IN_PRODUCTION' ? 'badge-primary' : selectedOrder.status === 'CANCELLED' ? 'badge-danger' : 'badge-secondary'}`} style={{ marginLeft: '0.5rem' }}>{selectedOrder.status}</span> <br />
                <strong>Date:</strong> {new Date(selectedOrder.created_at).toLocaleString()} <br />
                <strong>Notes:</strong> {selectedOrder.notes || '-'}
              </div>
              
              <div style={{ fontWeight: '600', marginBottom: '0.5rem' }}>Items:</div>
              <div style={{ backgroundColor: 'var(--bg-tertiary)', padding: '1rem', borderRadius: '0.5rem', marginBottom: '1rem' }}>
                {selectedOrder.items && selectedOrder.items.length > 0 ? (
                  <ul style={{ margin: 0, paddingLeft: '1.25rem' }}>
                    {selectedOrder.items.map(item => (
                      <li key={item.id} style={{ marginBottom: '0.25rem' }}>
                        {item.menu_name} <span style={{ color: 'var(--primary)' }}>x{item.quantity}</span>
                        {item.notes && <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Note: {item.notes}</div>}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div style={{ color: 'var(--text-secondary)' }}>No items</div>
                )}
              </div>
            </div>
            <div className="modal-footer" style={{ justifyContent: 'space-between' }}>
              <button 
                className="btn btn-danger" 
                onClick={() => handleCancelOrder(selectedOrder.id)}
                disabled={selectedOrder.status === 'CANCELLED' || selectedOrder.status === 'COMPLETED'}
              >
                Cancel Order
              </button>
              <button 
                className="btn btn-primary" 
                onClick={() => handleEditOrder(selectedOrder)}
                disabled={selectedOrder.status === 'CANCELLED' || selectedOrder.status === 'COMPLETED'}
              >
                Edit Order
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="page-header">
        <h1 className="page-title">Orders</h1>
        <button
          onClick={() => setIsPOSMode(true)}
          className="btn btn-primary"
        >
          Create Order
        </button>
      </div>

      <div className="card">
        <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '1rem' }}>
          <h2 style={{ margin: 0 }}>All Orders</h2>
          <div style={{ display: 'flex', gap: '0.5rem', overflowX: 'auto', paddingBottom: '4px', scrollbarWidth: 'none' }}>
            {[
              { value: 'ALL', label: 'All Status' },
              { value: 'PENDING', label: 'Pending' },
              { value: 'IN_PRODUCTION', label: 'In Production' },
              { value: 'COMPLETED', label: 'Completed' },
              { value: 'CANCELLED', label: 'Cancelled' }
            ].map(status => (
              <button
                key={status.value}
                onClick={() => setStatusFilter(status.value)}
                className={`badge ${statusFilter === status.value ? 'badge-primary' : 'badge-secondary'}`}
                style={{ 
                  padding: '0.5rem 1rem', 
                  fontSize: '0.875rem', 
                  cursor: 'pointer', 
                  borderRadius: '20px', 
                  border: statusFilter === status.value ? 'none' : '1px solid var(--border-color)',
                  whiteSpace: 'nowrap'
                }}
              >
                {status.label}
              </button>
            ))}
          </div>
        </div>
        {filteredOrders.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-secondary)' }}>
            No orders found
          </div>
        ) : (
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>Order Number</th>
                  <th>Customer</th>
                  <th>Status</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrders.map(order => (
                  <tr 
                    key={order.id} 
                    onClick={() => setSelectedOrder(order)}
                    style={{ cursor: 'pointer' }}
                    className="table-row-hover"
                  >
                    <td style={{ fontWeight: '600' }}>{order.order_number}</td>
                    <td>
                      <div>{order.customer_name || 'No customer name'}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                        Created by {order.created_by_username}
                      </div>
                    </td>
                    <td>
                      <span className={`badge ${
                        order.status === 'COMPLETED' ? 'badge-success' :
                        order.status === 'IN_PRODUCTION' ? 'badge-primary' :
                        'badge-secondary'
                      }`}>
                        {order.status}
                      </span>
                    </td>
                    <td style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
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
