import { useState, useEffect, useMemo } from 'react';
import { inventoryAPI, ingredientsAPI } from '../services/api';
import type {
  Ingredient,
  PackageItem,
  InventoryCategory,
  CreateIngredientDTO,
  CreatePackageDTO,
  UpdateIngredientDTO,
  UpdatePackageDTO,
} from '../types';
import { Layout } from '../components/Layout';

interface ItemFormData {
  code: string;
  name: string;
  unit: string;
  stock_quantity: string;
  min_stock: string;
  expiry_alert_days: string;
  expiry_date: string;
  description: string;
}

interface CategoryFormData {
  label: string;
  prefix_code: string;
  description: string;
}

const DEFAULT_CATEGORIES: InventoryCategory[] = [
  {
    id: 1,
    key: 'RAW_MATERIAL',
    label: 'Raw Materials',
    prefix_code: 'RM',
    description: 'Ingredients and raw materials for production',
    is_system: true,
    created_at: new Date().toISOString(),
  },
  {
    id: 2,
    key: 'PACKAGE',
    label: 'Packaging',
    prefix_code: 'PK',
    description: 'Boxes, containers, and packaging supplies',
    is_system: true,
    created_at: new Date().toISOString(),
  },
];

export const Inventory = () => {
  const [categories, setCategories] = useState<InventoryCategory[]>(DEFAULT_CATEGORIES);
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [packages, setPackages] = useState<PackageItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [activeTab, setActiveTab] = useState<string>('RAW_MATERIAL');

  // Main Table Search Query
  const [tableSearchQuery, setTableSearchQuery] = useState('');

  // Stock / Expiry Filter Toggle
  const [stockFilter, setStockFilter] = useState<'all' | 'low_stock' | 'expiring_soon'>('all');

  // Main Table Pagination & Rows Per Page State
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);

  // Reset to page 1 when active tab, search query, or filter changes
  useEffect(() => {
    setCurrentPage(1);
  }, [activeTab, tableSearchQuery, stockFilter]);

  // Inline Stock Quick Edit
  const [inlineEditingId, setInlineEditingId] = useState<number | null>(null);
  const [inlineEditQuantity, setInlineEditQuantity] = useState('');

  // 1. Dedicated Restock Modal State (Restock new batch)
  const [showRestockModal, setShowRestockModal] = useState(false);
  const [restockType, setRestockType] = useState<string>('RAW_MATERIAL');
  const [restockSearchQuery, setRestockSearchQuery] = useState('');
  const [restockItemId, setRestockItemId] = useState<number | ''>('');
  const [restockQuantity, setRestockQuantity] = useState<string>('');
  const [restockExpiryDate, setRestockExpiryDate] = useState<string>('');
  const [restockLoading, setRestockLoading] = useState(false);

  // 2. Dedicated Add New Item Modal State
  const [showAddModal, setShowAddModal] = useState(false);
  const [addType, setAddType] = useState<string>('RAW_MATERIAL');
  const [addForm, setAddForm] = useState<ItemFormData>({
    code: '',
    name: '',
    unit: '',
    stock_quantity: '',
    expiry_date: '',
    description: '',
  });
  const [addLoading, setAddLoading] = useState(false);

  // 3. Edit Modal State
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingItem, setEditingItem] = useState<{ id: number; type: string } | null>(null);
  const [editForm, setEditForm] = useState<ItemFormData>({
    code: '',
    name: '',
    unit: '',
    stock_quantity: '',
    expiry_date: '',
    description: '',
  });
  const [editLoading, setEditLoading] = useState(false);

  // 4. Delete Modal State
  const [deletingItem, setDeletingItem] = useState<{ id: number; name: string; type: string } | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  // 5. Category Management Modal State
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [categoryToDelete, setCategoryToDelete] = useState<InventoryCategory | null>(null);
  const [categoryForm, setCategoryForm] = useState<CategoryFormData>({
    label: '',
    prefix_code: '',
    description: '',
  });
  const [categoryLoading, setCategoryLoading] = useState(false);
  const [deletingCatId, setDeletingCatId] = useState<number | null>(null);

  // 6. Settings Modal State
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [tempLowStockQty, setTempLowStockQty] = useState('');
  const [tempExpiryAlertDays, setTempExpiryAlertDays] = useState('');

  // 7. Item-specific Alert Settings Modal
  const [showItemSettingsModal, setShowItemSettingsModal] = useState(false);
  const [editingItemSettings, setEditingItemSettings] = useState<{ id: number; name: string; type: string } | null>(null);
  const [itemMinStock, setItemMinStock] = useState('');
  const [itemExpiryAlertDays, setItemExpiryAlertDays] = useState('');
  const [itemSettingsLoading, setItemSettingsLoading] = useState(false);

  const fetchData = async () => {
    try {
      const [catRes, stockRes, pkgRes] = await Promise.all([
        inventoryAPI.getCategories().catch(() => ({ data: DEFAULT_CATEGORIES })),
        inventoryAPI.getStock(),
        inventoryAPI.getPackages(),
      ]);

      if (catRes.data && catRes.data.length > 0) {
        setCategories(catRes.data);
      } else {
        setCategories(DEFAULT_CATEGORIES);
      }
      setIngredients(stockRes.data);
      setPackages(pkgRes.data);
    } catch (err) {
      setError('Failed to load inventory data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const showSuccessMsg = (msg: string) => {
    setSuccess(msg);
    setTimeout(() => setSuccess(''), 3500);
  };

  const showErrorMsg = (msg: string) => {
    setError(msg);
    setTimeout(() => setError(''), 5000);
  };

  // Current active category object
  const currentCategory = useMemo(() => {
    const found = categories.find(c => c.key === activeTab);
    if (found) return found;
    if (activeTab === 'PACKAGE') {
      return { id: 2, key: 'PACKAGE', label: 'Packaging', prefix_code: 'PK', is_system: true, created_at: '' };
    }
    return { id: 1, key: 'RAW_MATERIAL', label: 'Raw Materials', prefix_code: 'RM', is_system: true, created_at: '' };
  }, [categories, activeTab]);

  // Helper to get item list for any category key
  const getItemsForCategory = (categoryKey: string) => {
    if (categoryKey === 'PACKAGE') {
      return packages;
    }
    if (categoryKey === 'RAW_MATERIAL') {
      return ingredients.filter(i => !i.type || i.type === 'RAW_MATERIAL');
    }
    return ingredients.filter(i => i.type === categoryKey);
  };

  // Inline Stock editing handlers
  const handleInlineEditClick = (id: number, currentQty: number) => {
    setInlineEditingId(id);
    setInlineEditQuantity(currentQty.toString());
  };

  const handleSaveInlineStock = async (id: number) => {
    const quantity = parseFloat(inlineEditQuantity);
    if (isNaN(quantity)) {
      showErrorMsg('Please specify a valid quantity');
      return;
    }

    try {
      if (activeTab === 'PACKAGE') {
        await inventoryAPI.updatePackageStock(id, quantity);
      } else {
        await inventoryAPI.updateStock(id, quantity);
      }
      setInlineEditingId(null);
      fetchData();
      showSuccessMsg('Stock quantity updated successfully');
    } catch (err) {
      showErrorMsg('Failed to update stock quantity');
    }
  };

  // Open Restock Modal (Button 1: Restock Item)
  const openRestockModal = () => {
    setError('');
    setRestockType(activeTab);
    setRestockSearchQuery('');
    const targetList = getItemsForCategory(activeTab);
    if (targetList.length > 0) {
      setRestockItemId(targetList[0].id);
    } else {
      setRestockItemId('');
    }
    setRestockQuantity('');
    setRestockExpiryDate('');
    setShowRestockModal(true);
  };

  // Category in Restock Modal
  const restockCategory = useMemo(() => {
    return categories.find(c => c.key === restockType) || currentCategory;
  }, [categories, restockType, currentCategory]);

  // List of items in current restock category
  const restockList = useMemo(() => {
    return getItemsForCategory(restockType);
  }, [restockType, ingredients, packages]);

  const prefixCode = restockCategory.prefix_code || 'ITEM';

  // Filtered items in Restock Modal based on search query (by code or name)
  const filteredRestockList = useMemo(() => {
    if (!restockSearchQuery.trim()) return restockList;
    const q = restockSearchQuery.toLowerCase().trim();
    return restockList.filter(item => {
      const displayCode = (item.code || `${prefixCode}-${String(item.id).padStart(4, '0')}`).toLowerCase();
      const name = (item.name || '').toLowerCase();
      return displayCode.includes(q) || name.includes(q);
    });
  }, [restockList, restockSearchQuery, prefixCode]);

  // Selected item object for Restock preview
  const currentRestockItem = restockList.find(i => i.id === restockItemId);

  // Handle Category Change in Restock Modal
  const handleRestockTypeChange = (type: string) => {
    setRestockType(type);
    setRestockSearchQuery('');
    const targetList = getItemsForCategory(type);
    if (targetList.length > 0) {
      setRestockItemId(targetList[0].id);
    } else {
      setRestockItemId('');
    }
  };

  // Handle Search Input in Restock Modal
  const handleRestockSearchChange = (query: string) => {
    setRestockSearchQuery(query);
    const q = query.toLowerCase().trim();
    if (q) {
      const matches = restockList.filter(item => {
        const displayCode = (item.code || `${prefixCode}-${String(item.id).padStart(4, '0')}`).toLowerCase();
        const name = (item.name || '').toLowerCase();
        return displayCode.includes(q) || name.includes(q);
      });
      if (matches.length > 0) {
        if (!matches.some(m => m.id === restockItemId)) {
          setRestockItemId(matches[0].id);
        }
      }
    }
  };

  // Submit Restock
  const handleRestockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restockItemId) {
      showErrorMsg('Please select an item to restock');
      return;
    }
    const qty = parseFloat(restockQuantity);
    if (isNaN(qty) || qty <= 0) {
      showErrorMsg('Please specify a valid restock quantity (> 0)');
      return;
    }

    setRestockLoading(true);
    setError('');
    try {
      await inventoryAPI.restock({
        type: restockType,
        id: Number(restockItemId),
        add_quantity: qty,
        expiry_date: restockExpiryDate.trim() || undefined,
      });

      setShowRestockModal(false);
      fetchData();
      const itemName = currentRestockItem ? currentRestockItem.name : 'Item';
      const itemUnit = currentRestockItem ? currentRestockItem.unit : '';
      showSuccessMsg(`Restocked "${itemName}" +${qty.toLocaleString()} ${itemUnit} successfully`);
    } catch (err: any) {
      showErrorMsg(err.response?.data?.error || 'Failed to restock item');
    } finally {
      setRestockLoading(false);
    }
  };

  // Open Add Modal (Button 2: Add New Item)
  const openAddModal = () => {
    setError('');
    setAddType(activeTab);
    setAddForm({
      code: '',
      name: '',
      unit: activeTab === 'RAW_MATERIAL' ? 'g' : activeTab === 'PACKAGE' ? 'pcs' : 'pcs',
      stock_quantity: '',
      min_stock: '',
      expiry_alert_days: '',
      expiry_date: '',
      description: '',
    });
    setShowAddModal(true);
  };

  // Submit Add Item
  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addForm.name.trim() || !addForm.unit.trim()) {
      showErrorMsg('Please enter both name and unit');
      return;
    }
    setAddLoading(true);
    setError('');
    try {
      const minStockVal = addForm.min_stock !== '' ? parseFloat(addForm.min_stock) : undefined;
      const expiryAlertVal = addForm.expiry_alert_days !== '' ? parseInt(addForm.expiry_alert_days, 10) : undefined;

      if (addType === 'PACKAGE') {
        const payload: CreatePackageDTO = {
          code: addForm.code.trim() || undefined,
          name: addForm.name.trim(),
          unit: addForm.unit.trim(),
          stock_quantity: addForm.stock_quantity ? parseFloat(addForm.stock_quantity) : 0,
          min_stock: minStockVal,
          expiry_alert_days: expiryAlertVal,
          expiry_date: addForm.expiry_date || undefined,
          description: addForm.description.trim() || undefined,
        };
        await inventoryAPI.createPackage(payload);
      } else {
        const payload: CreateIngredientDTO = {
          code: addForm.code.trim() || undefined,
          name: addForm.name.trim(),
          unit: addForm.unit.trim(),
          stock_quantity: addForm.stock_quantity ? parseFloat(addForm.stock_quantity) : 0,
          min_stock: minStockVal,
          expiry_alert_days: expiryAlertVal,
          type: addType,
          expiry_date: addForm.expiry_date || undefined,
          description: addForm.description.trim() || undefined,
        };
        await ingredientsAPI.create(payload);
      }
      setShowAddModal(false);
      fetchData();
      showSuccessMsg(`Added new item "${addForm.name}" successfully`);
    } catch (err: any) {
      showErrorMsg(err.response?.data?.error || 'Failed to add item');
    } finally {
      setAddLoading(false);
    }
  };

  // Open Edit Modal
  const openEditModal = (item: Ingredient | PackageItem, type: string) => {
    setError('');
    setEditingItem({ id: item.id, type });
    let dateStr = '';
    if (item.expiry_date) {
      const d = new Date(item.expiry_date);
      if (!isNaN(d.getTime())) {
        dateStr = d.toISOString().split('T')[0];
      }
    }

    const cat = categories.find(c => c.key === type);
    const pfx = cat?.prefix_code || (type === 'PACKAGE' ? 'PK' : 'RM');
    const defaultCode = item.code || `${pfx}-${String(item.id).padStart(4, '0')}`;

    setEditForm({
      code: defaultCode,
      name: item.name,
      unit: item.unit,
      stock_quantity: item.stock_quantity !== undefined ? item.stock_quantity.toString() : '0',
      min_stock: item.min_stock !== undefined && item.min_stock !== null ? item.min_stock.toString() : '',
      expiry_alert_days: item.expiry_alert_days !== undefined && item.expiry_alert_days !== null ? item.expiry_alert_days.toString() : '',
      expiry_date: dateStr,
      description: item.description || '',
    });
    setShowEditModal(true);
  };

  // Submit Edit Item
  const handleEditItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    if (!editForm.name.trim() || !editForm.unit.trim()) {
      showErrorMsg('Please enter both name and unit');
      return;
    }

    setEditLoading(true);
    setError('');
    try {
      const stockQty = editForm.stock_quantity ? parseFloat(editForm.stock_quantity) : 0;
      const minStockVal = editForm.min_stock !== '' ? parseFloat(editForm.min_stock) : null;
      const expiryAlertVal = editForm.expiry_alert_days !== '' ? parseInt(editForm.expiry_alert_days, 10) : null;

      if (editingItem.type === 'PACKAGE') {
        const payload: any = {
          name: editForm.name.trim(),
          unit: editForm.unit.trim(),
          stock_quantity: stockQty,
          min_stock: minStockVal,
        };
        if (editForm.code.trim()) payload.code = editForm.code.trim();
        if (expiryAlertVal !== undefined) payload.expiry_alert_days = expiryAlertVal;
        if (editForm.expiry_date) payload.expiry_date = editForm.expiry_date;
        if (editForm.description.trim()) payload.description = editForm.description.trim();

        await inventoryAPI.updatePackage(editingItem.id, payload);
      } else {
        const payload: any = {
          name: editForm.name.trim(),
          unit: editForm.unit.trim(),
          stock_quantity: stockQty,
          min_stock: minStockVal,
          type: editingItem.type,
        };
        if (editForm.code.trim()) payload.code = editForm.code.trim();
        if (expiryAlertVal !== undefined) payload.expiry_alert_days = expiryAlertVal;
        if (editForm.expiry_date) payload.expiry_date = editForm.expiry_date;
        if (editForm.description.trim()) payload.description = editForm.description.trim();

        await ingredientsAPI.update(editingItem.id, payload);
      }
      setShowEditModal(false);
      setEditingItem(null);
      fetchData();
      showSuccessMsg('Item updated successfully');
    } catch (err: any) {
      showErrorMsg(err.response?.data?.error || 'Failed to update item');
    } finally {
      setEditLoading(false);
    }
  };

  // Confirm and Execute Delete Item
  const handleDeleteItem = async () => {
    if (!deletingItem) return;
    setDeleteLoading(true);
    setError('');
    try {
      if (deletingItem.type === 'PACKAGE') {
        await inventoryAPI.deletePackage(deletingItem.id);
      } else {
        await ingredientsAPI.delete(deletingItem.id);
      }
      setDeletingItem(null);
      fetchData();
      showSuccessMsg(`Deleted "${deletingItem.name}" successfully`);
    } catch (err: any) {
      showErrorMsg(err.response?.data?.error || 'Failed to delete item');
      setDeletingItem(null);
    } finally {
      setDeleteLoading(false);
    }
  };

  // Open Category Management Modal
  const openCategoryModal = () => {
    setError('');
    setCategoryForm({
      label: '',
      prefix_code: '',
      description: '',
    });
    setShowCategoryModal(true);
  };

  // Auto-generate code prefix when typing category label
  const handleCategoryLabelChange = (val: string) => {
    let pCode = '';
    const words = val.trim().split(/\s+/).filter(Boolean);
    if (words.length >= 2) {
      pCode = (words[0][0] + words[1][0]).toUpperCase();
    } else if (words.length === 1 && words[0].length >= 2) {
      pCode = words[0].slice(0, 3).toUpperCase();
    }
    setCategoryForm(prev => ({
      ...prev,
      label: val,
      prefix_code: prev.prefix_code && prev.prefix_code !== '' ? prev.prefix_code : pCode,
    }));
  };

  // Submit Create Category
  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!categoryForm.label.trim()) {
      showErrorMsg('Please enter a category name');
      return;
    }
    setCategoryLoading(true);
    setError('');
    try {
      const res = await inventoryAPI.createCategory({
        label: categoryForm.label.trim(),
        prefix_code: categoryForm.prefix_code.trim() || undefined,
        description: categoryForm.description.trim() || undefined,
      });

      const newCat = res.data;
      await fetchData();
      setActiveTab(newCat.key);
      setShowCategoryModal(false);
      showSuccessMsg(`Category "${newCat.label}" added successfully`);
    } catch (err: any) {
      showErrorMsg(err.response?.data?.error || 'Failed to create category');
    } finally {
      setCategoryLoading(false);
    }
  };

  // Delete Custom Category
  const handleConfirmDeleteCategory = async () => {
    if (!categoryToDelete) return;
    if (categoryToDelete.is_system) {
      showErrorMsg('System categories cannot be deleted');
      setCategoryToDelete(null);
      return;
    }
    const catItems = getItemsForCategory(categoryToDelete.key);
    if (catItems.length > 0) {
      showErrorMsg(`Cannot delete category "${categoryToDelete.label}" containing ${catItems.length} item(s). Please delete or move items first.`);
      setCategoryToDelete(null);
      return;
    }

    setDeletingCatId(categoryToDelete.id);
    setError('');
    try {
      await inventoryAPI.deleteCategory(categoryToDelete.id);
      if (activeTab === categoryToDelete.key) {
        setActiveTab('RAW_MATERIAL');
      }
      setCategoryToDelete(null);
      await fetchData();
      showSuccessMsg(`Category "${categoryToDelete.label}" deleted successfully`);
    } catch (err: any) {
      showErrorMsg(err.response?.data?.error || 'Failed to delete category');
    } finally {
      setDeletingCatId(null);
    }
  };

  // Save Alert Settings
  const handleSaveAlertSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const lowStock = parseFloat(tempLowStockQty);
    const expiryDays = tempExpiryAlertDays !== '' ? parseInt(tempExpiryAlertDays, 10) : undefined;

    if (isNaN(lowStock) || lowStock < 0) {
      showErrorMsg('Please enter valid low stock threshold');
      return;
    }
    if (tempExpiryAlertDays !== '' && (isNaN(expiryDays!) || expiryDays! < 0)) {
      showErrorMsg('Please enter valid expiry alert days');
      return;
    }

    setShowSettingsModal(false);
    const expiryMsg = expiryDays !== undefined ? `, Expiry alert ${expiryDays} days` : ', No expiry alert';
    showSuccessMsg(`Alert settings updated: Low stock ≤${lowStock}${expiryMsg}`);
  };

  // Open Item Settings Modal
  const openItemSettingsModal = (item: Ingredient | PackageItem, type: string) => {
    setError('');
    setEditingItemSettings({ id: item.id, name: item.name, type });
    setItemMinStock(item.min_stock !== undefined && item.min_stock !== null ? item.min_stock.toString() : '');
    setItemExpiryAlertDays(item.expiry_alert_days !== undefined && item.expiry_alert_days !== null ? item.expiry_alert_days.toString() : '');
    setShowItemSettingsModal(true);
  };

  // Save Item-Specific Alert Settings
  const handleSaveItemSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItemSettings) return;

    const payload: any = {};

    if (itemMinStock !== '') {
      const minStock = parseFloat(itemMinStock);
      if (isNaN(minStock) || minStock < 0) {
        showErrorMsg('Please enter valid min stock threshold');
        return;
      }
      payload.min_stock = minStock;
    } else {
      payload.min_stock = null;
    }

    if (itemExpiryAlertDays !== '') {
      const expiryDays = parseInt(itemExpiryAlertDays, 10);
      if (isNaN(expiryDays) || expiryDays < 0) {
        showErrorMsg('Please enter valid expiry alert days');
        return;
      }
      payload.expiry_alert_days = expiryDays;
    } else {
      payload.expiry_alert_days = null;
    }

    setItemSettingsLoading(true);
    setError('');
    try {
      if (editingItemSettings.type === 'PACKAGE') {
        await inventoryAPI.updatePackage(editingItemSettings.id, payload);
      } else {
        await ingredientsAPI.update(editingItemSettings.id, payload);
      }
      setShowItemSettingsModal(false);
      setEditingItemSettings(null);
      fetchData();
      showSuccessMsg(`Alert settings for "${editingItemSettings.name}" updated successfully`);
    } catch (err: any) {
      showErrorMsg(err.response?.data?.error || 'Failed to update alert settings');
    } finally {
      setItemSettingsLoading(false);
    }
  };

  // Common quick unit tags
  const commonUnits = (tab: string) =>
    tab === 'RAW_MATERIAL'
      ? ['g', 'kg', 'ml', 'L', 'pcs', 'egg', 'tbsp', 'tsp']
      : ['pcs', 'box', 'pack', 'bag', 'roll', 'set', 'bottle', 'kg'];

  // Expiry date badge formatter
  const renderExpiryStatus = (dateStr?: string | Date, itemExpiryAlertDays?: number) => {
    if (!dateStr) {
      return <span style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>-</span>;
    }

    const expDate = new Date(dateStr);
    if (isNaN(expDate.getTime())) {
      return <span style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>-</span>;
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const targetDate = new Date(expDate);
    targetDate.setHours(0, 0, 0, 0);

    const diffDays = Math.ceil((targetDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    const formattedDate = targetDate.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });

    if (diffDays < 0) {
      return (
        <span
          className="badge"
          style={{
            backgroundColor: 'rgba(239, 68, 68, 0.12)',
            color: '#ef4444',
            border: '1px solid rgba(239, 68, 68, 0.3)',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.25rem',
            fontSize: '0.75rem',
            fontWeight: 600,
          }}
          title={`Expired on ${formattedDate}`}
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
          Expired ({formattedDate})
        </span>
      );
    }

    const thresholdDays = itemExpiryAlertDays !== undefined && itemExpiryAlertDays !== null ? itemExpiryAlertDays : null;
    if (thresholdDays !== null && diffDays <= thresholdDays) {
      return (
        <span
          className="badge"
          style={{
            backgroundColor: 'rgba(245, 158, 11, 0.12)',
            color: '#f59e0b',
            border: '1px solid rgba(245, 158, 11, 0.3)',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.25rem',
            fontSize: '0.75rem',
            fontWeight: 600,
          }}
          title={`${diffDays} day(s) remaining (Alert threshold: ≤ ${thresholdDays} days)`}
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10" />
            <polyline points="12 6 12 12 16 14" />
          </svg>
          Expiring Soon ({formattedDate})
        </span>
      );
    }

    return (
      <span style={{ fontSize: '0.875rem', color: 'var(--text-primary)' }}>
        {formattedDate}
      </span>
    );
  };

  if (loading) {
    return (
      <Layout>
        <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-secondary)' }}>
          Loading inventory data...
        </div>
      </Layout>
    );
  }

  const rawData = getItemsForCategory(activeTab);
  const currentPrefixCode = currentCategory.prefix_code || (activeTab === 'PACKAGE' ? 'PK' : 'RM');

  // Filtered Table Data based on main table search
  const filteredTableData = rawData.filter(item => {
    // Text search filter
    if (tableSearchQuery.trim()) {
      const q = tableSearchQuery.toLowerCase().trim();
      const displayCode = (item.code || `${currentPrefixCode}-${String(item.id).padStart(4, '0')}`).toLowerCase();
      const name = (item.name || '').toLowerCase();
      const desc = (item.description || '').toLowerCase();
      if (!(displayCode.includes(q) || name.includes(q) || desc.includes(q))) return false;
    }

    // Stock / Expiry filter
    if (stockFilter === 'low_stock') {
      const qty = Number(item.stock_quantity);
      const minStock = item.min_stock !== undefined && item.min_stock !== null ? Number(item.min_stock) : null;
      // Show items that are out of stock OR at/below their min_stock threshold
      if (qty <= 0) return true;
      if (minStock !== null && qty <= minStock) return true;
      return false;
    }
    if (stockFilter === 'expiring_soon') {
      if (!item.expiry_date) return false;
      const expDate = new Date(item.expiry_date);
      if (isNaN(expDate.getTime())) return false;
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const target = new Date(expDate);
      target.setHours(0, 0, 0, 0);
      const diffDays = Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      // Already expired
      if (diffDays < 0) return true;
      // Within alert threshold
      const threshold = item.expiry_alert_days !== undefined && item.expiry_alert_days !== null ? Number(item.expiry_alert_days) : null;
      return threshold !== null && diffDays <= threshold;
    }

    return true;
  });

  // Count items matching each filter for badge display
  const lowStockCount = rawData.filter(item => {
    const qty = Number(item.stock_quantity);
    if (qty <= 0) return true;
    const minStock = item.min_stock !== undefined && item.min_stock !== null ? Number(item.min_stock) : null;
    return minStock !== null && qty <= minStock;
  }).length;

  const expiringSoonCount = rawData.filter(item => {
    if (!item.expiry_date) return false;
    const expDate = new Date(item.expiry_date);
    if (isNaN(expDate.getTime())) return false;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const target = new Date(expDate);
    target.setHours(0, 0, 0, 0);
    const diffDays = Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays < 0) return true;
    const threshold = item.expiry_alert_days !== undefined && item.expiry_alert_days !== null ? Number(item.expiry_alert_days) : null;
    return threshold !== null && diffDays <= threshold;
  }).length;

  // Pagination Calculations
  const totalItems = filteredTableData.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safeCurrentPage = Math.min(Math.max(1, currentPage), totalPages);
  const startIndex = (safeCurrentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalItems);
  const paginatedTableData = filteredTableData.slice(startIndex, endIndex);

  // Helper for generating page numbers with ellipsis
  const getPageNumbers = () => {
    const pages: (number | string)[] = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      if (safeCurrentPage <= 4) {
        for (let i = 1; i <= 5; i++) pages.push(i);
        pages.push('...');
        pages.push(totalPages);
      } else if (safeCurrentPage >= totalPages - 3) {
        pages.push(1);
        pages.push('...');
        for (let i = totalPages - 4; i <= totalPages; i++) pages.push(i);
      } else {
        pages.push(1);
        pages.push('...');
        pages.push(safeCurrentPage - 1);
        pages.push(safeCurrentPage);
        pages.push(safeCurrentPage + 1);
        pages.push('...');
        pages.push(totalPages);
      }
    }
    return pages;
  };

  return (
    <Layout>
      {/* Toast Notification (Green Popup Alert) */}
      {success && (
        <div
          style={{
            position: 'fixed',
            top: '1.5rem',
            right: '1.5rem',
            zIndex: 99999,
            backgroundColor: '#064e3b',
            color: '#a7f3d0',
            border: '1px solid #10b981',
            boxShadow: '0 12px 28px rgba(0, 0, 0, 0.4), 0 0 15px rgba(16, 185, 129, 0.3)',
            borderRadius: '0.75rem',
            padding: '1rem 1.5rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem',
            fontWeight: 500,
            fontSize: '1rem',
            backdropFilter: 'blur(8px)',
            transition: 'all 0.3s ease',
          }}
        >
          <div style={{
            width: '28px',
            height: '28px',
            borderRadius: '50%',
            backgroundColor: 'rgba(16, 185, 129, 0.25)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#34d399" strokeWidth="3">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </div>
          <span>{success}</span>
          <button
            onClick={() => setSuccess('')}
            style={{
              background: 'none',
              border: 'none',
              color: '#a7f3d0',
              cursor: 'pointer',
              fontSize: '1.25rem',
              marginLeft: '0.5rem',
              padding: '0 0.25rem',
              lineHeight: 1,
              opacity: 0.8,
            }}
            title="Close"
          >
            ✕
          </button>
        </div>
      )}

      {/* Error Toast Notification */}
      {error && (
        <div
          style={{
            position: 'fixed',
            top: '1.5rem',
            right: '1.5rem',
            zIndex: 99999,
            backgroundColor: '#450a0a',
            color: '#fecaca',
            border: '1px solid #ef4444',
            boxShadow: '0 12px 28px rgba(0, 0, 0, 0.4), 0 0 15px rgba(239, 68, 68, 0.3)',
            borderRadius: '0.75rem',
            padding: '1rem 1.5rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem',
            fontWeight: 500,
            fontSize: '1rem',
            backdropFilter: 'blur(8px)',
            transition: 'all 0.3s ease',
          }}
        >
          <div style={{
            width: '28px',
            height: '28px',
            borderRadius: '50%',
            backgroundColor: 'rgba(239, 68, 68, 0.25)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#f87171" strokeWidth="2.5">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
          </div>
          <span>{error}</span>
          <button
            onClick={() => setError('')}
            style={{
              background: 'none',
              border: 'none',
              color: '#fecaca',
              cursor: 'pointer',
              fontSize: '1.25rem',
              marginLeft: '0.5rem',
              padding: '0 0.25rem',
              lineHeight: 1,
              opacity: 0.8,
            }}
            title="Close"
          >
            ✕
          </button>
        </div>
      )}

      {/* Top Header: Title + 2 Main Action Buttons */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '2rem', fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>
            Inventory Management
          </h1>
          <p style={{ color: 'var(--text-secondary)', margin: '0.35rem 0 0 0', fontSize: '1rem' }}>
            Track, restock, and manage raw materials, packaging, and custom inventory categories
          </p>
        </div>

        {/* Filter + Action Buttons */}
        <div style={{ display: 'flex', gap: '0.625rem', alignItems: 'center', flexWrap: 'wrap' }}>
          {/* Filter: Low Stock */}
          <button
            onClick={() => setStockFilter(stockFilter === 'low_stock' ? 'all' : 'low_stock')}
            className="btn"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem',
              padding: '0.55rem 1rem',
              borderRadius: '0.5rem',
              fontWeight: 600,
              fontSize: '0.875rem',
              backgroundColor: stockFilter === 'low_stock' ? 'rgba(245, 158, 11, 0.15)' : 'var(--bg-secondary)',
              border: stockFilter === 'low_stock' ? '1.5px solid #f59e0b' : '1.5px solid var(--border-color)',
              color: stockFilter === 'low_stock' ? '#f59e0b' : 'var(--text-secondary)',
              cursor: 'pointer',
              transition: 'all 0.2s ease',
            }}
            title="Show items with low or zero stock"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
              <line x1="12" y1="9" x2="12" y2="13" />
              <line x1="12" y1="17" x2="12.01" y2="17" />
            </svg>
            Low Stock
            {lowStockCount > 0 && (
              <span style={{
                backgroundColor: stockFilter === 'low_stock' ? '#f59e0b' : 'rgba(245, 158, 11, 0.8)',
                color: '#fff',
                fontSize: '0.6875rem',
                fontWeight: 700,
                padding: '0.1rem 0.45rem',
                borderRadius: '9999px',
                minWidth: '18px',
                textAlign: 'center',
                lineHeight: '1.3',
              }}>
                {lowStockCount}
              </span>
            )}
          </button>

          {/* Filter: Expiring Soon */}
          <button
            onClick={() => setStockFilter(stockFilter === 'expiring_soon' ? 'all' : 'expiring_soon')}
            className="btn"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem',
              padding: '0.55rem 1rem',
              borderRadius: '0.5rem',
              fontWeight: 600,
              fontSize: '0.875rem',
              backgroundColor: stockFilter === 'expiring_soon' ? 'rgba(239, 68, 68, 0.12)' : 'var(--bg-secondary)',
              border: stockFilter === 'expiring_soon' ? '1.5px solid #ef4444' : '1.5px solid var(--border-color)',
              color: stockFilter === 'expiring_soon' ? '#ef4444' : 'var(--text-secondary)',
              cursor: 'pointer',
              transition: 'all 0.2s ease',
            }}
            title="Show items expiring soon or already expired"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="10" />
              <polyline points="12 6 12 12 16 14" />
            </svg>
            Expiring Soon
            {expiringSoonCount > 0 && (
              <span style={{
                backgroundColor: stockFilter === 'expiring_soon' ? '#ef4444' : 'rgba(239, 68, 68, 0.8)',
                color: '#fff',
                fontSize: '0.6875rem',
                fontWeight: 700,
                padding: '0.1rem 0.45rem',
                borderRadius: '9999px',
                minWidth: '18px',
                textAlign: 'center',
                lineHeight: '1.3',
              }}>
                {expiringSoonCount}
              </span>
            )}
          </button>

          {/* Divider */}
          <div style={{ width: '1px', height: '28px', backgroundColor: 'var(--border-color)', margin: '0 0.25rem' }} />

          {/* Button 1: Restock Item */}
          <button
            onClick={openRestockModal}
            className="btn"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              padding: '0.65rem 1.25rem',
              borderRadius: '0.5rem',
              fontWeight: 600,
              fontSize: '0.9375rem',
              backgroundColor: '#10b981',
              borderColor: '#10b981',
              color: '#ffffff',
              boxShadow: '0 4px 14px rgba(16, 185, 129, 0.3)',
            }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
              <line x1="12" y1="12" x2="12" y2="22" />
            </svg>
            Restock Item
          </button>

          {/* Button 2: Add New Item */}
          <button
            className="btn btn-primary"
            onClick={openAddModal}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              padding: '0.65rem 1.25rem',
              borderRadius: '0.5rem',
              fontWeight: 600,
              fontSize: '0.9375rem',
              boxShadow: '0 4px 14px rgba(99, 102, 241, 0.3)',
            }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            Add New Item
          </button>
        </div>
      </div>

      {/* Tab Navigation + Add Category Button + Table Search Bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
          {categories.map(cat => {
            const count = getItemsForCategory(cat.key).length;
            const isActive = activeTab === cat.key;
            return (
              <div
                key={cat.key}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  borderBottom: isActive ? '3px solid var(--primary)' : '3px solid transparent',
                  transition: 'all 0.2s ease',
                }}
              >
                <button
                  onClick={() => {
                    setActiveTab(cat.key);
                    setInlineEditingId(null);
                    setError('');
                  }}
                  style={{
                    padding: cat.is_system ? '0.75rem 1.25rem' : '0.75rem 0.65rem 0.75rem 1.25rem',
                    background: 'none',
                    border: 'none',
                    color: isActive ? 'var(--primary)' : 'var(--text-secondary)',
                    fontWeight: isActive ? 600 : 500,
                    fontSize: '0.9375rem',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                  }}
                >
                  {cat.key === 'PACKAGE' ? (
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
                      <line x1="3" y1="6" x2="21" y2="6" />
                      <path d="M16 10a4 4 0 0 1-8 0" />
                    </svg>
                  ) : (
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
                      <path d="m3.3 7 8.7 5 8.7-5" />
                      <path d="M12 22V12" />
                    </svg>
                  )}
                  {cat.label} ({count})
                </button>
                {!cat.is_system && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setCategoryToDelete(cat);
                    }}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: 'var(--text-secondary)',
                      cursor: 'pointer',
                      padding: '0.2rem 0.5rem 0.2rem 0.2rem',
                      marginRight: '0.35rem',
                      display: 'inline-flex',
                      alignItems: 'center',
                      opacity: 0.6,
                      fontSize: '0.85rem',
                      borderRadius: '0.25rem',
                    }}
                    onMouseEnter={e => {
                      e.currentTarget.style.opacity = '1';
                      e.currentTarget.style.color = '#ef4444';
                    }}
                    onMouseLeave={e => {
                      e.currentTarget.style.opacity = '0.6';
                      e.currentTarget.style.color = 'var(--text-secondary)';
                    }}
                    title={`Delete "${cat.label}" category`}
                  >
                    ✕
                  </button>
                )}
              </div>
            );
          })}

          {/* Add Category Button directly in the tab row */}
          <button
            onClick={openCategoryModal}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem',
              padding: '0.45rem 0.85rem',
              marginLeft: '0.25rem',
              marginBottom: '0.25rem',
              borderRadius: '0.5rem',
              border: '1px dashed var(--border-color)',
              backgroundColor: 'rgba(255, 255, 255, 0.03)',
              color: 'var(--text-secondary)',
              fontSize: '0.875rem',
              fontWeight: 500,
              cursor: 'pointer',
              transition: 'all 0.2s ease',
            }}
            onMouseEnter={e => {
              e.currentTarget.style.borderColor = 'var(--primary)';
              e.currentTarget.style.color = 'var(--primary)';
              e.currentTarget.style.backgroundColor = 'var(--primary-light)';
            }}
            onMouseLeave={e => {
              e.currentTarget.style.borderColor = 'var(--border-color)';
              e.currentTarget.style.color = 'var(--text-secondary)';
              e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.03)';
            }}
            title="Add or manage inventory categories"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            Add Category
          </button>
        </div>

        {/* Right Toolbar Controls: Table Search Input */}
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap', marginBottom: '0.5rem' }}>
          {/* Table Search Input */}
          <div style={{ position: 'relative', width: '320px', maxWidth: '100%' }}>
            <div style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)', pointerEvents: 'none', display: 'flex', alignItems: 'center' }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
            </div>
            <input
              type="text"
              className="form-input"
              placeholder="Search code, name, description..."
              value={tableSearchQuery}
              onChange={e => setTableSearchQuery(e.target.value)}
              style={{
                padding: '0.55rem 0.85rem',
                paddingLeft: '2.35rem',
                paddingRight: tableSearchQuery ? '2rem' : '0.85rem',
                fontSize: '0.875rem',
                borderRadius: '0.5rem',
                backgroundColor: 'var(--bg-secondary)',
              }}
            />
            {tableSearchQuery && (
              <button
                onClick={() => setTableSearchQuery('')}
                style={{
                  position: 'absolute',
                  right: '0.6rem',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none',
                  border: 'none',
                  color: 'var(--text-secondary)',
                  cursor: 'pointer',
                  fontSize: '0.9rem',
                  padding: '2px 5px',
                  borderRadius: '50%',
                }}
                title="Clear search"
              >
                ✕
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Inventory Table */}
      <div className="card" style={{ padding: '0', overflow: 'hidden' }}>
        {filteredTableData.length === 0 ? (
          <div style={{ padding: '3.5rem 2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
            <div style={{
              width: '56px',
              height: '56px',
              borderRadius: '50%',
              backgroundColor: 'var(--bg-secondary)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: '1rem',
              color: 'var(--text-secondary)',
            }}>
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
            </div>
            <div style={{ fontSize: '1.125rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '0.35rem' }}>
              {stockFilter === 'low_stock' ? 'No low stock items' : stockFilter === 'expiring_soon' ? 'No expiring items' : tableSearchQuery ? 'No matching items found' : `No items in ${currentCategory.label}`}
            </div>
            <p style={{ margin: 0, fontSize: '0.9375rem' }}>
              {stockFilter === 'low_stock'
                ? 'All items have sufficient stock levels. Great job! 🎉'
                : stockFilter === 'expiring_soon'
                ? 'No items are expiring soon or expired. Everything looks good! ✅'
                : tableSearchQuery ? `No results match "${tableSearchQuery}". Try clearing search.` : 'Click "Add New Item" to create the first item in this category.'}
            </p>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th style={{ width: '130px' }}>Item Code</th>
                  <th>Item Name</th>
                  <th>Stock Quantity</th>
                  <th>Unit</th>
                  <th>Expiry Date</th>
                  <th>Description</th>
                  <th style={{ textAlign: 'right', width: '160px' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {paginatedTableData.map((item) => {
                  const displayCode = item.code || `${currentPrefixCode}-${String(item.id).padStart(4, '0')}`;
                  const itemMinStock = item.min_stock !== undefined && item.min_stock !== null ? Number(item.min_stock) : null;
                  return (
                    <tr key={item.id}>
                      <td>
                        <span style={{
                          fontFamily: 'monospace',
                          fontWeight: 600,
                          fontSize: '0.875rem',
                          color: 'var(--primary)',
                          backgroundColor: 'var(--primary-light)',
                          padding: '0.3rem 0.6rem',
                          borderRadius: '0.35rem',
                          letterSpacing: '0.5px',
                        }}>
                          {displayCode}
                        </span>
                      </td>
                      <td style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.9375rem' }}>
                        {item.name}
                      </td>
                      <td>
                        {inlineEditingId === item.id ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                            <input
                              type="number"
                              className="form-input"
                              style={{ width: '110px', padding: '0.35rem 0.6rem', fontSize: '0.9375rem' }}
                              value={inlineEditQuantity}
                              onChange={(e) => setInlineEditQuantity(e.target.value)}
                              step="0.01"
                              autoFocus
                            />
                            <button
                              className="btn btn-primary btn-sm"
                              onClick={() => handleSaveInlineStock(item.id)}
                              style={{ padding: '0.35rem 0.6rem', fontSize: '0.8125rem' }}
                              title="Save quantity"
                            >
                              ✓
                            </button>
                            <button
                              className="btn btn-secondary btn-sm"
                              onClick={() => setInlineEditingId(null)}
                              style={{ padding: '0.35rem 0.6rem', fontSize: '0.8125rem' }}
                              title="Cancel"
                            >
                              ✕
                            </button>
                          </div>
                        ) : (
                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
                            {Number(item.stock_quantity) <= 0 ? (
                              <span
                                className="badge"
                                style={{
                                  backgroundColor: 'rgba(239, 68, 68, 0.12)',
                                  color: '#ef4444',
                                  border: '1px solid rgba(239, 68, 68, 0.3)',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.3rem',
                                  fontSize: '0.8125rem',
                                  fontWeight: 700,
                                }}
                                title="Out of Stock (0 remaining)"
                              >
                                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                  <circle cx="12" cy="12" r="10" />
                                  <line x1="4.93" y1="4.93" x2="19.07" y2="19.07" />
                                </svg>
                                0 (Out of stock)
                              </span>
                            ) : itemMinStock !== null && Number(item.stock_quantity) <= itemMinStock ? (
                              <span
                                className="badge"
                                style={{
                                  backgroundColor: 'rgba(245, 158, 11, 0.12)',
                                  color: '#f59e0b',
                                  border: '1px solid rgba(245, 158, 11, 0.3)',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.3rem',
                                  fontSize: '0.8125rem',
                                  fontWeight: 700,
                                }}
                                title={`Low Stock Alert (≤ ${itemMinStock} ${item.unit})`}
                              >
                                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                  <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                                  <line x1="12" y1="9" x2="12" y2="13" />
                                  <line x1="12" y1="17" x2="12.01" y2="17" />
                                </svg>
                                {Number(item.stock_quantity).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })} (Low stock)
                              </span>
                            ) : (
                              <span style={{
                                fontWeight: 600,
                                fontSize: '0.9375rem',
                                color: 'var(--text-primary)',
                              }}>
                                {Number(item.stock_quantity).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}
                              </span>
                            )}
                            <button
                              onClick={() => handleInlineEditClick(item.id, Number(item.stock_quantity))}
                              style={{
                                background: 'none',
                                border: 'none',
                                color: 'var(--text-secondary)',
                                cursor: 'pointer',
                                padding: '3px',
                                display: 'inline-flex',
                                alignItems: 'center',
                              }}
                              title="Quick edit stock quantity"
                            >
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z" />
                              </svg>
                            </button>
                          </div>
                        )}
                      </td>
                      <td>
                        <span className="badge badge-secondary" style={{ fontSize: '0.8125rem', padding: '0.25rem 0.6rem' }}>{item.unit}</span>
                      </td>
                      <td>
                        {renderExpiryStatus(item.expiry_date, item.expiry_alert_days)}
                      </td>
                      <td style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', maxWidth: '200px', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
                        {item.description || '-'}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', gap: '0.5rem', alignItems: 'center' }}>
                          {/* Settings Button */}
                          <button
                            className="btn btn-secondary btn-sm"
                            onClick={() => openItemSettingsModal(item, activeTab)}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.4rem',
                              padding: '0.35rem 0.75rem',
                              fontSize: '0.875rem',
                            }}
                            title="Alert settings for this item"
                          >
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <circle cx="12" cy="12" r="3" />
                              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
                            </svg>
                          </button>

                          {/* Edit Button */}
                          <button
                            className="btn btn-secondary btn-sm"
                            onClick={() => openEditModal(item, activeTab)}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.4rem',
                              padding: '0.35rem 0.75rem',
                              fontSize: '0.875rem',
                            }}
                            title="Edit item details"
                          >
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                            </svg>
                            Edit
                          </button>

                          {/* Delete Button */}
                          <button
                            className="btn btn-sm"
                            onClick={() => setDeletingItem({ id: item.id, name: item.name, type: activeTab })}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.4rem',
                              padding: '0.35rem 0.75rem',
                              fontSize: '0.875rem',
                              backgroundColor: 'rgba(239, 68, 68, 0.1)',
                              color: '#ef4444',
                              border: '1px solid rgba(239, 68, 68, 0.25)',
                            }}
                            title="Delete item"
                          >
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <polyline points="3 6 5 6 21 6" />
                              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                              <line x1="10" y1="11" x2="10" y2="17" />
                              <line x1="14" y1="11" x2="14" y2="17" />
                            </svg>
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination & Rows Per Page Control Footer */}
        {filteredTableData.length > 0 && (
          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '1rem 1.75rem',
            borderTop: '1px solid var(--border-color)',
            backgroundColor: 'var(--bg-secondary)',
            flexWrap: 'wrap',
            gap: '1rem',
            fontSize: '0.875rem',
            color: 'var(--text-secondary)',
          }}>
            {/* Left: Page Size Selector & Showing Summary */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <span style={{ fontWeight: 500 }}>Rows per page:</span>
                <select
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setCurrentPage(1);
                  }}
                  style={{
                    padding: '0.35rem 0.75rem',
                    borderRadius: '0.5rem',
                    border: '1px solid var(--border-color)',
                    backgroundColor: 'var(--bg-primary)',
                    color: 'var(--text-primary)',
                    fontSize: '0.875rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    outline: 'none',
                  }}
                >
                  <option value={5}>5</option>
                  <option value={10}>10</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                  <option value={100}>100</option>
                </select>
              </div>

              <div>
                Showing <strong style={{ color: 'var(--text-primary)' }}>{totalItems === 0 ? 0 : startIndex + 1}</strong>–<strong style={{ color: 'var(--text-primary)' }}>{endIndex}</strong> of <strong style={{ color: 'var(--text-primary)' }}>{totalItems}</strong> items
              </div>
            </div>

            {/* Right: Page Navigation Buttons */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              {/* First Page */}
              <button
                type="button"
                onClick={() => setCurrentPage(1)}
                disabled={safeCurrentPage <= 1}
                style={{
                  padding: '0.4rem 0.65rem',
                  borderRadius: '0.45rem',
                  border: '1px solid var(--border-color)',
                  backgroundColor: safeCurrentPage <= 1 ? 'transparent' : 'var(--bg-primary)',
                  color: safeCurrentPage <= 1 ? 'var(--text-secondary)' : 'var(--text-primary)',
                  cursor: safeCurrentPage <= 1 ? 'not-allowed' : 'pointer',
                  opacity: safeCurrentPage <= 1 ? 0.35 : 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '0.875rem',
                  fontWeight: 600,
                }}
                title="First Page"
              >
                «
              </button>

              {/* Prev Page */}
              <button
                type="button"
                onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                disabled={safeCurrentPage <= 1}
                style={{
                  padding: '0.4rem 0.85rem',
                  borderRadius: '0.45rem',
                  border: '1px solid var(--border-color)',
                  backgroundColor: safeCurrentPage <= 1 ? 'transparent' : 'var(--bg-primary)',
                  color: safeCurrentPage <= 1 ? 'var(--text-secondary)' : 'var(--text-primary)',
                  cursor: safeCurrentPage <= 1 ? 'not-allowed' : 'pointer',
                  opacity: safeCurrentPage <= 1 ? 0.35 : 1,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.25rem',
                  fontSize: '0.875rem',
                  fontWeight: 500,
                }}
                title="Previous Page"
              >
                ‹ Prev
              </button>

              {/* Page Numbers */}
              {getPageNumbers().map((p, idx) => {
                if (p === '...') {
                  return (
                    <span key={`ellipsis-${idx}`} style={{ padding: '0.4rem 0.4rem', color: 'var(--text-secondary)' }}>
                      ...
                    </span>
                  );
                }
                const isCurrent = p === safeCurrentPage;
                return (
                  <button
                    key={`page-${p}`}
                    type="button"
                    onClick={() => setCurrentPage(p as number)}
                    style={{
                      minWidth: '34px',
                      height: '34px',
                      padding: '0 0.5rem',
                      borderRadius: '0.45rem',
                      border: isCurrent ? '1px solid var(--primary)' : '1px solid var(--border-color)',
                      backgroundColor: isCurrent ? 'var(--primary)' : 'var(--bg-primary)',
                      color: isCurrent ? '#ffffff' : 'var(--text-primary)',
                      fontWeight: isCurrent ? 700 : 500,
                      fontSize: '0.875rem',
                      cursor: 'pointer',
                      transition: 'all 0.15s ease',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      boxShadow: isCurrent ? '0 2px 8px rgba(99, 102, 241, 0.35)' : 'none',
                    }}
                  >
                    {p}
                  </button>
                );
              })}

              {/* Next Page */}
              <button
                type="button"
                onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                disabled={safeCurrentPage >= totalPages}
                style={{
                  padding: '0.4rem 0.85rem',
                  borderRadius: '0.45rem',
                  border: '1px solid var(--border-color)',
                  backgroundColor: safeCurrentPage >= totalPages ? 'transparent' : 'var(--bg-primary)',
                  color: safeCurrentPage >= totalPages ? 'var(--text-secondary)' : 'var(--text-primary)',
                  cursor: safeCurrentPage >= totalPages ? 'not-allowed' : 'pointer',
                  opacity: safeCurrentPage >= totalPages ? 0.35 : 1,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.25rem',
                  fontSize: '0.875rem',
                  fontWeight: 500,
                }}
                title="Next Page"
              >
                Next ›
              </button>

              {/* Last Page */}
              <button
                type="button"
                onClick={() => setCurrentPage(totalPages)}
                disabled={safeCurrentPage >= totalPages}
                style={{
                  padding: '0.4rem 0.65rem',
                  borderRadius: '0.45rem',
                  border: '1px solid var(--border-color)',
                  backgroundColor: safeCurrentPage >= totalPages ? 'transparent' : 'var(--bg-primary)',
                  color: safeCurrentPage >= totalPages ? 'var(--text-secondary)' : 'var(--text-primary)',
                  cursor: safeCurrentPage >= totalPages ? 'not-allowed' : 'pointer',
                  opacity: safeCurrentPage >= totalPages ? 0.35 : 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '0.875rem',
                  fontWeight: 600,
                }}
                title="Last Page"
              >
                »
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* 1. DEDICATED RESTOCK MODAL (Restock Item - New Batch)                      */}
      {/* ========================================================================= */}
      {showRestockModal && (
        <div className="modal-backdrop" onClick={() => setShowRestockModal(false)}>
          <div
            className="modal"
            style={{
              maxWidth: '780px',
              width: '95%',
              padding: '0',
              overflow: 'hidden',
              borderRadius: '1.25rem',
              boxShadow: '0 30px 60px -12px rgba(0, 0, 0, 0.7), 0 0 1px 1px rgba(255, 255, 255, 0.1)',
              border: '1px solid var(--border-color)',
            }}
            onClick={e => e.stopPropagation()}
          >
            {/* Large Spacious Header */}
            <div style={{
              padding: '1.75rem 2.25rem',
              borderBottom: '1px solid var(--border-color)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              backgroundColor: 'var(--bg-secondary)',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '1.125rem' }}>
                <div style={{
                  width: '50px',
                  height: '50px',
                  borderRadius: '0.875rem',
                  backgroundColor: 'rgba(16, 185, 129, 0.15)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#34d399',
                }}>
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
                    <line x1="12" y1="12" x2="12" y2="22" />
                  </svg>
                </div>
                <div>
                  <h2 style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                    Restock Item
                  </h2>
                </div>
              </div>
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => setShowRestockModal(false)}
                style={{ padding: '0.45rem 0.8rem', borderRadius: '0.5rem', fontSize: '1.125rem' }}
              >
                ✕
              </button>
            </div>

            {/* Form Content */}
            <form onSubmit={handleRestockSubmit}>
              <div style={{ padding: '2rem 2.25rem', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                {/* Category Switcher with Clean Buttons */}
                <div>
                  <label style={{ fontSize: '1.0625rem', fontWeight: 600, color: 'var(--text-primary)', display: 'block', marginBottom: '0.75rem' }}>
                    Item Category:
                  </label>
                  <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
                    {categories.map(cat => {
                      const count = getItemsForCategory(cat.key).length;
                      const isSelected = restockType === cat.key;
                      return (
                        <button
                          key={cat.key}
                          type="button"
                          onClick={() => handleRestockTypeChange(cat.key)}
                          style={{
                            padding: '0.55rem 1.25rem',
                            borderRadius: '0.75rem',
                            border: isSelected ? '2px solid #10b981' : '1px solid var(--border-color)',
                            backgroundColor: isSelected ? 'rgba(16, 185, 129, 0.2)' : 'transparent',
                            color: isSelected ? '#34d399' : 'var(--text-secondary)',
                            fontSize: '0.9375rem',
                            fontWeight: 600,
                            cursor: 'pointer',
                            transition: 'all 0.2s ease',
                          }}
                        >
                          {cat.label} ({count})
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* SEARCH INPUT: Filter by Item Code or Name */}
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label" style={{ fontSize: '1.0625rem', fontWeight: 600, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <circle cx="11" cy="11" r="8" />
                        <line x1="21" y1="21" x2="16.65" y2="16.65" />
                      </svg>
                      Search Item Code / Name
                    </span>
                    {restockSearchQuery && (
                      <span style={{ fontSize: '0.875rem', color: '#34d399', fontWeight: 500 }}>
                        Found {filteredRestockList.length} item(s)
                      </span>
                    )}
                  </label>
                  <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                    <input
                      type="text"
                      className="form-input"
                      placeholder={`Search ${restockCategory.label} by code (e.g. ${prefixCode}-0001) or name...`}
                      value={restockSearchQuery}
                      onChange={e => handleRestockSearchChange(e.target.value)}
                      style={{
                        fontSize: '1rem',
                        padding: '0.8rem 1.125rem',
                        paddingRight: restockSearchQuery ? '2.5rem' : '1.125rem',
                        borderRadius: '0.625rem',
                        borderColor: restockSearchQuery ? '#10b981' : 'var(--border-color)',
                        backgroundColor: 'var(--bg-primary)',
                      }}
                    />
                    {restockSearchQuery && (
                      <button
                        type="button"
                        onClick={() => handleRestockSearchChange('')}
                        style={{
                          position: 'absolute',
                          right: '0.85rem',
                          background: 'none',
                          border: 'none',
                          color: 'var(--text-secondary)',
                          cursor: 'pointer',
                          fontSize: '1.1rem',
                          lineHeight: 1,
                        }}
                      >
                        ✕
                      </button>
                    )}
                  </div>
                </div>

                {/* SELECT DROPDOWN: Choose Item */}
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label" style={{ fontSize: '1.0625rem', fontWeight: 600 }}>
                    Select Item <span style={{ color: 'var(--danger)' }}>*</span>
                  </label>
                  <select
                    className="form-select"
                    value={restockItemId}
                    onChange={e => setRestockItemId(Number(e.target.value))}
                    required
                    style={{
                      fontSize: '1rem',
                      padding: '0.875rem 1.125rem',
                      borderRadius: '0.625rem',
                      backgroundColor: 'var(--bg-primary)',
                    }}
                  >
                    {filteredRestockList.length === 0 ? (
                      <option value="" disabled>No items match your search</option>
                    ) : (
                      filteredRestockList.map(item => {
                        const codeStr = item.code || `${prefixCode}-${String(item.id).padStart(4, '0')}`;
                        return (
                          <option key={item.id} value={item.id}>
                            [{codeStr}] {item.name} — Current: {Number(item.stock_quantity).toLocaleString()} {item.unit}
                          </option>
                        );
                      })
                    )}
                  </select>
                </div>

                {/* TWO COLUMN: Quantity to Add & New Lot Expiry Date */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                  {/* Quantity to Add */}
                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label" style={{ fontSize: '1.0625rem', fontWeight: 600 }}>
                      Restock Quantity (+ Add) <span style={{ color: 'var(--danger)' }}>*</span>
                    </label>
                    <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                      <input
                        type="number"
                        className="form-input"
                        placeholder="0"
                        step="0.01"
                        min="0.01"
                        value={restockQuantity}
                        onChange={e => setRestockQuantity(e.target.value)}
                        required
                        autoFocus
                        style={{
                          fontSize: '1.125rem',
                          fontWeight: 600,
                          padding: '0.875rem 1.125rem',
                          borderRadius: '0.625rem',
                          paddingRight: currentRestockItem ? '4.5rem' : '1.125rem',
                        }}
                      />
                      {currentRestockItem && (
                        <span style={{
                          position: 'absolute',
                          right: '1.125rem',
                          color: 'var(--text-secondary)',
                          fontWeight: 600,
                          fontSize: '0.9375rem',
                          pointerEvents: 'none',
                        }}>
                          {currentRestockItem.unit}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* New Expiry Date */}
                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label" style={{ fontSize: '1.0625rem', fontWeight: 600 }}>
                      Expiry Date (New Batch)
                    </label>
                    <input
                      type="date"
                      className="form-input"
                      value={restockExpiryDate}
                      onChange={e => setRestockExpiryDate(e.target.value)}
                      style={{ fontSize: '1rem', padding: '0.875rem 1.125rem', borderRadius: '0.625rem' }}
                    />
                  </div>
                </div>

                {/* Stock Preview calculation box */}
                {currentRestockItem && restockQuantity && !isNaN(parseFloat(restockQuantity)) && parseFloat(restockQuantity) > 0 && (
                  <div style={{
                    backgroundColor: 'rgba(16, 185, 129, 0.1)',
                    border: '1px solid rgba(16, 185, 129, 0.3)',
                    borderRadius: '0.75rem',
                    padding: '1.125rem 1.5rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    fontSize: '1.0625rem',
                  }}>
                    <span style={{ color: '#a7f3d0', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#34d399" strokeWidth="2">
                        <line x1="18" y1="20" x2="18" y2="10" />
                        <line x1="12" y1="20" x2="12" y2="4" />
                        <line x1="6" y1="20" x2="6" y2="14" />
                      </svg>
                      Stock Summary after Restock:
                    </span>
                    <span style={{ fontWeight: 700, color: '#34d399', fontSize: '1.25rem' }}>
                      {Number(currentRestockItem.stock_quantity).toLocaleString()} + {parseFloat(restockQuantity).toLocaleString()} = {(Number(currentRestockItem.stock_quantity) + parseFloat(restockQuantity)).toLocaleString()} {currentRestockItem.unit}
                    </span>
                  </div>
                )}
              </div>

              <div className="modal-footer" style={{
                padding: '1.5rem 2.25rem',
                borderTop: '1px solid var(--border-color)',
                backgroundColor: 'var(--bg-secondary)',
              }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowRestockModal(false)} style={{ padding: '0.75rem 1.5rem', fontSize: '1rem' }}>
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn"
                  disabled={restockLoading || !restockItemId}
                  style={{
                    backgroundColor: '#10b981',
                    borderColor: '#10b981',
                    color: '#ffffff',
                    fontWeight: 600,
                    fontSize: '1rem',
                    padding: '0.75rem 1.75rem',
                    boxShadow: '0 4px 14px rgba(16, 185, 129, 0.35)',
                  }}
                >
                  {restockLoading ? 'Saving...' : '✓ Confirm Restock'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 2. DEDICATED ADD NEW ITEM MODAL (Add New Item)                             */}
      {/* ========================================================================= */}
      {showAddModal && (
        <div className="modal-backdrop" onClick={() => setShowAddModal(false)}>
          <div
            className="modal"
            style={{
              maxWidth: '800px',
              width: '95%',
              padding: '0',
              overflow: 'hidden',
              borderRadius: '1.25rem',
              boxShadow: '0 30px 60px -12px rgba(0, 0, 0, 0.7), 0 0 1px 1px rgba(255, 255, 255, 0.1)',
              border: '1px solid var(--border-color)',
            }}
            onClick={e => e.stopPropagation()}
          >
            {/* Large Header */}
            <div style={{
              padding: '1.75rem 2.25rem',
              borderBottom: '1px solid var(--border-color)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              backgroundColor: 'var(--bg-secondary)',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '1.125rem' }}>
                <div style={{
                  width: '50px',
                  height: '50px',
                  borderRadius: '0.875rem',
                  backgroundColor: 'var(--primary-light)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--primary)',
                }}>
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <line x1="12" y1="5" x2="12" y2="19" />
                    <line x1="5" y1="12" x2="19" y2="12" />
                  </svg>
                </div>
                <div>
                  <h2 style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                    Add New Item
                  </h2>
                </div>
              </div>
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => setShowAddModal(false)}
                style={{ padding: '0.45rem 0.8rem', borderRadius: '0.5rem', fontSize: '1.125rem' }}
              >
                ✕
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleAddItem}>
              <div style={{ padding: '2rem 2.25rem', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                {/* Row 1: Type & Code */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label" style={{ fontSize: '1.0625rem', fontWeight: 600 }}>
                      Item Category <span style={{ color: 'var(--danger)' }}>*</span>
                    </label>
                    <select
                      className="form-select"
                      value={addType}
                      onChange={e => {
                        const nextType = e.target.value;
                        setAddType(nextType);
                        setAddForm({ ...addForm, unit: nextType === 'RAW_MATERIAL' ? 'g' : 'pcs' });
                      }}
                      style={{ fontSize: '1rem', padding: '0.875rem 1.125rem', borderRadius: '0.625rem' }}
                    >
                      {categories.map(cat => (
                        <option key={cat.key} value={cat.key}>
                          {cat.label} ({cat.prefix_code})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label" style={{ fontSize: '1.0625rem', fontWeight: 600 }}>
                      Item Code
                    </label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder={`e.g. ${(categories.find(c => c.key === addType)?.prefix_code || 'ITEM')}-0001 (leave blank for auto)`}
                      value={addForm.code}
                      onChange={e => setAddForm({ ...addForm, code: e.target.value })}
                      style={{ fontSize: '1rem', padding: '0.875rem 1.125rem', borderRadius: '0.625rem' }}
                    />
                  </div>
                </div>

                {/* Row 2: Name */}
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label" style={{ fontSize: '1.0625rem', fontWeight: 600 }}>
                    Item Name <span style={{ color: 'var(--danger)' }}>*</span>
                  </label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. Wheat Flour, Granulated Sugar, Kraft Box 1 lb"
                    value={addForm.name}
                    onChange={e => setAddForm({ ...addForm, name: e.target.value })}
                    required
                    autoFocus
                    style={{ fontSize: '1.0625rem', padding: '0.875rem 1.125rem', borderRadius: '0.625rem' }}
                  />
                </div>

                {/* Row 3: Unit */}
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label" style={{ fontSize: '1.0625rem', fontWeight: 600 }}>
                    Unit of Measurement <span style={{ color: 'var(--danger)' }}>*</span>
                  </label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. g, kg, ml, L, pcs, box, bottle"
                    value={addForm.unit}
                    onChange={e => setAddForm({ ...addForm, unit: e.target.value })}
                    required
                    style={{ fontSize: '1rem', padding: '0.875rem 1.125rem', borderRadius: '0.625rem' }}
                  />
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginTop: '0.6rem' }}>
                    {commonUnits(addType).map(u => (
                      <button
                        key={u}
                        type="button"
                        onClick={() => setAddForm({ ...addForm, unit: u })}
                        style={{
                          background: addForm.unit === u ? 'var(--primary-light)' : 'var(--bg-primary)',
                          border: addForm.unit === u ? '1px solid var(--primary)' : '1px solid var(--border-color)',
                          color: addForm.unit === u ? 'var(--primary)' : 'var(--text-secondary)',
                          borderRadius: '0.5rem',
                          padding: '0.35rem 0.875rem',
                          fontSize: '0.875rem',
                          fontWeight: 500,
                          cursor: 'pointer',
                        }}
                      >
                        {u}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Row 4: Initial Stock & Expiry Date */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label" style={{ fontSize: '1.0625rem', fontWeight: 600 }}>
                      Initial Stock Quantity
                    </label>
                    <input
                      type="number"
                      className="form-input"
                      placeholder="0"
                      step="0.01"
                      value={addForm.stock_quantity}
                      onChange={e => setAddForm({ ...addForm, stock_quantity: e.target.value })}
                      style={{ fontSize: '1rem', padding: '0.875rem 1.125rem', borderRadius: '0.625rem' }}
                    />
                  </div>

                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label" style={{ fontSize: '1.0625rem', fontWeight: 600 }}>
                      Expiry Date
                    </label>
                    <input
                      type="date"
                      className="form-input"
                      value={addForm.expiry_date}
                      onChange={e => setAddForm({ ...addForm, expiry_date: e.target.value })}
                      style={{ fontSize: '1rem', padding: '0.875rem 1.125rem', borderRadius: '0.625rem' }}
                    />
                  </div>
                </div>

                {/* Row 5: Alert Settings */}
                <div style={{
                  backgroundColor: 'var(--bg-secondary)',
                  padding: '1.25rem',
                  borderRadius: '0.875rem',
                  border: '1px solid var(--border-color)',
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" strokeWidth="2">
                      <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                      <line x1="12" y1="9" x2="12" y2="13" />
                      <line x1="12" y1="17" x2="12.01" y2="17" />
                    </svg>
                    <span style={{ fontWeight: 700, fontSize: '1rem', color: 'var(--text-primary)' }}>
                      Alert Settings
                    </span>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem' }}>
                    <div className="form-group" style={{ margin: 0 }}>
                      <label className="form-label" style={{ fontSize: '0.9375rem', fontWeight: 600 }}>
                        Low Stock Threshold
                      </label>
                      <p style={{ margin: '0 0 0.5rem 0', color: 'var(--text-secondary)', fontSize: '0.8125rem', lineHeight: 1.4 }}>
                        Alert when stock ≤ this value
                      </p>
                      <input
                        type="number"
                        className="form-input"
                        min="0"
                        step="0.01"
                        placeholder="5"
                        value={addForm.min_stock}
                        onChange={e => setAddForm({ ...addForm, min_stock: e.target.value })}
                        style={{ fontSize: '1rem', padding: '0.75rem 1rem', borderRadius: '0.625rem' }}
                      />
                    </div>
                    <div className="form-group" style={{ margin: 0 }}>
                      <label className="form-label" style={{ fontSize: '0.9375rem', fontWeight: 600 }}>
                        Expiry Warning (Days)
                      </label>
                      <p style={{ margin: '0 0 0.5rem 0', color: 'var(--text-secondary)', fontSize: '0.8125rem', lineHeight: 1.4 }}>
                        Alert when expiry ≤ this many days
                      </p>
                      <input
                        type="number"
                        className="form-input"
                        min="1"
                        step="1"
                        placeholder="7"
                        value={addForm.expiry_alert_days}
                        onChange={e => setAddForm({ ...addForm, expiry_alert_days: e.target.value })}
                        style={{ fontSize: '1rem', padding: '0.75rem 1rem', borderRadius: '0.625rem' }}
                      />
                    </div>
                  </div>
                </div>

                {/* Row 6: Description */}
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label" style={{ fontSize: '1.0625rem', fontWeight: 600 }}>
                    Description / Notes
                  </label>
                  <textarea
                    className="form-input"
                    rows={3}
                    placeholder="Additional details or notes (optional)"
                    value={addForm.description}
                    onChange={e => setAddForm({ ...addForm, description: e.target.value })}
                    style={{ fontSize: '1rem', padding: '0.875rem 1.125rem', borderRadius: '0.625rem' }}
                  />
                </div>
              </div>

              <div className="modal-footer" style={{
                padding: '1.5rem 2.25rem',
                borderTop: '1px solid var(--border-color)',
                backgroundColor: 'var(--bg-secondary)',
              }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowAddModal(false)} style={{ padding: '0.75rem 1.5rem', fontSize: '1rem' }}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={addLoading} style={{ padding: '0.75rem 1.75rem', fontSize: '1rem' }}>
                  {addLoading ? 'Saving...' : '+ Add Item'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 3. EDIT ITEM MODAL (Edit Item Details)                                    */}
      {/* ========================================================================= */}
      {showEditModal && editingItem && (
        <div className="modal-backdrop" onClick={() => setShowEditModal(false)}>
          <div className="modal" style={{ maxWidth: '780px', width: '95%', borderRadius: '1.25rem', overflow: 'hidden' }} onClick={e => e.stopPropagation()}>
            <div className="modal-header" style={{ padding: '1.75rem 2.25rem' }}>
              <h2 className="modal-title" style={{ fontSize: '1.5rem', fontWeight: 700 }}>
                Edit Item
              </h2>
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => setShowEditModal(false)}
                style={{ padding: '0.45rem 0.8rem', borderRadius: '0.5rem', fontSize: '1.125rem' }}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleEditItem}>
              <div className="modal-body" style={{ padding: '2rem 2.25rem', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label" style={{ fontSize: '1.0625rem', fontWeight: 600 }}>Item Code</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. RM-0001"
                    value={editForm.code}
                    onChange={e => setEditForm({ ...editForm, code: e.target.value })}
                    style={{ fontSize: '1rem', padding: '0.875rem 1.125rem', borderRadius: '0.625rem' }}
                  />
                </div>

                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label" style={{ fontSize: '1.0625rem', fontWeight: 600 }}>Item Name <span style={{ color: 'var(--danger)' }}>*</span></label>
                  <input
                    type="text"
                    className="form-input"
                    value={editForm.name}
                    onChange={e => setEditForm({ ...editForm, name: e.target.value })}
                    required
                    style={{ fontSize: '1.0625rem', padding: '0.875rem 1.125rem', borderRadius: '0.625rem' }}
                  />
                </div>

                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label" style={{ fontSize: '1.0625rem', fontWeight: 600 }}>Unit of Measurement <span style={{ color: 'var(--danger)' }}>*</span></label>
                  <input
                    type="text"
                    className="form-input"
                    value={editForm.unit}
                    onChange={e => setEditForm({ ...editForm, unit: e.target.value })}
                    required
                    style={{ fontSize: '1rem', padding: '0.875rem 1.125rem', borderRadius: '0.625rem' }}
                  />
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginTop: '0.6rem' }}>
                    {commonUnits(editingItem.type).map(u => (
                      <button
                        key={u}
                        type="button"
                        onClick={() => setEditForm({ ...editForm, unit: u })}
                        style={{
                          background: editForm.unit === u ? 'var(--primary-light)' : 'var(--bg-primary)',
                          border: editForm.unit === u ? '1px solid var(--primary)' : '1px solid var(--border-color)',
                          color: editForm.unit === u ? 'var(--primary)' : 'var(--text-secondary)',
                          borderRadius: '0.5rem',
                          padding: '0.35rem 0.875rem',
                          fontSize: '0.875rem',
                          cursor: 'pointer',
                        }}
                      >
                        {u}
                      </button>
                    ))}
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label" style={{ fontSize: '1.0625rem', fontWeight: 600 }}>Current Stock Quantity</label>
                    <input
                      type="number"
                      className="form-input"
                      step="0.01"
                      value={editForm.stock_quantity}
                      onChange={e => setEditForm({ ...editForm, stock_quantity: e.target.value })}
                      style={{ fontSize: '1rem', padding: '0.875rem 1.125rem', borderRadius: '0.625rem' }}
                    />
                  </div>

                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label" style={{ fontSize: '1.0625rem', fontWeight: 600 }}>Expiry Date</label>
                    <input
                      type="date"
                      className="form-input"
                      value={editForm.expiry_date}
                      onChange={e => setEditForm({ ...editForm, expiry_date: e.target.value })}
                      style={{ fontSize: '1rem', padding: '0.875rem 1.125rem', borderRadius: '0.625rem' }}
                    />
                  </div>
                </div>

                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label" style={{ fontSize: '1.0625rem', fontWeight: 600 }}>Description / Notes</label>
                  <textarea
                    className="form-input"
                    rows={3}
                    placeholder="Additional details or notes (optional)"
                    value={editForm.description}
                    onChange={e => setEditForm({ ...editForm, description: e.target.value })}
                    style={{ fontSize: '1rem', padding: '0.875rem 1.125rem', borderRadius: '0.625rem' }}
                  />
                </div>
              </div>

              <div className="modal-footer" style={{ padding: '1.5rem 2.25rem' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowEditModal(false)} style={{ padding: '0.75rem 1.5rem', fontSize: '1rem' }}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={editLoading} style={{ padding: '0.75rem 1.75rem', fontSize: '1rem' }}>
                  {editLoading ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 4. DELETE CONFIRMATION MODAL                                              */}
      {/* ========================================================================= */}
      {deletingItem && (
        <div className="modal-backdrop" onClick={() => setDeletingItem(null)}>
          <div className="modal" style={{ maxWidth: '540px', width: '90%', borderRadius: '1.25rem' }} onClick={e => e.stopPropagation()}>
            <div className="modal-header" style={{ padding: '1.75rem 2rem' }}>
              <h2 className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', color: '#ef4444', fontSize: '1.375rem', fontWeight: 700 }}>
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                  <line x1="12" y1="9" x2="12" y2="13" />
                  <line x1="12" y1="17" x2="12.01" y2="16" />
                </svg>
                Confirm Delete Item
              </h2>
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => setDeletingItem(null)}
                style={{ padding: '0.45rem 0.8rem', borderRadius: '0.5rem', fontSize: '1.125rem' }}
              >
                ✕
              </button>
            </div>

            <div className="modal-body" style={{ padding: '1.75rem 2rem' }}>
              <p style={{ color: 'var(--text-primary)', marginBottom: '0.875rem', fontSize: '1.0625rem' }}>
                Are you sure you want to delete <strong>"{deletingItem.name}"</strong> from the inventory?
              </p>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.9375rem', lineHeight: '1.5' }}>
                This action cannot be undone.
              </p>
            </div>

            <div className="modal-footer" style={{ padding: '1.5rem 2rem' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setDeletingItem(null)}
                disabled={deleteLoading}
                style={{ padding: '0.75rem 1.5rem', fontSize: '1rem' }}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={handleDeleteItem}
                disabled={deleteLoading}
                style={{
                  backgroundColor: '#ef4444',
                  borderColor: '#ef4444',
                  color: '#ffffff',
                  padding: '0.75rem 1.75rem',
                  fontSize: '1rem',
                }}
              >
                {deleteLoading ? 'Deleting...' : 'Delete Item'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 5. CATEGORY MANAGEMENT MODAL (Add / View / Delete Categories)              */}
      {/* ========================================================================= */}
      {showCategoryModal && (
        <div className="modal-backdrop" onClick={() => setShowCategoryModal(false)}>
          <div
            className="modal"
            style={{
              maxWidth: '720px',
              width: '95%',
              padding: '0',
              overflow: 'hidden',
              borderRadius: '1.25rem',
              boxShadow: '0 30px 60px -12px rgba(0, 0, 0, 0.7), 0 0 1px 1px rgba(255, 255, 255, 0.1)',
              border: '1px solid var(--border-color)',
            }}
            onClick={e => e.stopPropagation()}
          >
            {/* Header */}
            <div style={{
              padding: '1.75rem 2.25rem',
              borderBottom: '1px solid var(--border-color)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              backgroundColor: 'var(--bg-secondary)',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '1.125rem' }}>
                <div style={{
                  width: '50px',
                  height: '50px',
                  borderRadius: '0.875rem',
                  backgroundColor: 'var(--primary-light)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--primary)',
                }}>
                  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <rect x="3" y="3" width="7" height="7" />
                    <rect x="14" y="3" width="7" height="7" />
                    <rect x="14" y="14" width="7" height="7" />
                    <rect x="3" y="14" width="7" height="7" />
                  </svg>
                </div>
                <div>
                  <h2 style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                    Manage Categories
                  </h2>
                </div>
              </div>
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => setShowCategoryModal(false)}
                style={{ padding: '0.45rem 0.8rem', borderRadius: '0.5rem', fontSize: '1.125rem' }}
              >
                ✕
              </button>
            </div>

            <div style={{ padding: '2rem 2.25rem', display: 'flex', flexDirection: 'column', gap: '2rem' }}>
              {/* Form: Add New Category */}
              <form onSubmit={handleCreateCategory}>
                <div style={{
                  backgroundColor: 'var(--bg-primary)',
                  padding: '1.5rem',
                  borderRadius: '0.875rem',
                  border: '1px solid var(--border-color)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '1.25rem',
                }}>
                  <h3 style={{ margin: 0, fontSize: '1.125rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                    Add New Category
                  </h3>

                  <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '1rem' }}>
                    <div className="form-group" style={{ margin: 0 }}>
                      <label className="form-label" style={{ fontSize: '0.9375rem', fontWeight: 600 }}>
                        Category Name <span style={{ color: 'var(--danger)' }}>*</span>
                      </label>
                      <input
                        type="text"
                        className="form-input"
                        placeholder="e.g. Dairy & Fresh, Consumables, Toppings"
                        value={categoryForm.label}
                        onChange={e => handleCategoryLabelChange(e.target.value)}
                        required
                        autoFocus
                        style={{ fontSize: '0.9375rem', padding: '0.75rem 1rem', borderRadius: '0.5rem' }}
                      />
                    </div>

                    <div className="form-group" style={{ margin: 0 }}>
                      <label className="form-label" style={{ fontSize: '0.9375rem', fontWeight: 600 }}>
                        Code Prefix
                      </label>
                      <input
                        type="text"
                        className="form-input"
                        placeholder="e.g. DF, CS, TP"
                        maxLength={6}
                        value={categoryForm.prefix_code}
                        onChange={e => setCategoryForm({ ...categoryForm, prefix_code: e.target.value.toUpperCase() })}
                        style={{ fontSize: '0.9375rem', padding: '0.75rem 1rem', borderRadius: '0.5rem', textTransform: 'uppercase' }}
                      />
                    </div>
                  </div>

                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label" style={{ fontSize: '0.9375rem', fontWeight: 600 }}>
                      Description (Optional)
                    </label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="Brief description of this category"
                      value={categoryForm.description}
                      onChange={e => setCategoryForm({ ...categoryForm, description: e.target.value })}
                      style={{ fontSize: '0.9375rem', padding: '0.75rem 1rem', borderRadius: '0.5rem' }}
                    />
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.25rem' }}>
                    <button
                      type="submit"
                      className="btn btn-primary"
                      disabled={categoryLoading || !categoryForm.label.trim()}
                      style={{
                        padding: '0.65rem 1.5rem',
                        fontSize: '0.9375rem',
                        fontWeight: 600,
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.5rem',
                      }}
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                        <line x1="12" y1="5" x2="12" y2="19" />
                        <line x1="5" y1="12" x2="19" y2="12" />
                      </svg>
                      {categoryLoading ? 'Creating...' : 'Create Category'}
                    </button>
                  </div>
                </div>
              </form>

              {/* List of Existing Categories */}
              <div>
                <h3 style={{ margin: '0 0 1rem 0', fontSize: '1.125rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                  Existing Categories ({categories.length})
                </h3>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                  {categories.map(cat => {
                    const itemCount = getItemsForCategory(cat.key).length;
                    return (
                      <div
                        key={cat.id || cat.key}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '0.875rem 1.25rem',
                          backgroundColor: 'var(--bg-primary)',
                          borderRadius: '0.75rem',
                          border: '1px solid var(--border-color)',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.875rem' }}>
                          <span style={{
                            fontFamily: 'monospace',
                            fontWeight: 700,
                            fontSize: '0.8125rem',
                            color: 'var(--primary)',
                            backgroundColor: 'var(--primary-light)',
                            padding: '0.25rem 0.5rem',
                            borderRadius: '0.35rem',
                          }}>
                            {cat.prefix_code || 'ITEM'}
                          </span>
                          <div>
                            <div style={{ fontWeight: 600, fontSize: '0.9375rem', color: 'var(--text-primary)' }}>
                              {cat.label}
                            </div>
                            {cat.description && (
                              <div style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)', marginTop: '0.15rem' }}>
                                {cat.description}
                              </div>
                            )}
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                          <span className="badge badge-secondary" style={{ fontSize: '0.8125rem', padding: '0.25rem 0.6rem' }}>
                            {itemCount} item(s)
                          </span>

                          {cat.is_system ? (
                            <span style={{
                              fontSize: '0.75rem',
                              fontWeight: 600,
                              color: 'var(--text-secondary)',
                              backgroundColor: 'rgba(255, 255, 255, 0.05)',
                              padding: '0.25rem 0.5rem',
                              borderRadius: '0.35rem',
                              border: '1px solid var(--border-color)',
                            }}>
                              System
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setCategoryToDelete(cat)}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.35rem',
                                padding: '0.35rem 0.65rem',
                                fontSize: '0.8125rem',
                                backgroundColor: 'rgba(239, 68, 68, 0.1)',
                                color: '#ef4444',
                                border: '1px solid rgba(239, 68, 68, 0.25)',
                                borderRadius: '0.4rem',
                                cursor: 'pointer',
                              }}
                              title="Delete category"
                            >
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <polyline points="3 6 5 6 21 6" />
                                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                              </svg>
                              Delete
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="modal-footer" style={{
              padding: '1.25rem 2.25rem',
              borderTop: '1px solid var(--border-color)',
              backgroundColor: 'var(--bg-secondary)',
              display: 'flex',
              justifyContent: 'flex-end',
            }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setShowCategoryModal(false)}
                style={{ padding: '0.65rem 1.5rem', fontSize: '0.9375rem' }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 6. DELETE CATEGORY CONFIRMATION MODAL                                     */}
      {/* ========================================================================= */}
      {categoryToDelete && (
        <div className="modal-backdrop" style={{ zIndex: 100000 }} onClick={() => setCategoryToDelete(null)}>
          <div className="modal" style={{ maxWidth: '520px', width: '90%', borderRadius: '1.25rem' }} onClick={e => e.stopPropagation()}>
            <div className="modal-header" style={{ padding: '1.75rem 2rem' }}>
              <h2 className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', color: '#ef4444', fontSize: '1.375rem', fontWeight: 700 }}>
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                  <line x1="12" y1="9" x2="12" y2="13" />
                  <line x1="12" y1="17" x2="12.01" y2="16" />
                </svg>
                Delete Category
              </h2>
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => setCategoryToDelete(null)}
                style={{ padding: '0.45rem 0.8rem', borderRadius: '0.5rem', fontSize: '1.125rem' }}
              >
                ✕
              </button>
            </div>

            <div className="modal-body" style={{ padding: '1.75rem 2rem' }}>
              {getItemsForCategory(categoryToDelete.key).length > 0 ? (
                <div>
                  <p style={{ color: 'var(--text-primary)', marginBottom: '0.875rem', fontSize: '1.0625rem' }}>
                    Cannot delete category <strong>"{categoryToDelete.label}"</strong> ({categoryToDelete.prefix_code}).
                  </p>
                  <div style={{
                    backgroundColor: 'rgba(239, 68, 68, 0.1)',
                    border: '1px solid rgba(239, 68, 68, 0.3)',
                    borderRadius: '0.5rem',
                    padding: '1rem',
                    color: '#fca5a5',
                    fontSize: '0.9375rem',
                    lineHeight: 1.5,
                  }}>
                    This category currently contains <strong>{getItemsForCategory(categoryToDelete.key).length} item(s)</strong>.
                    Please delete all items inside this category first before deleting the category.
                  </div>
                </div>
              ) : (
                <div>
                  <p style={{ color: 'var(--text-primary)', marginBottom: '0.875rem', fontSize: '1.0625rem' }}>
                    Are you sure you want to delete category <strong>"{categoryToDelete.label}"</strong> ({categoryToDelete.prefix_code})?
                  </p>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.9375rem', lineHeight: '1.5', margin: 0 }}>
                    This will remove the category and its tab from the inventory system. This action cannot be undone.
                  </p>
                </div>
              )}
            </div>

            <div className="modal-footer" style={{ padding: '1.5rem 2rem' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setCategoryToDelete(null)}
                disabled={deletingCatId === categoryToDelete.id}
                style={{ padding: '0.75rem 1.5rem', fontSize: '1rem' }}
              >
                {getItemsForCategory(categoryToDelete.key).length > 0 ? 'Close' : 'Cancel'}
              </button>

              {getItemsForCategory(categoryToDelete.key).length === 0 && (
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={handleConfirmDeleteCategory}
                  disabled={deletingCatId === categoryToDelete.id}
                  style={{
                    backgroundColor: '#ef4444',
                    borderColor: '#ef4444',
                    color: '#ffffff',
                    padding: '0.75rem 1.75rem',
                    fontSize: '1rem',
                  }}
                >
                  {deletingCatId === categoryToDelete.id ? 'Deleting...' : 'Confirm Delete Category'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 5. INVENTORY ALERT SETTINGS MODAL (GEAR ICON)                             */}
      {/* ========================================================================= */}
      {showSettingsModal && (
        <div className="modal-backdrop" onClick={() => setShowSettingsModal(false)}>
          <div
            className="modal"
            style={{
              maxWidth: '520px',
              width: '90%',
              padding: 0,
              overflow: 'hidden',
              borderRadius: '1.25rem',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.7)',
              border: '1px solid var(--border-color)',
            }}
            onClick={e => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div style={{
              padding: '1.5rem 1.75rem',
              borderBottom: '1px solid var(--border-color)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              backgroundColor: 'var(--bg-secondary)',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <div style={{
                  width: '42px',
                  height: '42px',
                  borderRadius: '0.75rem',
                  backgroundColor: 'var(--primary-light)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--primary)',
                }}>
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="12" cy="12" r="3" />
                    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
                  </svg>
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                    Inventory Alert Settings
                  </h3>
                  <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                    Configure automatic warnings for low stock & expiring items
                  </p>
                </div>
              </div>
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => setShowSettingsModal(false)}
                style={{ padding: '0.35rem 0.65rem', borderRadius: '0.5rem', fontSize: '1rem' }}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveAlertSettings}>
              <div style={{ padding: '1.75rem', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                
                {/* 1. Low Stock Alert Section */}
                <div style={{
                  backgroundColor: 'var(--bg-secondary)',
                  padding: '1.25rem',
                  borderRadius: '0.875rem',
                  border: '1px solid var(--border-color)',
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" strokeWidth="2.5">
                      <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                      <line x1="12" y1="9" x2="12" y2="13" />
                      <line x1="12" y1="17" x2="12.01" y2="17" />
                    </svg>
                    <label style={{ fontWeight: 700, fontSize: '1rem', color: 'var(--text-primary)', margin: 0 }}>
                      Low Stock Alert Threshold
                    </label>
                  </div>
                  <p style={{ margin: '0 0 0.875rem 0', color: 'var(--text-secondary)', fontSize: '0.875rem', lineHeight: 1.4 }}>
                    Highlight items with <strong>"Low stock"</strong> warning when stock quantity is less than or equal to:
                  </p>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.75rem' }}>
                    <div style={{ position: 'relative', flex: 1 }}>
                      <input
                        type="number"
                        min="0"
                        max="1000000"
                        className="form-input"
                        value={tempLowStockQty}
                        onChange={(e) => setTempLowStockQty(e.target.value)}
                        placeholder="e.g. 5"
                        style={{ fontSize: '1.0625rem', padding: '0.65rem 1rem', paddingRight: '4.5rem', fontWeight: 600 }}
                        required
                      />
                      <span style={{ position: 'absolute', right: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)', fontWeight: 600, fontSize: '0.875rem' }}>
                        Units
                      </span>
                    </div>
                  </div>

                  {/* Quick selection presets for Low Stock */}
                  <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: 500, marginRight: '0.25rem' }}>Presets:</span>
                    {[1, 3, 5, 10, 20, 50].map((qty) => (
                      <button
                        key={qty}
                        type="button"
                        onClick={() => setTempLowStockQty(String(qty))}
                        style={{
                          padding: '0.25rem 0.65rem',
                          borderRadius: '0.375rem',
                          border: tempLowStockQty === String(qty) ? '1px solid #f59e0b' : '1px solid var(--border-color)',
                          backgroundColor: tempLowStockQty === String(qty) ? 'rgba(245, 158, 11, 0.15)' : 'rgba(255, 255, 255, 0.04)',
                          color: tempLowStockQty === String(qty) ? '#f59e0b' : 'var(--text-secondary)',
                          fontSize: '0.8125rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        ≤ {qty}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 2. Expiry Warning Alert Section */}
                <div style={{
                  backgroundColor: 'var(--bg-secondary)',
                  padding: '1.25rem',
                  borderRadius: '0.875rem',
                  border: '1px solid var(--border-color)',
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" strokeWidth="2">
                      <circle cx="12" cy="12" r="10" />
                      <polyline points="12 6 12 12 16 14" />
                    </svg>
                    <label style={{ fontWeight: 700, fontSize: '1rem', color: 'var(--text-primary)', margin: 0 }}>
                      Expiry Warning Threshold
                    </label>
                  </div>
                  <p style={{ margin: '0 0 0.875rem 0', color: 'var(--text-secondary)', fontSize: '0.875rem', lineHeight: 1.4 }}>
                    Highlight items with <strong>"Expiring Soon"</strong> badge when expiry date is within:
                  </p>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.75rem' }}>
                    <div style={{ position: 'relative', flex: 1 }}>
                      <input
                        type="number"
                        min="1"
                        max="3650"
                        className="form-input"
                        value={tempExpiryAlertDays}
                        onChange={(e) => setTempExpiryAlertDays(e.target.value)}
                        placeholder="e.g. 7 (leave empty to disable)"
                        style={{ fontSize: '1.0625rem', padding: '0.65rem 1rem', paddingRight: '4.5rem', fontWeight: 600 }}
                      />
                      <span style={{ position: 'absolute', right: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)', fontWeight: 600, fontSize: '0.875rem' }}>
                        Days
                      </span>
                    </div>
                  </div>

                  {/* Quick selection presets for Expiry */}
                  <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: 500, marginRight: '0.25rem' }}>Presets:</span>
                    {[3, 7, 14, 30, 60, 90].map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setTempExpiryDays(String(d))}
                        style={{
                          padding: '0.25rem 0.65rem',
                          borderRadius: '0.375rem',
                          border: tempExpiryAlertDays === String(d) ? '1px solid #f59e0b' : '1px solid var(--border-color)',
                          backgroundColor: tempExpiryAlertDays === String(d) ? 'rgba(245, 158, 11, 0.15)' : 'rgba(255, 255, 255, 0.04)',
                          color: tempExpiryAlertDays === String(d) ? '#f59e0b' : 'var(--text-secondary)',
                          fontSize: '0.8125rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        {d}d
                      </button>
                    ))}
                  </div>
                </div>

              </div>

              {/* Modal Footer */}
              <div className="modal-footer" style={{ padding: '1.25rem 1.75rem' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowSettingsModal(false)}
                  style={{ padding: '0.65rem 1.25rem' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{
                    padding: '0.65rem 1.75rem',
                    fontWeight: 600,
                    boxShadow: '0 4px 14px rgba(99, 102, 241, 0.3)',
                  }}
                >
                  Save Settings
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 6. ITEM-SPECIFIC ALERT SETTINGS MODAL                                    */}
      {/* ========================================================================= */}
      {showItemSettingsModal && editingItemSettings && (
        <div className="modal-backdrop" onClick={() => setShowItemSettingsModal(false)}>
          <div
            className="modal"
            style={{
              maxWidth: '520px',
              width: '90%',
              padding: 0,
              overflow: 'hidden',
              borderRadius: '1.25rem',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.7)',
              border: '1px solid var(--border-color)',
            }}
            onClick={e => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div style={{
              padding: '1.5rem 1.75rem',
              borderBottom: '1px solid var(--border-color)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              backgroundColor: 'var(--bg-secondary)',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <div style={{
                  width: '42px',
                  height: '42px',
                  borderRadius: '0.75rem',
                  backgroundColor: 'var(--primary-light)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--primary)',
                }}>
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="12" cy="12" r="3" />
                    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
                  </svg>
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                    Item Alert Settings
                  </h3>
                  <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                    {editingItemSettings.name}
                  </p>
                </div>
              </div>
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => setShowItemSettingsModal(false)}
                style={{ padding: '0.35rem 0.65rem', borderRadius: '0.5rem', fontSize: '1rem' }}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveItemSettings}>
              <div style={{ padding: '1.75rem', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>

                {/* 1. Low Stock Alert Section */}
                <div style={{
                  backgroundColor: 'var(--bg-secondary)',
                  padding: '1.25rem',
                  borderRadius: '0.875rem',
                  border: '1px solid var(--border-color)',
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" strokeWidth="2.5">
                      <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                      <line x1="12" y1="9" x2="12" y2="13" />
                      <line x1="12" y1="17" x2="12.01" y2="17" />
                    </svg>
                    <label style={{ fontWeight: 700, fontSize: '1rem', color: 'var(--text-primary)', margin: 0 }}>
                      Min Stock Threshold
                    </label>
                  </div>
                  <p style={{ margin: '0 0 0.875rem 0', color: 'var(--text-secondary)', fontSize: '0.875rem', lineHeight: 1.4 }}>
                    Show <strong>"Low stock"</strong> warning when quantity ≤
                  </p>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.75rem' }}>
                    <div style={{ position: 'relative', flex: 1 }}>
                      <input
                        type="number"
                        min="0"
                        max="1000000"
                        step="0.01"
                        className="form-input"
                        value={itemMinStock}
                        onChange={(e) => setItemMinStock(e.target.value)}
                        placeholder="e.g. 5 (leave empty to disable)"
                        style={{ fontSize: '1.0625rem', padding: '0.65rem 1rem', paddingRight: '4.5rem', fontWeight: 600 }}
                      />
                      <span style={{ position: 'absolute', right: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)', fontWeight: 600, fontSize: '0.875rem' }}>
                        Units
                      </span>
                    </div>
                  </div>

                  {/* Quick selection presets */}
                  <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: 500, marginRight: '0.25rem' }}>Presets:</span>
                    {[1, 3, 5, 10, 20, 50].map((qty) => (
                      <button
                        key={qty}
                        type="button"
                        onClick={() => setItemMinStock(String(qty))}
                        style={{
                          padding: '0.25rem 0.65rem',
                          borderRadius: '0.375rem',
                          border: itemMinStock === String(qty) ? '1px solid #f59e0b' : '1px solid var(--border-color)',
                          backgroundColor: itemMinStock === String(qty) ? 'rgba(245, 158, 11, 0.15)' : 'rgba(255, 255, 255, 0.04)',
                          color: itemMinStock === String(qty) ? '#f59e0b' : 'var(--text-secondary)',
                          fontSize: '0.8125rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        ≤ {qty}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 2. Expiry Warning Alert Section */}
                <div style={{
                  backgroundColor: 'var(--bg-secondary)',
                  padding: '1.25rem',
                  borderRadius: '0.875rem',
                  border: '1px solid var(--border-color)',
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" strokeWidth="2">
                      <circle cx="12" cy="12" r="10" />
                      <polyline points="12 6 12 12 16 14" />
                    </svg>
                    <label style={{ fontWeight: 700, fontSize: '1rem', color: 'var(--text-primary)', margin: 0 }}>
                      Expiry Alert Days
                    </label>
                  </div>
                  <p style={{ margin: '0 0 0.875rem 0', color: 'var(--text-secondary)', fontSize: '0.875rem', lineHeight: 1.4 }}>
                    Show <strong>"Expiring Soon"</strong> badge when expiry within:
                  </p>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.75rem' }}>
                    <div style={{ position: 'relative', flex: 1 }}>
                      <input
                        type="number"
                        min="1"
                        max="3650"
                        className="form-input"
                        value={itemExpiryAlertDays}
                        onChange={(e) => setItemExpiryAlertDays(e.target.value)}
                        placeholder="e.g. 7 (leave empty to disable)"
                        style={{ fontSize: '1.0625rem', padding: '0.65rem 1rem', paddingRight: '4.5rem', fontWeight: 600 }}
                      />
                      <span style={{ position: 'absolute', right: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)', fontWeight: 600, fontSize: '0.875rem' }}>
                        Days
                      </span>
                    </div>
                  </div>

                  {/* Quick selection presets */}
                  <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: 500, marginRight: '0.25rem' }}>Presets:</span>
                    {[3, 7, 14, 30, 60, 90].map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setItemExpiryAlertDays(String(d))}
                        style={{
                          padding: '0.25rem 0.65rem',
                          borderRadius: '0.375rem',
                          border: itemExpiryAlertDays === String(d) ? '1px solid #f59e0b' : '1px solid var(--border-color)',
                          backgroundColor: itemExpiryAlertDays === String(d) ? 'rgba(245, 158, 11, 0.15)' : 'rgba(255, 255, 255, 0.04)',
                          color: itemExpiryAlertDays === String(d) ? '#f59e0b' : 'var(--text-secondary)',
                          fontSize: '0.8125rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        {d}d
                      </button>
                    ))}
                  </div>
                </div>

              </div>

              {/* Modal Footer */}
              <div className="modal-footer" style={{ padding: '1.25rem 1.75rem' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowItemSettingsModal(false)}
                  disabled={itemSettingsLoading}
                  style={{ padding: '0.65rem 1.25rem' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={itemSettingsLoading}
                  style={{
                    padding: '0.65rem 1.75rem',
                    fontWeight: 600,
                    boxShadow: '0 4px 14px rgba(99, 102, 241, 0.3)',
                  }}
                >
                  {itemSettingsLoading ? 'Saving...' : 'Save Settings'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
};
