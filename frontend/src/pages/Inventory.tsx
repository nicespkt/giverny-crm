import { useState, useEffect } from 'react';
import { inventoryAPI } from '../services/api';
import type { Ingredient } from '../types';
import { Layout } from '../components/Layout';

export const Inventory = () => {
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  // Editing state
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editQuantity, setEditQuantity] = useState<string>('');

  const fetchStock = async () => {
    try {
      const { data } = await inventoryAPI.getStock();
      setIngredients(data);
    } catch (err) {
      setError('Failed to load inventory data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStock();
  }, []);

  const handleEditClick = (ingredient: Ingredient) => {
    setEditingId(ingredient.id);
    setEditQuantity(ingredient.stock_quantity.toString());
  };

  const handleSaveStock = async (id: number) => {
    try {
      const quantity = parseFloat(editQuantity);
      if (isNaN(quantity)) {
        alert('Please enter a valid number');
        return;
      }
      
      await inventoryAPI.updateStock(id, quantity);
      setEditingId(null);
      fetchStock();
    } catch (err) {
      alert('Failed to update stock');
    }
  };

  if (loading) return <div className="p-4">Loading inventory...</div>;

  return (
    <Layout>
      <div className="page-container p-6 max-w-7xl mx-auto">
        <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold text-gray-800 dark:text-white">Inventory Stock</h1>
      </div>

      {error && (
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
          {error}
        </div>
      )}

      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm overflow-hidden border border-gray-200 dark:border-gray-700">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
            <thead className="bg-gray-50 dark:bg-gray-700/50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Item Name</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Current Stock</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Unit</th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
              {ingredients.map((item) => (
                <tr key={item.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors">
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-white">
                    {item.name}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
                    {editingId === item.id ? (
                      <input 
                        type="number"
                        className="form-input w-24 px-2 py-1"
                        value={editQuantity}
                        onChange={(e) => setEditQuantity(e.target.value)}
                        step="0.01"
                      />
                    ) : (
                      <span className={item.stock_quantity <= 0 ? 'text-red-500 font-bold' : ''}>
                        {Number(item.stock_quantity).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}
                      </span>
                    )}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
                    {item.unit}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    {editingId === item.id ? (
                      <div className="flex justify-end gap-2">
                        <button 
                          onClick={() => setEditingId(null)}
                          className="text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"
                        >
                          Cancel
                        </button>
                        <button 
                          onClick={() => handleSaveStock(item.id)}
                          className="text-blue-600 hover:text-blue-900 dark:text-blue-400 dark:hover:text-blue-300 font-semibold"
                        >
                          Save
                        </button>
                      </div>
                    ) : (
                      <button 
                        onClick={() => handleEditClick(item)}
                        className="text-blue-600 hover:text-blue-900 dark:text-blue-400 dark:hover:text-blue-300"
                      >
                        Adjust Stock
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {ingredients.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-6 py-10 text-center text-gray-500 dark:text-gray-400">
                    No items in inventory. Add ingredients in Menu Management first.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
    </Layout>
  );
};
