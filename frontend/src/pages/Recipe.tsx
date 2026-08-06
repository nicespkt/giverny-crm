import { useState, useEffect, useMemo } from 'react';
import { Layout } from '../components/Layout';
import { ingredientsAPI, menusAPI } from '../services/api';
import type { Ingredient, MenuItem, CreateIngredientDTO, CreateMenuDTO } from '../types';

export const Recipe = () => {
  const [activeTab, setActiveTab] = useState<'menus' | 'ingredients'>('menus');

  // Ingredients state
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [loadingIngredients, setLoadingIngredients] = useState(false);
  const [searchIngredient, setSearchIngredient] = useState('');
  const [isIngModalOpen, setIsIngModalOpen] = useState(false);
  const [editingIng, setEditingIng] = useState<Ingredient | null>(null);
  const [ingForm, setIngForm] = useState<CreateIngredientDTO>({
    name: '',
    unit: 'กรัม',
    cost_per_unit: 0,
    type: 'RAW_MATERIAL',
    description: '',
  });

  // Menus state
  const [menus, setMenus] = useState<MenuItem[]>([]);
  const [loadingMenus, setLoadingMenus] = useState(false);
  const [searchMenu, setSearchMenu] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [isMenuModalOpen, setIsMenuModalOpen] = useState(false);
  const [editingMenu, setEditingMenu] = useState<MenuItem | null>(null);
  const [viewingRecipeMenu, setViewingRecipeMenu] = useState<MenuItem | null>(null);

  // Menu Form state (No price required)
  const [menuForm, setMenuForm] = useState<{
    name: string;
    category: string;
    description: string;
    recipe_instructions: string;
    ingredients: {
      ingredient_id: number;
      quantity: number;
      unit: string;
      notes: string;
    }[];
  }>({
    name: '',
    category: 'เบเกอรี่ / ของหวาน',
    description: '',
    recipe_instructions: '',
    ingredients: [],
  });

  // Feedback states
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  const fetchIngredients = async () => {
    try {
      setLoadingIngredients(true);
      const res = await ingredientsAPI.getAll();
      setIngredients(res.data);
    } catch (err: any) {
      console.error('Failed to fetch ingredients', err);
      setError(err.response?.data?.error || 'เกิดข้อผิดพลาดในการโหลดรายการวัตถุดิบ');
    } finally {
      setLoadingIngredients(false);
    }
  };

  const fetchMenus = async () => {
    try {
      setLoadingMenus(true);
      const res = await menusAPI.getAll();
      setMenus(res.data);
    } catch (err: any) {
      console.error('Failed to fetch menus', err);
      setError(err.response?.data?.error || 'เกิดข้อผิดพลาดในการโหลดรายการเมนูอาหาร');
    } finally {
      setLoadingMenus(false);
    }
  };

  useEffect(() => {
    fetchIngredients();
    fetchMenus();
  }, []);

  const showSuccess = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(null), 3500);
  };

  // --- Ingredient Handlers ---
  const handleOpenIngModal = (ing?: Ingredient) => {
    setError(null);
    if (ing) {
      setEditingIng(ing);
      setIngForm({
        name: ing.name,
        unit: ing.unit,
        cost_per_unit: 0,
        type: ing.type || 'RAW_MATERIAL',
        description: ing.description || '',
      });
    } else {
      setEditingIng(null);
      setIngForm({
        name: '',
        unit: 'กรัม',
        cost_per_unit: 0,
        type: 'RAW_MATERIAL',
        description: '',
      });
    }
    setIsIngModalOpen(true);
  };

  const handleSaveIngredient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ingForm.name.trim() || !ingForm.unit.trim()) {
      setError('กรุณาระบุชื่อวัตถุดิบและหน่วยนับ');
      return;
    }

    try {
      setActionLoading(true);
      setError(null);
      if (editingIng) {
        await ingredientsAPI.update(editingIng.id, ingForm);
        showSuccess('แก้ไขข้อมูลวัตถุดิบเรียบร้อยแล้ว');
      } else {
        await ingredientsAPI.create(ingForm);
        showSuccess('เพิ่มวัตถุดิบใหม่เข้าคลังเรียบร้อยแล้ว');
      }
      setIsIngModalOpen(false);
      fetchIngredients();
    } catch (err: any) {
      setError(err.response?.data?.error || 'เกิดข้อผิดพลาดในการบันทึกวัตถุดิบ');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteIngredient = async (id: number, name: string) => {
    if (!window.confirm(`ต้องการลบวัตถุดิบ "${name}" หรือไม่?`)) return;

    try {
      setActionLoading(true);
      setError(null);
      await ingredientsAPI.delete(id);
      showSuccess(`ลบวัตถุดิบ "${name}" เรียบร้อยแล้ว`);
      fetchIngredients();
    } catch (err: any) {
      setError(err.response?.data?.error || 'เกิดข้อผิดพลาดในการลบวัตถุดิบ (อาจมีเมนูที่ใช้วัตถุดิบนี้อยู่)');
    } finally {
      setActionLoading(false);
    }
  };

  // --- Menu Handlers ---
  const handleOpenMenuModal = (menu?: MenuItem) => {
    setError(null);
    if (menu) {
      setEditingMenu(menu);
      setMenuForm({
        name: menu.name,
        category: menu.category,
        description: menu.description || '',
        recipe_instructions: menu.recipe_instructions || '',
        ingredients: (menu.ingredients || []).map(i => ({
          ingredient_id: i.ingredient_id,
          quantity: Number(i.quantity),
          unit: i.unit,
          notes: i.notes || '',
        })),
      });
    } else {
      setEditingMenu(null);
      setMenuForm({
        name: '',
        category: 'เบเกอรี่ / ของหวาน',
        description: '',
        recipe_instructions: '',
        ingredients: [],
      });
    }
    setIsMenuModalOpen(true);
  };

  const handleAddIngredientRow = () => {
    if (ingredients.length === 0) {
      setError('กรุณาเพิ่มวัตถุดิบในคลังก่อนสร้างสูตรเมนู');
      return;
    }
    const rawMaterials = ingredients.filter(i => i.type === 'RAW_MATERIAL');
    if (rawMaterials.length === 0) {
      setError('ไม่มีวัตถุดิบ (RAW_MATERIAL) ในคลัง กรุณาเพิ่มวัตถุดิบก่อน');
      return;
    }
    const defaultIng = rawMaterials[0];
    setMenuForm(prev => ({
      ...prev,
      ingredients: [
        ...prev.ingredients,
        {
          ingredient_id: defaultIng.id,
          quantity: 100,
          unit: defaultIng.unit,
          notes: '',
        },
      ],
    }));
  };

  const handleUpdateIngredientRow = (
    index: number,
    field: 'ingredient_id' | 'quantity' | 'unit' | 'notes',
    value: any
  ) => {
    setMenuForm(prev => {
      const next = [...prev.ingredients];
      if (field === 'ingredient_id') {
        const selectedId = Number(value);
        const found = ingredients.find(i => i.id === selectedId);
        next[index] = {
          ...next[index],
          ingredient_id: selectedId,
          unit: found ? found.unit : next[index].unit,
        };
      } else {
        next[index] = { ...next[index], [field]: value };
      }
      return { ...prev, ingredients: next };
    });
  };

  const handleRemoveIngredientRow = (index: number) => {
    setMenuForm(prev => ({
      ...prev,
      ingredients: prev.ingredients.filter((_, i) => i !== index),
    }));
  };

  const handleSaveMenu = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!menuForm.name.trim() || !menuForm.category.trim()) {
      setError('กรุณาระบุชื่อเมนูและหมวดหมู่อาหาร');
      return;
    }

    try {
      setActionLoading(true);
      setError(null);
      const payload: CreateMenuDTO = {
        name: menuForm.name.trim(),
        category: menuForm.category.trim(),
        price: 0,
        description: menuForm.description.trim() || undefined,
        recipe_instructions: menuForm.recipe_instructions.trim() || undefined,
        ingredients: menuForm.ingredients.map(ing => ({
          ingredient_id: Number(ing.ingredient_id),
          quantity: Number(ing.quantity),
          unit: ing.unit.trim(),
          notes: ing.notes.trim() || undefined,
        })),
      };

      if (editingMenu) {
        await menusAPI.update(editingMenu.id, payload);
        showSuccess('แก้ไขเมนูและสูตรผสมเรียบร้อยแล้ว');
      } else {
        await menusAPI.create(payload);
        showSuccess('สร้างเมนูและบันทึกสูตรผสมเรียบร้อยแล้ว');
      }

      setIsMenuModalOpen(false);
      fetchMenus();
    } catch (err: any) {
      setError(err.response?.data?.error || 'เกิดข้อผิดพลาดในการบันทึกเมนู');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteMenu = async (id: number, name: string) => {
    if (!window.confirm(`ต้องการลบเมนู "${name}" หรือไม่?`)) return;

    try {
      setActionLoading(true);
      setError(null);
      await menusAPI.delete(id);
      showSuccess(`ลบเมนู "${name}" เรียบร้อยแล้ว`);
      fetchMenus();
    } catch (err: any) {
      setError(err.response?.data?.error || 'เกิดข้อผิดพลาดในการลบเมนู');
    } finally {
      setActionLoading(false);
    }
  };

  // Filtered Lists
  const filteredIngredients = useMemo(() => {
    return ingredients.filter(i =>
      i.name.toLowerCase().includes(searchIngredient.toLowerCase()) ||
      (i.description && i.description.toLowerCase().includes(searchIngredient.toLowerCase()))
    );
  }, [ingredients, searchIngredient]);

  const categories = useMemo(() => {
    const set = new Set(menus.map(m => m.category).filter(Boolean));
    return ['ALL', ...Array.from(set)];
  }, [menus]);

  const filteredMenus = useMemo(() => {
    return menus.filter(m => {
      const matchSearch =
        m.name.toLowerCase().includes(searchMenu.toLowerCase()) ||
        (m.description && m.description.toLowerCase().includes(searchMenu.toLowerCase())) ||
        (m.recipe_instructions && m.recipe_instructions.toLowerCase().includes(searchMenu.toLowerCase()));
      const matchCat = categoryFilter === 'ALL' || m.category === categoryFilter;
      return matchSearch && matchCat;
    });
  }, [menus, searchMenu, categoryFilter]);

  // Common Unit Quick Chips
  const commonUnits = ['กรัม', 'มิลลิลิตร', 'กิโลกรัม', 'ลิตร', 'ฟอง', 'ช้อนโต๊ะ', 'ช้อนชา', 'ชิ้น', 'แพ็ค'];
  const commonCategories = ['เบเกอรี่ / ของหวาน', 'อาหารจานหลัก', 'อาหารทานเล่น', 'เครื่องดื่ม', 'ซอส / เครื่องปรุง'];

  return (
    <Layout>
      <div className="page-header" style={{ alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18 8h1a4 4 0 0 1 0 8h-1" />
              <path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z" />
              <line x1="6" y1="1" x2="6" y2="4" />
              <line x1="10" y1="1" x2="10" y2="4" />
              <line x1="14" y1="1" x2="14" y2="4" />
            </svg>
            Recipe
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', marginTop: '0.25rem' }}>
            เพิ่มวัตถุดิบเข้าฐานข้อมูล สร้างเมนูอาหาร ผูกส่วนผสม และใส่สูตรผสม
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem' }}>
          {activeTab === 'menus' ? (
            <button
              className="btn btn-primary"
              onClick={() => handleOpenMenuModal()}
              style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', boxShadow: '0 4px 12px rgba(99, 102, 241, 0.3)' }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              สร้างเมนูใหม่
            </button>
          ) : (
            <button
              className="btn btn-primary"
              onClick={() => handleOpenIngModal()}
              style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', boxShadow: '0 4px 12px rgba(99, 102, 241, 0.3)' }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              เพิ่มวัตถุดิบเข้าคลัง
            </button>
          )}
        </div>
      </div>

      {/* Tab Navigation */}
      <div style={{ display: 'flex', gap: '0.5rem', borderBottom: '1px solid var(--border-color)', marginBottom: '1.5rem' }}>
        <button
          onClick={() => { setActiveTab('menus'); setError(null); }}
          style={{
            padding: '0.75rem 1.25rem',
            background: 'none',
            border: 'none',
            borderBottom: activeTab === 'menus' ? '3px solid var(--primary)' : '3px solid transparent',
            color: activeTab === 'menus' ? 'var(--primary)' : 'var(--text-secondary)',
            fontWeight: activeTab === 'menus' ? 600 : 500,
            fontSize: '0.9375rem',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            transition: 'all 0.2s ease',
          }}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2" />
            <path d="M7 2v20" />
            <path d="M21 15V2v0a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7" />
          </svg>
          เมนูอาหาร & สูตรผสม ({menus.length})
        </button>

        <button
          onClick={() => { setActiveTab('ingredients'); setError(null); }}
          style={{
            padding: '0.75rem 1.25rem',
            background: 'none',
            border: 'none',
            borderBottom: activeTab === 'ingredients' ? '3px solid var(--primary)' : '3px solid transparent',
            color: activeTab === 'ingredients' ? 'var(--primary)' : 'var(--text-secondary)',
            fontWeight: activeTab === 'ingredients' ? 600 : 500,
            fontSize: '0.9375rem',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            transition: 'all 0.2s ease',
          }}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
            <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
            <line x1="12" y1="22.08" x2="12" y2="12" />
          </svg>
          รายการวัตถุดิบในสูตรวัตถุดิบ ({ingredients.length})
        </button>
      </div>

      {/* Notifications */}
      {error && (
        <div className="alert alert-error" style={{ marginBottom: '1.25rem' }}>
          {error}
        </div>
      )}
      {successMsg && (
        <div className="alert alert-success" style={{ marginBottom: '1.25rem' }}>
          {successMsg}
        </div>
      )}

      {/* TAB 1: MENUS & RECIPES */}
      {activeTab === 'menus' && (
        <div>
          {/* Filter / Search Bar */}
          <div className="card" style={{ padding: '1rem', marginBottom: '1.5rem', display: 'flex', flexWrap: 'wrap', gap: '1rem', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', gap: '0.75rem', flex: 1, minWidth: '280px' }}>
              <input
                type="text"
                className="form-input"
                placeholder="ค้นหาชื่อเมนู, หมวดหมู่, หรือส่วนผสม..."
                value={searchMenu}
                onChange={e => setSearchMenu(e.target.value)}
                style={{ flex: 1 }}
              />
              <select
                className="form-select"
                value={categoryFilter}
                onChange={e => setCategoryFilter(e.target.value)}
                style={{ width: '180px' }}
              >
                {categories.map(cat => (
                  <option key={cat} value={cat}>
                    {cat === 'ALL' ? 'ทุกหมวดหมู่' : cat}
                  </option>
                ))}
              </select>
            </div>

            <div style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>
              พบ <strong>{filteredMenus.length}</strong> เมนู
            </div>
          </div>

          {/* Menus Grid */}
          {loadingMenus ? (
            <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-secondary)' }}>
              กำลังโหลดข้อมูลเมนูอาหาร...
            </div>
          ) : filteredMenus.length === 0 ? (
            <div className="card" style={{ padding: '3rem', textAlign: 'center' }}>
              <p style={{ color: 'var(--text-secondary)', fontSize: '1rem', marginBottom: '1rem' }}>
                {searchMenu || categoryFilter !== 'ALL'
                  ? 'ไม่พบเมนูที่ตรงกับเงื่อนไขการค้นหา'
                  : 'ยังไม่มีเมนูอาหารในระบบ เริ่มต้นสร้างเมนูอาหารและสูตรผสมแรกของคุณได้ทันที'}
              </p>
              <button className="btn btn-primary" onClick={() => handleOpenMenuModal()}>
                + สร้างเมนูแรก
              </button>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '1.25rem' }}>
              {filteredMenus.map(menu => (
                <div
                  key={menu.id}
                  className="card"
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    transition: 'transform 0.2s ease, box-shadow 0.2s ease',
                    border: '1px solid var(--border-color)',
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem', marginBottom: '0.75rem' }}>
                      <span className="badge badge-primary" style={{ fontSize: '0.75rem' }}>
                        {menu.category}
                      </span>
                    </div>

                    <h3 style={{ fontSize: '1.125rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '0.5rem' }}>
                      {menu.name}
                    </h3>

                    {menu.description && (
                      <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', marginBottom: '1rem', lineHeight: '1.4' }}>
                        {menu.description}
                      </p>
                    )}

                    {/* Recipe summary pill */}
                    <div style={{
                      backgroundColor: 'var(--bg-primary)',
                      padding: '0.625rem 0.75rem',
                      borderRadius: '0.5rem',
                      marginBottom: '1rem',
                      fontSize: '0.8125rem',
                      border: '1px solid var(--border-color)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                    }}>
                      <span style={{ color: 'var(--text-secondary)' }}>วัตถุดิบในสูตร:</span>
                      <span style={{ fontWeight: 600, color: 'var(--primary)' }}>
                        {menu.ingredients?.length || 0} รายการ
                      </span>
                    </div>
                  </div>

                  {/* Action buttons */}
                  <div style={{ display: 'flex', gap: '0.5rem', borderTop: '1px solid var(--border-color)', paddingTop: '0.875rem' }}>
                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={() => setViewingRecipeMenu(menu)}
                      style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.375rem' }}
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                      ดูสูตรผสม
                    </button>

                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={() => handleOpenMenuModal(menu)}
                      title="แก้ไขเมนู"
                      style={{ padding: '0.375rem 0.625rem' }}
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z" />
                      </svg>
                    </button>

                    <button
                      className="btn btn-danger btn-sm"
                      onClick={() => handleDeleteMenu(menu.id, menu.name)}
                      title="ลบเมนู"
                      style={{ padding: '0.375rem 0.625rem' }}
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <polyline points="3 6 5 6 21 6" />
                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                      </svg>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: INGREDIENTS INVENTORY */}
      {activeTab === 'ingredients' && (
        <div>
          {/* Search bar */}
          <div className="card" style={{ padding: '1rem', marginBottom: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
            <div style={{ flex: 1, minWidth: '260px' }}>
              <input
                type="text"
                className="form-input"
                placeholder="ค้นหาชื่อวัตถุดิบ หรือรายละเอียด..."
                value={searchIngredient}
                onChange={e => setSearchIngredient(e.target.value)}
              />
            </div>
            <div style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>
              มีวัตถุดิบทั้งหมด <strong>{filteredIngredients.length}</strong> ชนิดในฐานข้อมูล
            </div>
          </div>

          {/* Ingredients Table */}
          <div className="card" style={{ padding: '0', overflow: 'hidden' }}>
            {loadingIngredients ? (
              <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-secondary)' }}>
                กำลังโหลดรายการวัตถุดิบ...
              </div>
            ) : filteredIngredients.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-secondary)' }}>
                {searchIngredient ? 'ไม่พบวัตถุดิบที่ค้นหา' : 'ยังไม่มีวัตถุดิบในฐานข้อมูล'}
              </div>
            ) : (
              <div className="table-responsive">
                <table className="table">
                  <thead>
                    <tr>
                      <th style={{ width: '60px' }}>#</th>
                      <th>ชื่อวัตถุดิบ</th>
                      <th>ประเภท</th>
                      <th>หน่วยนับ</th>
                      <th>คำอธิบาย / รายละเอียด</th>
                      <th style={{ textAlign: 'right', width: '120px' }}>จัดการ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredIngredients.map((ing, idx) => (
                      <tr key={ing.id}>
                        <td style={{ color: 'var(--text-tertiary)', fontSize: '0.8125rem' }}>{idx + 1}</td>
                        <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{ing.name}</td>
                        <td>
                          <span className={`badge ${ing.type === 'PACKAGE' ? 'badge-warning' : 'badge-success'}`} style={{ fontSize: '0.75rem' }}>
                            {ing.type === 'PACKAGE' ? 'บรรจุภัณฑ์' : 'วัตถุดิบ'}
                          </span>
                        </td>
                        <td>
                          <span className="badge badge-secondary">{ing.unit}</span>
                        </td>
                        <td style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>
                          {ing.description || '-'}
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <div style={{ display: 'inline-flex', gap: '0.375rem' }}>
                            <button
                              className="btn btn-secondary btn-sm"
                              onClick={() => handleOpenIngModal(ing)}
                              title="แก้ไข"
                              style={{ padding: '0.25rem 0.5rem' }}
                            >
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z" />
                              </svg>
                            </button>
                            <button
                              className="btn btn-danger btn-sm"
                              onClick={() => handleDeleteIngredient(ing.id, ing.name)}
                              title="ลบ"
                              style={{ padding: '0.25rem 0.5rem' }}
                            >
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <polyline points="3 6 5 6 21 6" />
                                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                              </svg>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* POPUP MODAL: ADD / EDIT INGREDIENT */}
      {isIngModalOpen && (
        <div className="modal-backdrop" onClick={() => setIsIngModalOpen(false)}>
          <div className="modal" style={{ maxWidth: '480px' }} onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">
                {editingIng ? 'แก้ไขวัตถุดิบ' : 'เพิ่มวัตถุดิบใหม่เข้าคลัง'}
              </h2>
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => setIsIngModalOpen(false)}
                style={{ padding: '0.25rem 0.5rem', borderRadius: '0.375rem' }}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveIngredient}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">ชื่อวัตถุดิบ <span style={{ color: 'var(--danger)' }}>*</span></label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="เช่น แป้งสาลี, น้ำตาลทราย, ผงโกโก้, นมสด"
                    value={ingForm.name}
                    onChange={e => setIngForm({ ...ingForm, name: e.target.value })}
                    required
                    autoFocus
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">หน่วยนับ <span style={{ color: 'var(--danger)' }}>*</span></label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="เช่น กรัม, มิลลิลิตร, ฟอง, ชิ้น"
                    value={ingForm.unit}
                    onChange={e => setIngForm({ ...ingForm, unit: e.target.value })}
                    required
                  />
                  {/* Quick Select Chips */}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.375rem', marginTop: '0.5rem' }}>
                    {commonUnits.map(u => (
                      <button
                        key={u}
                        type="button"
                        onClick={() => setIngForm({ ...ingForm, unit: u })}
                        style={{
                          background: ingForm.unit === u ? 'var(--primary-light)' : 'var(--bg-primary)',
                          border: ingForm.unit === u ? '1px solid var(--primary)' : '1px solid var(--border-color)',
                          color: ingForm.unit === u ? 'var(--primary)' : 'var(--text-secondary)',
                          borderRadius: '0.375rem',
                          padding: '0.2rem 0.5rem',
                          fontSize: '0.75rem',
                          cursor: 'pointer',
                        }}
                      >
                        {u}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">รายละเอียด / หมายเหตุ (ถ้ามี)</label>
                  <textarea
                    className="form-input"
                    rows={2}
                    placeholder="เช่น แบรนด์, เบอร์, วิธีการจัดเก็บ หรือข้อมูลเพิ่มเติม"
                    value={ingForm.description}
                    onChange={e => setIngForm({ ...ingForm, description: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">ประเภท <span style={{ color: 'var(--danger)' }}>*</span></label>
                  <select
                    className="form-select"
                    value={ingForm.type || 'RAW_MATERIAL'}
                    onChange={e => setIngForm({ ...ingForm, type: e.target.value as 'RAW_MATERIAL' | 'PACKAGE' })}
                  >
                    <option value="RAW_MATERIAL">วัตถุดิบ</option>
                    <option value="PACKAGE">บรรจุภัณฑ์ / แพ็คเกจ</option>
                  </select>
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setIsIngModalOpen(false)}>
                  ยกเลิก
                </button>
                <button type="submit" className="btn btn-primary" disabled={actionLoading}>
                  {actionLoading ? 'กำลังบันทึก...' : 'บันทึกวัตถุดิบ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* POPUP MODAL: CREATE / EDIT MENU & RECIPE (No Price) */}
      {isMenuModalOpen && (
        <div className="modal-backdrop" onClick={() => setIsMenuModalOpen(false)}>
          <div
            className="modal"
            style={{ maxWidth: '820px' }}
            onClick={e => e.stopPropagation()}
          >
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--primary)" strokeWidth="2">
                  <path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2" />
                  <path d="M7 2v20" />
                  <path d="M21 15V2v0a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7" />
                </svg>
                <h2 className="modal-title">
                  {editingMenu ? 'แก้ไขเมนู & สูตรผสม' : 'สร้างเมนูอาหารใหม่ & กำหนดสูตรผสม'}
                </h2>
              </div>
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => setIsMenuModalOpen(false)}
                style={{ padding: '0.25rem 0.5rem', borderRadius: '0.375rem' }}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveMenu} style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
              <div className="modal-body">
                {/* Basic info: Menu name & category */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1rem', marginBottom: '1rem' }}>
                  <div className="form-group">
                    <label className="form-label">ชื่อเมนู <span style={{ color: 'var(--danger)' }}>*</span></label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="เช่น เค้กช็อกโกแลตหน้านิ่ม, ลาเต้ร้อน"
                      value={menuForm.name}
                      onChange={e => setMenuForm({ ...menuForm, name: e.target.value })}
                      required
                      autoFocus
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">หมวดหมู่อาหาร <span style={{ color: 'var(--danger)' }}>*</span></label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="เลือกหรือพิมพ์หมวดหมู่"
                      value={menuForm.category}
                      onChange={e => setMenuForm({ ...menuForm, category: e.target.value })}
                      required
                    />
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.375rem', marginTop: '0.375rem' }}>
                      {commonCategories.map(c => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setMenuForm({ ...menuForm, category: c })}
                          style={{
                            background: menuForm.category === c ? 'var(--primary-light)' : 'var(--bg-primary)',
                            border: menuForm.category === c ? '1px solid var(--primary)' : '1px solid var(--border-color)',
                            color: menuForm.category === c ? 'var(--primary)' : 'var(--text-secondary)',
                            borderRadius: '0.375rem',
                            padding: '0.15rem 0.45rem',
                            fontSize: '0.75rem',
                            cursor: 'pointer',
                          }}
                        >
                          {c}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="form-group" style={{ marginBottom: '1.25rem' }}>
                  <label className="form-label">คำอธิบายเมนู</label>
                  <textarea
                    className="form-input"
                    rows={2}
                    placeholder="คำอธิบายสั้นๆ เกี่ยวกับเมนู จุดเด่น รสชาติ หรือรายละเอียดเบื้องต้น"
                    value={menuForm.description}
                    onChange={e => setMenuForm({ ...menuForm, description: e.target.value })}
                  />
                </div>

                {/* Section: Recipe Ingredients */}
                <div style={{
                  border: '1px solid var(--border-color)',
                  borderRadius: '0.75rem',
                  padding: '1.25rem',
                  marginBottom: '1.25rem',
                  backgroundColor: 'var(--bg-primary)',
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                    <div>
                      <h4 style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text-primary)', margin: 0 }}>
                        วัตถุดิบในสูตร ({menuForm.ingredients.length} รายการ)
                      </h4>
                      <p style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)', marginTop: '0.2rem', marginBottom: 0 }}>
                        เลือกวัตถุดิบจากฐานข้อมูลและระบุปริมาณที่ต้องใช้
                      </p>
                    </div>

                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={handleAddIngredientRow}
                      style={{ display: 'flex', alignItems: 'center', gap: '0.375rem' }}
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <line x1="12" y1="5" x2="12" y2="19" />
                        <line x1="5" y1="12" x2="19" y2="12" />
                      </svg>
                      + เพิ่มวัตถุดิบ
                    </button>
                  </div>

                  {menuForm.ingredients.length === 0 ? (
                    <div style={{
                      textAlign: 'center',
                      padding: '1.5rem',
                      color: 'var(--text-tertiary)',
                      border: '1px dashed var(--border-color)',
                      borderRadius: '0.5rem',
                      fontSize: '0.875rem',
                    }}>
                      ยังไม่ได้เพิ่มวัตถุดิบในสูตรนี้ กดปุ่ม "+ เพิ่มวัตถุดิบ" เพื่อเลือกวัตถุดิบจากคลัง
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.625rem' }}>
                      {menuForm.ingredients.map((row, idx) => (
                        <div
                          key={idx}
                          style={{
                            display: 'grid',
                            gridTemplateColumns: '2fr 1fr 1fr 2fr auto',
                            gap: '0.5rem',
                            alignItems: 'center',
                            backgroundColor: 'var(--bg-secondary)',
                            padding: '0.625rem 0.75rem',
                            borderRadius: '0.5rem',
                            border: '1px solid var(--border-color)',
                          }}
                        >
                          {/* Ingredient dropdown */}
                          <div>
                            <select
                              className="form-select"
                              style={{ fontSize: '0.875rem', padding: '0.4rem 0.6rem' }}
                              value={row.ingredient_id}
                              onChange={e => handleUpdateIngredientRow(idx, 'ingredient_id', e.target.value)}
                            >
                              {ingredients.filter(ing => ing.type === 'RAW_MATERIAL').map(ing => (
                                <option key={ing.id} value={ing.id}>
                                  {ing.name} ({ing.unit})
                                </option>
                              ))}
                            </select>
                          </div>

                          {/* Quantity */}
                          <div>
                            <input
                              type="number"
                              step="any"
                              min="0"
                              className="form-input"
                              style={{ fontSize: '0.875rem', padding: '0.4rem 0.6rem' }}
                              placeholder="ปริมาณ"
                              value={row.quantity}
                              onChange={e => handleUpdateIngredientRow(idx, 'quantity', parseFloat(e.target.value) || 0)}
                              required
                            />
                          </div>

                          {/* Unit */}
                          <div>
                            <input
                              type="text"
                              className="form-input"
                              style={{ fontSize: '0.875rem', padding: '0.4rem 0.6rem' }}
                              placeholder="หน่วย"
                              value={row.unit}
                              onChange={e => handleUpdateIngredientRow(idx, 'unit', e.target.value)}
                              required
                            />
                          </div>

                          {/* Notes */}
                          <div>
                            <input
                              type="text"
                              className="form-input"
                              style={{ fontSize: '0.875rem', padding: '0.4rem 0.6rem' }}
                              placeholder="หมายเหตุ (เช่น อุณหภูมิห้อง, ร่อนละเอียด)"
                              value={row.notes}
                              onChange={e => handleUpdateIngredientRow(idx, 'notes', e.target.value)}
                            />
                          </div>

                          {/* Remove button */}
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            style={{ padding: '0.35rem 0.5rem' }}
                            onClick={() => handleRemoveIngredientRow(idx)}
                            title="ลบแถวนี้"
                          >
                            ✕
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Section: Recipe Instructions (สูตรผสม / ขั้นตอนการทำ) */}
                <div className="form-group">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.375rem' }}>
                    <label className="form-label" style={{ marginBottom: 0 }}>
                      สูตรผสม & วิธีทำอย่างละเอียด (Recipe Instructions)
                    </label>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)' }}>
                      ใส่ขั้นตอน วิธีผสม อุณหภูมิ เวลา หรือเคล็ดลับ
                    </span>
                  </div>
                  <textarea
                    className="form-input"
                    rows={6}
                    placeholder={'1. เตรียมส่วนผสมและวอร์มเตาอบ...\n2. ผสมของเหลว...\n3. ร่อนแป้งและตะล่อมจนเข้ากัน...\n4. อบที่อุณหภูมิ 175°C นาน 20 นาที'}
                    value={menuForm.recipe_instructions}
                    onChange={e => setMenuForm({ ...menuForm, recipe_instructions: e.target.value })}
                    style={{ fontFamily: 'inherit', lineHeight: '1.5' }}
                  />
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setIsMenuModalOpen(false)}>
                  ยกเลิก
                </button>
                <button type="submit" className="btn btn-primary" disabled={actionLoading}>
                  {actionLoading ? 'กำลังบันทึก...' : 'บันทึกเมนูและสูตรผสม'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* POPUP MODAL: VIEW RECIPE DETAILS */}
      {viewingRecipeMenu && (
        <div className="modal-backdrop" onClick={() => setViewingRecipeMenu(null)}>
          <div className="modal" style={{ maxWidth: '680px' }} onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <span className="badge badge-primary" style={{ fontSize: '0.75rem', marginBottom: '0.25rem', display: 'inline-block' }}>
                  {viewingRecipeMenu.category}
                </span>
                <h2 className="modal-title" style={{ fontSize: '1.375rem' }}>
                  {viewingRecipeMenu.name}
                </h2>
              </div>
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => setViewingRecipeMenu(null)}
                style={{ padding: '0.25rem 0.5rem', borderRadius: '0.375rem' }}
              >
                ✕
              </button>
            </div>

            <div className="modal-body">
              {viewingRecipeMenu.description && (
                <div style={{ marginBottom: '1.25rem', color: 'var(--text-secondary)', fontSize: '0.9375rem', fontStyle: 'italic' }}>
                  "{viewingRecipeMenu.description}"
                </div>
              )}

              {/* Ingredients List */}
              <div style={{ marginBottom: '1.5rem' }}>
                <h4 style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="12" cy="12" r="10" />
                    <polyline points="12 6 12 12 16 14" />
                  </svg>
                  รายการวัตถุดิบในสูตร ({viewingRecipeMenu.ingredients?.length || 0} รายการ)
                </h4>

                {(!viewingRecipeMenu.ingredients || viewingRecipeMenu.ingredients.length === 0) ? (
                  <div style={{ color: 'var(--text-tertiary)', fontSize: '0.875rem' }}>
                    ไม่มีรายการวัตถุดิบที่บันทึกไว้ในสูตรนี้
                  </div>
                ) : (
                  <div style={{ border: '1px solid var(--border-color)', borderRadius: '0.5rem', overflow: 'hidden' }}>
                    <table className="table" style={{ margin: 0 }}>
                      <thead>
                        <tr>
                          <th>วัตถุดิบ</th>
                          <th style={{ textAlign: 'right' }}>ปริมาณ</th>
                          <th>หมายเหตุ</th>
                        </tr>
                      </thead>
                      <tbody>
                        {viewingRecipeMenu.ingredients.map((ing, idx) => (
                          <tr key={idx}>
                            <td style={{ fontWeight: 500, color: 'var(--text-primary)' }}>
                              {ing.ingredient_name || `วัตถุดิบ #${ing.ingredient_id}`}
                            </td>
                            <td style={{ textAlign: 'right', fontWeight: 600, color: 'var(--primary)' }}>
                              {Number(ing.quantity).toLocaleString()} {ing.unit}
                            </td>
                            <td style={{ color: 'var(--text-secondary)', fontSize: '0.8125rem' }}>
                              {ing.notes || '-'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Recipe instructions */}
              <div>
                <h4 style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                    <polyline points="14 2 14 8 20 8" />
                    <line x1="16" y1="13" x2="8" y2="13" />
                    <line x1="16" y1="17" x2="8" y2="17" />
                    <polyline points="10 9 9 9 8 9" />
                  </svg>
                  สูตรผสม & วิธีทำ (Recipe Instructions)
                </h4>

                {viewingRecipeMenu.recipe_instructions ? (
                  <div style={{
                    backgroundColor: 'var(--bg-primary)',
                    padding: '1.25rem',
                    borderRadius: '0.5rem',
                    border: '1px solid var(--border-color)',
                    whiteSpace: 'pre-line',
                    lineHeight: '1.6',
                    fontSize: '0.9375rem',
                    color: 'var(--text-primary)',
                  }}>
                    {viewingRecipeMenu.recipe_instructions}
                  </div>
                ) : (
                  <div style={{ color: 'var(--text-tertiary)', fontSize: '0.875rem' }}>
                    ยังไม่มีการระบุขั้นตอนสูตรผสม
                  </div>
                )}
              </div>
            </div>

            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  const target = viewingRecipeMenu;
                  setViewingRecipeMenu(null);
                  handleOpenMenuModal(target);
                }}
              >
                แก้ไขสูตรนี้
              </button>
              <button type="button" className="btn btn-primary" onClick={() => setViewingRecipeMenu(null)}>
                ปิดหน้าต่าง
              </button>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
};
