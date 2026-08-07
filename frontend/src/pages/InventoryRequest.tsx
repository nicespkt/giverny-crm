import { useState, useEffect, useMemo, useRef } from 'react';
import { inventoryAPI, ordersAPI } from '../services/api';
import type { Ingredient, PackageItem, InventoryCategory, MaterialRequest, Order } from '../types';
import { Layout } from '../components/Layout';

const DEFAULT_CATEGORIES: InventoryCategory[] = [
  { id: 1, key: 'RAW_MATERIAL', label: 'Raw Materials', prefix_code: 'RM', is_system: true, created_at: '' },
  { id: 2, key: 'PACKAGE', label: 'Packaging', prefix_code: 'PK', is_system: true, created_at: '' },
];

type ItemData = (Ingredient | PackageItem) & { _source: 'ingredient' | 'package' };

export const InventoryRequest = () => {
  // Base data
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [packages, setPackages] = useState<PackageItem[]>([]);
  const [categories, setCategories] = useState<InventoryCategory[]>(DEFAULT_CATEGORIES);
  const [requests, setRequests] = useState<MaterialRequest[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [viewRequest, setViewRequest] = useState<any>(null);
  const [historyPage, setHistoryPage] = useState(1);
  const [historyItemsPerPage, setHistoryItemsPerPage] = useState(10);

  // Form State
  const [activeCategory, setActiveCategory] = useState<string>('ALL');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [dropdownSearch, setDropdownSearch] = useState('');
  const [idSearch, setIdSearch] = useState('');
  const [idDropdownOpen, setIdDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const idDropdownRef = useRef<HTMLDivElement>(null);

  const [selectedOrder, setSelectedOrder] = useState<number | ''>('');
  const [selectedItems, setSelectedItems] = useState<{ id: number; name: string; unit: string; quantity: number; stock: number; code: string; source: 'ingredient' | 'package' }[]>([]);
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const fetchAll = async () => {
    try {
      const [stockRes, pkgRes, catRes, reqRes, ordRes] = await Promise.all([
        inventoryAPI.getStock(),
        inventoryAPI.getPackages(),
        inventoryAPI.getCategories().catch(() => ({ data: DEFAULT_CATEGORIES })),
        inventoryAPI.getRequests(),
        ordersAPI.getAll().catch(() => ({ data: [] })),
      ]);
      setIngredients(stockRes.data);
      setPackages(pkgRes.data);
      if (catRes.data && catRes.data.length > 0) setCategories(catRes.data);
      setRequests(reqRes.data || reqRes); // Handle depending on if axios or fetch
      setOrders(ordRes.data || ordRes || []);
    } catch (err) {
      console.error('Failed to load data', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
      if (idDropdownRef.current && !idDropdownRef.current.contains(e.target as Node)) {
        setIdDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const inProgressOrders = useMemo(() => {
    return Array.isArray(orders) ? orders.filter(o => o.status === 'IN_PRODUCTION') : [];
  }, [orders]);

  // Merge all items with source tag
  const allItems: ItemData[] = useMemo(() => {
    const ingItems: ItemData[] = ingredients.map(i => ({ ...i, _source: 'ingredient' as const }));
    const pkgItems: ItemData[] = packages.map(p => ({ ...p, type: 'PACKAGE', _source: 'package' as const } as ItemData));
    return [...ingItems, ...pkgItems];
  }, [ingredients, packages]);

  // Items filtered by active category
  const categoryItems = useMemo(() => {
    if (activeCategory === 'ALL') return allItems;
    if (activeCategory === 'PACKAGE') return allItems.filter(i => (i as any).type === 'PACKAGE' || i._source === 'package');
    if (activeCategory === 'RAW_MATERIAL') return allItems.filter(i => (!((i as any).type) || (i as any).type === 'RAW_MATERIAL') && i._source === 'ingredient');
    return allItems.filter(i => (i as any).type === activeCategory);
  }, [allItems, activeCategory]);

  // Dropdown items filtered by search text
  const dropdownItems = useMemo(() => {
    const alreadySelected = new Set(selectedItems.map(s => `${s.source}-${s.id}`));
    let items = categoryItems.filter(i => !alreadySelected.has(`${i._source}-${i.id}`));

    if (dropdownSearch.trim()) {
      const q = dropdownSearch.toLowerCase().trim();
      items = items.filter(i => {
        const code = (i.code || '').toLowerCase();
        const name = (i.name || '').toLowerCase();
        return code.includes(q) || name.includes(q) || String(i.id).includes(q);
      });
    }
    return items;
  }, [categoryItems, dropdownSearch, selectedItems]);

  // ID Search dropdown items
  const idDropdownItems = useMemo(() => {
    if (!idSearch.trim()) return [];
    const q = idSearch.trim().toLowerCase();
    const alreadySelected = new Set(selectedItems.map(s => `${s.source}-${s.id}`));
    return allItems.filter(i => {
      if (alreadySelected.has(`${i._source}-${i.id}`)) return false;
      const code = (i.code || '').toLowerCase();
      return code.includes(q) || String(i.id).includes(q);
    }).slice(0, 10);
  }, [allItems, idSearch, selectedItems]);

  const handleSelectItem = (item: ItemData) => {
    setSelectedItems(prev => [...prev, {
      id: item.id,
      name: item.name,
      unit: item.unit,
      quantity: 1,
      stock: Number(item.stock_quantity),
      code: item.code,
      source: item._source,
    }]);
    setDropdownOpen(false);
    setDropdownSearch('');
  };

  const handleIdSearch = () => {
    if (!idSearch.trim()) return;
    const q = idSearch.trim();
    const found = allItems.find(i => String(i.id) === q || (i.code || '').toLowerCase() === q.toLowerCase());
    if (found) {
      const alreadySelected = selectedItems.find(s => s.source === found._source && s.id === found.id);
      if (alreadySelected) {
        setErrorMsg(`"${found.name}" is already in the list.`);
        setTimeout(() => setErrorMsg(''), 3000);
      } else {
        handleSelectItem(found);
        setSuccessMsg(`Added "${found.name}" to request.`);
        setTimeout(() => setSuccessMsg(''), 2000);
      }
    } else {
      setErrorMsg(`No item found with ID or code "${q}".`);
      setTimeout(() => setErrorMsg(''), 3000);
    }
    setIdSearch('');
    setIdDropdownOpen(false);
  };

  const handleQuantityChange = (index: number, val: string) => {
    const num = parseFloat(val);
    setSelectedItems(prev => prev.map((item, i) =>
      i === index ? { ...item, quantity: isNaN(num) ? 0 : num } : item
    ));
  };

  const handleRemoveItem = (index: number) => {
    setSelectedItems(prev => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedItems.length === 0) {
      setErrorMsg('Please select at least one item.');
      setTimeout(() => setErrorMsg(''), 3000);
      return;
    }
    if (selectedItems.some(item => item.quantity <= 0)) {
      setErrorMsg('All quantities must be greater than zero.');
      setTimeout(() => setErrorMsg(''), 3000);
      return;
    }
    // Check stock availability
    const outOfStock = selectedItems.filter(item => item.quantity > item.stock);
    if (outOfStock.length > 0) {
      const names = outOfStock.map(i => `"${i.name}" (ขอ ${i.quantity}, มี ${i.stock} ${i.unit})`).join(', ');
      setErrorMsg(`สต็อกไม่พอ: ${names}`);
      setTimeout(() => setErrorMsg(''), 5000);
      return;
    }

    try {
      setIsSubmitting(true);
      await inventoryAPI.createRequest({
        notes,
        order_id: selectedOrder ? Number(selectedOrder) : undefined,
        items: selectedItems.map(item => ({
          ingredient_id: item.source === 'ingredient' ? item.id : undefined,
          item_code: item.code,
          quantity: item.quantity,
        })),
      });

      setSuccessMsg('✅ Request submitted successfully!');
      
      // Refresh requests list
      const reqRes = await inventoryAPI.getRequests();
      setRequests(reqRes.data || reqRes);
      
      setTimeout(() => {
        setSuccessMsg('');
        setIsModalOpen(false);
        setSelectedItems([]);
        setNotes('');
        setSelectedOrder('');
      }, 1500);
    } catch (err: any) {
      const serverMsg = err?.response?.data?.error;
      setErrorMsg(serverMsg || 'Failed to submit request. Please try again.');
      setTimeout(() => setErrorMsg(''), 5000);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return (
      <Layout>
        <div className="page-container" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
          <div style={{ textAlign: 'center' }}>
            <div style={{
              width: '48px', height: '48px', border: '4px solid var(--border-color)',
              borderTopColor: 'var(--primary)', borderRadius: '50%',
              animation: 'spin 0.8s linear infinite', margin: '0 auto 1rem',
            }} />
            <p style={{ color: 'var(--text-secondary)', fontSize: '1rem' }}>Loading inventory data...</p>
          </div>
        </div>
      </Layout>
    );
  }

  const totalRequestItems = selectedItems.length;
  const totalRequestQty = selectedItems.reduce((sum, i) => sum + i.quantity, 0);

  const historyRequests = Array.isArray(requests) ? [...requests].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()) : [];
  const historyTotalPages = Math.ceil(historyRequests.length / historyItemsPerPage) || 1;
  const paginatedHistory = historyRequests.slice(
    (historyPage - 1) * historyItemsPerPage,
    historyPage * historyItemsPerPage
  );

  return (
    <Layout>
      <div className="page-container" style={{ maxWidth: '1200px', margin: '0 auto', padding: '2rem 1.5rem' }}>
        
        {/* Page Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '2.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
            <div style={{
              width: '48px', height: '48px', borderRadius: '0.85rem',
              background: 'linear-gradient(135deg, var(--primary), #818cf8)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff',
              boxShadow: '0 4px 14px rgba(99, 102, 241, 0.3)',
            }}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
                <line x1="16" y1="13" x2="8" y2="13" />
                <line x1="16" y1="17" x2="8" y2="17" />
              </svg>
            </div>
            <div>
              <h1 style={{ fontSize: '1.875rem', fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>
                Inventory Requests
              </h1>
              <p style={{ color: 'var(--text-secondary)', margin: '0.2rem 0 0 0', fontSize: '0.9375rem' }}>
                ประวัติการเบิก — View history and create new material requests
              </p>
            </div>
          </div>
          
          <button 
            onClick={() => setIsModalOpen(true)}
            className="btn btn-primary"
            style={{
              padding: '0.75rem 1.5rem',
              borderRadius: '0.625rem',
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              boxShadow: '0 4px 14px rgba(99, 102, 241, 0.25)',
            }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            New Request
          </button>
        </div>

        {/* History Table Section */}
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
                    <th style={{ width: '140px' }}>Order Tag</th>
                    <th>Items</th>
                    <th style={{ width: '120px', textAlign: 'center' }}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedHistory.map((req) => (
                    <tr key={req.id} onClick={() => setViewRequest(req)} style={{ cursor: 'pointer' }}>
                      <td style={{ fontWeight: 600, color: 'var(--text-secondary)' }}>
                        #{String(req.id).padStart(4, '0')}
                      </td>
                      <td style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>
                        {new Date(req.created_at).toLocaleString(undefined, {
                          year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
                        })}
                      </td>
                      <td>
                        {req.order_number ? (
                          <span style={{
                            backgroundColor: 'rgba(99, 102, 241, 0.1)',
                            color: 'var(--primary)',
                            border: '1px solid rgba(99, 102, 241, 0.2)',
                            padding: '0.25rem 0.6rem',
                            borderRadius: '0.35rem',
                            fontSize: '0.75rem',
                            fontWeight: 700,
                          }}>
                            {req.order_number}
                          </span>
                        ) : (
                          <span style={{ color: 'var(--text-tertiary)', fontSize: '0.875rem' }}>-</span>
                        )}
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
                          backgroundColor: req.status === 'COMPLETED' ? 'rgba(16, 185, 129, 0.12)' 
                            : req.status === 'PENDING' ? 'rgba(245, 158, 11, 0.12)' 
                            : 'rgba(239, 68, 68, 0.12)',
                          color: req.status === 'COMPLETED' ? '#10b981' 
                            : req.status === 'PENDING' ? '#d97706' 
                            : '#ef4444',
                          border: `1px solid ${req.status === 'COMPLETED' ? 'rgba(16, 185, 129, 0.3)' 
                            : req.status === 'PENDING' ? 'rgba(245, 158, 11, 0.3)' 
                            : 'rgba(239, 68, 68, 0.3)'}`,
                          padding: '0.25rem 0.6rem',
                          borderRadius: '9999px',
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          letterSpacing: '0.5px'
                        }}>
                          {req.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {(!requests || requests.length === 0) && (
                    <tr>
                      <td colSpan={5} style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ margin: '0 auto 0.5rem', opacity: 0.5 }}>
                          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                          <polyline points="14 2 14 8 20 8" />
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

        {/* Modal Overlay */}
        {isModalOpen && (
          <div style={{
            position: 'fixed', inset: 0, zIndex: 100, 
            display: 'flex', alignItems: 'center', justifyContent: 'center', 
            backgroundColor: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)',
            padding: '1rem'
          }}>
            <div className="card" style={{ 
              width: '100%', maxWidth: '960px', maxHeight: '90vh', 
              overflowY: 'auto', padding: '2rem',
              animation: 'modalFadeIn 0.2s ease-out'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.5rem' }}>
                <h2 style={{ fontSize: '1.5rem', fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>
                  Create Material Request
                </h2>
                <button 
                  onClick={() => setIsModalOpen(false)}
                  style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', padding: '0.5rem' }}
                >
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>

              {/* Success / Error Messages inside Modal */}
              {successMsg && (
                <div style={{ padding: '0.875rem 1.25rem', backgroundColor: 'rgba(16, 185, 129, 0.1)', border: '1px solid rgba(16, 185, 129, 0.3)', color: '#10b981', borderRadius: '0.75rem', marginBottom: '1.25rem', fontWeight: 600, fontSize: '0.9375rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M20 6L9 17l-5-5" /></svg>
                  {successMsg}
                </div>
              )}
              {errorMsg && (
                <div style={{ padding: '0.875rem 1.25rem', backgroundColor: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.3)', color: '#ef4444', borderRadius: '0.75rem', marginBottom: '1.25rem', fontWeight: 600, fontSize: '0.9375rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="12" cy="12" r="10" /><line x1="15" y1="9" x2="9" y2="15" /><line x1="9" y1="9" x2="15" y2="15" /></svg>
                  {errorMsg}
                </div>
              )}

              <form onSubmit={handleSubmit}>
                {/* Order Selection Dropdown */}
                <div style={{ marginBottom: '1.5rem' }}>
                  <label style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '0.4rem', display: 'block' }}>
                    Link to Order (Optional)
                  </label>
                  <select 
                    className="form-input"
                    value={selectedOrder}
                    onChange={(e) => setSelectedOrder(e.target.value)}
                    style={{ padding: '0.65rem 0.85rem', fontSize: '0.9375rem', borderRadius: '0.625rem', width: '100%', maxWidth: '400px', cursor: 'pointer' }}
                  >
                    <option value="">-- No Order Selected --</option>
                    {inProgressOrders.map(order => (
                      <option key={order.id} value={order.id}>
                        {order.order_number} {order.customer_name ? `- ${order.customer_name}` : ''}
                      </option>
                    ))}
                  </select>
                  {inProgressOrders.length === 0 && (
                    <p style={{ margin: '0.4rem 0 0 0', fontSize: '0.8125rem', color: 'var(--text-tertiary)' }}>
                      No active production orders available.
                    </p>
                  )}
                </div>

                {/* Section 1: Category + Item Selection */}
                <div style={{ padding: '1.5rem', marginBottom: '1.25rem', backgroundColor: 'var(--bg-secondary)', borderRadius: '0.75rem', border: '1px solid var(--border-color)' }}>
                  
                  {/* Category Tabs */}
                  <div style={{ marginBottom: '1.25rem' }}>
                    <label style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '0.5rem', display: 'block' }}>
                      Category Filter
                    </label>
                    <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                      {/* "All" tab */}
                      <button
                        type="button"
                        onClick={() => setActiveCategory('ALL')}
                        style={{
                          padding: '0.45rem 1rem', borderRadius: '9999px',
                          border: activeCategory === 'ALL' ? '1.5px solid var(--primary)' : '1.5px solid var(--border-color)',
                          backgroundColor: activeCategory === 'ALL' ? 'var(--primary-light)' : 'var(--bg-primary)',
                          color: activeCategory === 'ALL' ? 'var(--primary)' : 'var(--text-secondary)',
                          fontWeight: 600, fontSize: '0.8125rem', cursor: 'pointer', transition: 'all 0.2s ease',
                        }}
                      >
                        All ({allItems.length})
                      </button>
                      {categories.map(cat => {
                        const count = allItems.filter(i => {
                          if (cat.key === 'PACKAGE') return i._source === 'package';
                          if (cat.key === 'RAW_MATERIAL') return i._source === 'ingredient' && (!(i as any).type || (i as any).type === 'RAW_MATERIAL');
                          return (i as any).type === cat.key;
                        }).length;
                        return (
                          <button
                            key={cat.key}
                            type="button"
                            onClick={() => setActiveCategory(cat.key)}
                            style={{
                              padding: '0.45rem 1rem', borderRadius: '9999px',
                              border: activeCategory === cat.key ? '1.5px solid var(--primary)' : '1.5px solid var(--border-color)',
                              backgroundColor: activeCategory === cat.key ? 'var(--primary-light)' : 'var(--bg-primary)',
                              color: activeCategory === cat.key ? 'var(--primary)' : 'var(--text-secondary)',
                              fontWeight: 600, fontSize: '0.8125rem', cursor: 'pointer', transition: 'all 0.2s ease',
                            }}
                          >
                            {cat.label} ({count})
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Select Item Dropdown + ID Search */}
                  <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                    {/* Searchable Dropdown */}
                    <div ref={dropdownRef} style={{ position: 'relative', flex: '1 1 320px', minWidth: '280px' }}>
                      <label style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '0.4rem', display: 'block' }}>
                        Select Item
                      </label>
                      <div style={{ position: 'relative' }}>
                        <div style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)', pointerEvents: 'none', display: 'flex', alignItems: 'center', zIndex: 1 }}>
                          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
                          </svg>
                        </div>
                        <input
                          type="text"
                          className="form-input"
                          placeholder="Search and select an item..."
                          value={dropdownSearch}
                          onChange={(e) => { setDropdownSearch(e.target.value); if (!dropdownOpen) setDropdownOpen(true); }}
                          onFocus={() => setDropdownOpen(true)}
                          onMouseDown={(e) => e.stopPropagation()}
                          style={{ padding: '0.65rem 2.5rem', fontSize: '0.9375rem', borderRadius: '0.625rem', cursor: 'text', width: '100%', backgroundColor: 'var(--bg-primary)' }}
                        />
                        <div style={{ position: 'absolute', right: '0.85rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)', pointerEvents: 'none' }}>
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                            <polyline points={dropdownOpen ? "18 15 12 9 6 15" : "6 9 12 15 18 9"} />
                          </svg>
                        </div>
                      </div>

                      {/* Dropdown List */}
                      {dropdownOpen && (
                        <div style={{ position: 'absolute', top: 'calc(100% + 4px)', left: 0, right: 0, backgroundColor: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: '0.625rem', boxShadow: '0 8px 32px rgba(0, 0, 0, 0.15)', zIndex: 50, maxHeight: '240px', overflowY: 'auto' }}>
                          {dropdownItems.length === 0 ? (
                            <div style={{ padding: '1.25rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>No items found</div>
                          ) : (
                            dropdownItems.map(item => {
                              const stockQty = Number(item.stock_quantity);
                              const outOfStock = stockQty <= 0;
                              return (
                                <div
                                  key={`${item._source}-${item.id}`}
                                  onClick={(e) => { 
                                    if (outOfStock) return;
                                    e.stopPropagation(); 
                                    handleSelectItem(item); 
                                  }}
                                  style={{ 
                                    padding: '0.65rem 1rem', 
                                    cursor: outOfStock ? 'not-allowed' : 'pointer', 
                                    display: 'flex', 
                                    justifyContent: 'space-between', 
                                    alignItems: 'center', 
                                    borderBottom: '1px solid var(--border-color)', 
                                    transition: 'background 0.15s ease',
                                    opacity: outOfStock ? 0.5 : 1,
                                    backgroundColor: outOfStock ? 'rgba(239,68,68,0.04)' : undefined,
                                  }}
                                  onMouseEnter={e => { if (!outOfStock) e.currentTarget.style.backgroundColor = 'var(--bg-hover)'; }}
                                  onMouseLeave={e => { e.currentTarget.style.backgroundColor = outOfStock ? 'rgba(239,68,68,0.04)' : 'transparent'; }}
                                >
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                                    <span style={{ fontFamily: 'monospace', fontSize: '0.75rem', fontWeight: 600, color: outOfStock ? '#ef4444' : 'var(--primary)', backgroundColor: outOfStock ? 'rgba(239,68,68,0.1)' : 'var(--primary-light)', padding: '0.2rem 0.45rem', borderRadius: '0.25rem' }}>
                                      {item.code}
                                    </span>
                                    <span style={{ fontWeight: 600, fontSize: '0.9rem', color: outOfStock ? 'var(--text-tertiary)' : 'var(--text-primary)' }}>{item.name}</span>
                                    {outOfStock && (
                                      <span style={{ fontSize: '0.7rem', fontWeight: 700, color: '#ef4444', backgroundColor: 'rgba(239,68,68,0.1)', padding: '0.1rem 0.4rem', borderRadius: '9999px' }}>หมดแล้ว</span>
                                    )}
                                  </div>
                                  <span style={{ fontSize: '0.8rem', fontWeight: 500, color: stockQty <= 0 ? '#ef4444' : 'var(--text-secondary)' }}>
                                    {stockQty.toLocaleString()} {item.unit}
                                  </span>
                                </div>
                              );
                            })
                          )}
                        </div>
                      )}
                    </div>

                    {/* ID Search */}
                    <div ref={idDropdownRef} style={{ flex: '0 1 220px', minWidth: '180px', position: 'relative' }}>
                      <label style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '0.4rem', display: 'block' }}>
                        Search by ID / Code
                      </label>
                      <div style={{ display: 'flex', gap: '0.35rem' }}>
                        <input
                          type="text"
                          className="form-input"
                          placeholder="e.g. 12 or RM"
                          value={idSearch}
                          onChange={e => { setIdSearch(e.target.value); setIdDropdownOpen(true); }}
                          onFocus={() => setIdDropdownOpen(true)}
                          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleIdSearch(); } }}
                          style={{ padding: '0.65rem 0.85rem', fontSize: '0.9375rem', borderRadius: '0.625rem', flex: 1, backgroundColor: 'var(--bg-primary)' }}
                        />
                        <button type="button" onClick={handleIdSearch} className="btn btn-primary" style={{ padding: '0.65rem 0.85rem', borderRadius: '0.625rem', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }} title="Search by ID">
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>
                        </button>
                      </div>

                      {/* ID Search Dropdown List */}
                      {idDropdownOpen && idSearch.trim() && (
                        <div style={{ position: 'absolute', top: 'calc(100% + 4px)', left: 0, right: 0, backgroundColor: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: '0.625rem', boxShadow: '0 8px 32px rgba(0, 0, 0, 0.15)', zIndex: 50, maxHeight: '240px', overflowY: 'auto' }}>
                          {idDropdownItems.length === 0 ? (
                            <div style={{ padding: '1.25rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>No matching ID or Code</div>
                          ) : (
                            idDropdownItems.map(item => {
                              const code = item.code || `${item._source === 'package' ? 'PK' : 'RM'}-${String(item.id).padStart(4, '0')}`;
                              return (
                                <div
                                  key={`idsearch-${item._source}-${item.id}`}
                                  onClick={(e) => { e.stopPropagation(); handleSelectItem(item); setIdSearch(''); setIdDropdownOpen(false); }}
                                  style={{ padding: '0.65rem 1rem', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', transition: 'background 0.15s ease' }}
                                  onMouseEnter={e => e.currentTarget.style.backgroundColor = 'var(--bg-hover)'}
                                  onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'}
                                >
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                                    <span style={{ fontFamily: 'monospace', fontSize: '0.75rem', fontWeight: 600, color: 'var(--primary)', backgroundColor: 'var(--primary-light)', padding: '0.2rem 0.45rem', borderRadius: '0.25rem' }}>{code}</span>
                                    <span style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--text-primary)' }}>{item.name}</span>
                                  </div>
                                </div>
                              );
                            })
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Section 2: Selected Items Table */}
                <div style={{ border: '1px solid var(--border-color)', borderRadius: '0.75rem', overflow: 'hidden', marginBottom: '1.5rem' }}>
                  <div style={{ padding: '1rem 1.25rem', borderBottom: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: 'var(--bg-secondary)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--primary)" strokeWidth="2">
                        <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
                        <line x1="3" y1="6" x2="21" y2="6" /><path d="M16 10a4 4 0 0 1-8 0" />
                      </svg>
                      <h3 style={{ margin: 0, fontSize: '1.0625rem', fontWeight: 700, color: 'var(--text-primary)' }}>Request Items</h3>
                      {totalRequestItems > 0 && (
                        <span style={{ backgroundColor: 'var(--primary)', color: '#fff', fontSize: '0.6875rem', fontWeight: 700, padding: '0.15rem 0.5rem', borderRadius: '9999px' }}>{totalRequestItems}</span>
                      )}
                    </div>
                    {totalRequestItems > 0 && (
                      <span style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)', fontWeight: 500 }}>
                        Total qty: {totalRequestQty.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                      </span>
                    )}
                  </div>

                  {selectedItems.length === 0 ? (
                    <div style={{ padding: '2.5rem 2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
                      <div style={{ width: '48px', height: '48px', borderRadius: '50%', backgroundColor: 'var(--bg-secondary)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', marginBottom: '0.75rem', color: 'var(--text-secondary)' }}>
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                          <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" /><line x1="3" y1="6" x2="21" y2="6" /><path d="M16 10a4 4 0 0 1-8 0" />
                        </svg>
                      </div>
                      <div style={{ fontSize: '0.9375rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '0.25rem' }}>No items selected</div>
                      <p style={{ margin: 0, fontSize: '0.8125rem' }}>Use the dropdown above to add items to your request.</p>
                    </div>
                  ) : (
                    <div className="table-responsive">
                      <table className="table" style={{ margin: 0 }}>
                        <thead>
                          <tr>
                            <th style={{ width: '50px', textAlign: 'center' }}>#</th>
                            <th style={{ width: '110px' }}>Code</th>
                            <th>Item Name</th>
                            <th style={{ width: '100px', textAlign: 'right' }}>In Stock</th>
                            <th style={{ width: '160px' }}>Quantity</th>
                            <th style={{ width: '60px', textAlign: 'center' }}>Remove</th>
                          </tr>
                        </thead>
                        <tbody>
                          {selectedItems.map((item, index) => (
                            <tr key={`${item.source}-${item.id}`}>
                              <td style={{ textAlign: 'center', color: 'var(--text-secondary)', fontWeight: 500, fontSize: '0.875rem' }}>{index + 1}</td>
                              <td>
                                <span style={{ fontFamily: 'monospace', fontSize: '0.8rem', fontWeight: 600, color: 'var(--primary)', backgroundColor: 'var(--primary-light)', padding: '0.2rem 0.5rem', borderRadius: '0.3rem' }}>{item.code}</span>
                              </td>
                              <td style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.9375rem' }}>{item.name}</td>
                              <td style={{ textAlign: 'right', fontWeight: 600, fontSize: '0.875rem', color: item.stock <= 0 ? '#ef4444' : 'var(--text-secondary)' }}>
                                {item.stock.toLocaleString()} {item.unit}
                              </td>
                              <td>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexDirection: 'column', alignItems: 'flex-start' }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                                    <input
                                      type="number"
                                      className="form-input"
                                      value={item.quantity || ''}
                                      onChange={(e) => handleQuantityChange(index, e.target.value)}
                                      step="0.01"
                                      min="0.01"
                                      required
                                      style={{
                                        width: '90px',
                                        padding: '0.4rem 0.6rem',
                                        fontSize: '0.9375rem',
                                        fontWeight: 600,
                                        borderRadius: '0.5rem',
                                        textAlign: 'right',
                                        backgroundColor: 'var(--bg-primary)',
                                        borderColor: item.quantity > item.stock ? '#ef4444' : undefined,
                                        boxShadow: item.quantity > item.stock ? '0 0 0 2px rgba(239,68,68,0.25)' : undefined,
                                      }}
                                    />
                                    <span style={{ color: 'var(--text-secondary)', fontSize: '0.8125rem', fontWeight: 500 }}>{item.unit}</span>
                                  </div>
                                  {item.quantity > item.stock && (
                                    <span style={{ fontSize: '0.75rem', color: '#ef4444', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                                      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                                      เกิน stock ({item.stock} {item.unit})
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td style={{ textAlign: 'center' }}>
                                <button type="button" onClick={() => handleRemoveItem(index)} style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', padding: '0.3rem', borderRadius: '0.35rem', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', transition: 'background 0.15s ease' }} title="Remove item" onMouseEnter={e => e.currentTarget.style.backgroundColor = 'rgba(239, 68, 68, 0.1)'} onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'}>
                                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /></svg>
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* Section 3: Notes */}
                <div style={{ marginBottom: '1.5rem' }}>
                  <label style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '0.4rem', display: 'block' }}>Notes / Reason (Optional)</label>
                  <textarea className="form-input" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. For today's baking..." style={{ fontSize: '0.9375rem', padding: '0.75rem 1rem', borderRadius: '0.625rem', resize: 'vertical' }} />
                </div>

                {/* Submit Button */}
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', alignItems: 'center', borderTop: '1px solid var(--border-color)', paddingTop: '1.5rem' }}>
                  <button type="button" onClick={() => setIsModalOpen(false)} className="btn btn-secondary" style={{ padding: '0.7rem 1.5rem', borderRadius: '0.625rem', fontSize: '0.9375rem', fontWeight: 600 }}>Cancel</button>
                  <button type="submit" className="btn btn-primary" disabled={isSubmitting || selectedItems.length === 0} style={{ padding: '0.7rem 2rem', borderRadius: '0.625rem', fontSize: '0.9375rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.5rem', boxShadow: selectedItems.length > 0 ? '0 4px 14px rgba(99, 102, 241, 0.3)' : 'none', opacity: selectedItems.length === 0 ? 0.5 : 1 }}>
                    {isSubmitting ? (
                      <><div style={{ width: '16px', height: '16px', border: '2px solid rgba(255,255,255,0.3)', borderTopColor: '#fff', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />Submitting...</>
                    ) : (
                      <><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="22" y1="2" x2="11" y2="13" /><polygon points="22 2 15 22 11 13 2 9 22 2" /></svg>Submit Request</>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* View Modal */}
        {viewRequest && (
          <div className="modal-backdrop" onClick={() => setViewRequest(null)}>
            <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: '500px' }}>
              <div className="modal-header">
                <h2 className="modal-title">รายการเบิก (Request #{String(viewRequest.id).padStart(4, '0')})</h2>
                <button 
                  onClick={() => setViewRequest(null)}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '1.5rem', lineHeight: 1, padding: '0.2rem', color: 'var(--text-secondary)' }}
                >
                  &times;
                </button>
              </div>
              
              <div className="modal-body">
                {viewRequest.order_number && (
                  <div style={{ marginBottom: '1.25rem', padding: '0.75rem 1rem', backgroundColor: 'var(--bg-secondary)', borderRadius: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--primary)" strokeWidth="2.5">
                      <circle cx="9" cy="21" r="1"></circle>
                      <circle cx="20" cy="21" r="1"></circle>
                      <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path>
                    </svg>
                    <div>
                      <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase' }}>Linked Order</div>
                      <div style={{ fontSize: '0.9375rem', fontWeight: 700, color: 'var(--text-primary)' }}>#{viewRequest.order_number}</div>
                    </div>
                  </div>
                )}

                <div style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '0.75rem' }}>
                  Requested Items
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  {viewRequest.items?.map((item: any) => (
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

                {viewRequest.notes && (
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
                    <div style={{ fontStyle: 'italic', lineHeight: 1.5 }}>{viewRequest.notes}</div>
                  </div>
                )}
              </div>
              
              <div className="modal-footer" style={{ borderTop: 'none', paddingTop: 0 }}>
                <button 
                  type="button" 
                  className="btn btn-secondary" 
                  onClick={() => setViewRequest(null)}
                  style={{ width: '100%' }}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
};
