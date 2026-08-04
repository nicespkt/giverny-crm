import { useState, useEffect } from 'react';
import { inventoryAPI } from '../services/api';
import type { Ingredient } from '../types';
import { Layout } from '../components/Layout';

export const InventoryRequest = () => {
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [selectedItems, setSelectedItems] = useState<{ingredient_id: number; quantity: number; name: string; unit: string}[]>([]);
  const [notes, setNotes] = useState('');
  
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    const fetchStock = async () => {
      try {
        const { data } = await inventoryAPI.getStock();
        setIngredients(data);
      } catch (err) {
        console.error('Failed to load ingredients', err);
      } finally {
        setLoading(false);
      }
    };
    fetchStock();
  }, []);

  const handleAddItem = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const id = parseInt(e.target.value);
    if (!id) return;
    
    if (selectedItems.find(item => item.ingredient_id === id)) return; // Already added
    
    const ingredient = ingredients.find(i => i.id === id);
    if (ingredient) {
      setSelectedItems([...selectedItems, {
        ingredient_id: ingredient.id,
        quantity: 1,
        name: ingredient.name,
        unit: ingredient.unit
      }]);
    }
    
    e.target.value = ''; // Reset select
  };

  const handleQuantityChange = (id: number, quantity: string) => {
    const val = parseFloat(quantity);
    setSelectedItems(selectedItems.map(item => 
      item.ingredient_id === id ? { ...item, quantity: isNaN(val) ? 0 : val } : item
    ));
  };

  const handleRemoveItem = (id: number) => {
    setSelectedItems(selectedItems.filter(item => item.ingredient_id !== id));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedItems.length === 0) {
      alert('Please select at least one item to request.');
      return;
    }
    
    if (selectedItems.some(item => item.quantity <= 0)) {
      alert('All quantities must be greater than zero.');
      return;
    }

    try {
      setIsSubmitting(true);
      await inventoryAPI.createRequest({
        notes,
        items: selectedItems.map(item => ({
          ingredient_id: item.ingredient_id,
          quantity: item.quantity
        }))
      });
      
      setSuccessMsg('Request submitted successfully!');
      setSelectedItems([]);
      setNotes('');
      
      setTimeout(() => setSuccessMsg(''), 3000);
    } catch (err) {
      alert('Failed to submit request');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) return <div className="p-4">Loading...</div>;

  return (
    <Layout>
      <div className="page-container p-6 max-w-4xl mx-auto">
        <h1 className="text-2xl font-bold text-gray-800 dark:text-white mb-6">Inventory Request (เบิกของ)</h1>

      {successMsg && (
        <div className="bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded mb-6">
          {successMsg}
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-6 border border-gray-200 dark:border-gray-700">
        
        <div className="mb-6">
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            Select item to withdraw
          </label>
          <select 
            className="form-input" 
            onChange={handleAddItem}
            defaultValue=""
          >
            <option value="" disabled>-- Select an item --</option>
            {ingredients.map(item => (
              <option key={item.id} value={item.id}>
                {item.name} (In stock: {Number(item.stock_quantity).toLocaleString()} {item.unit})
              </option>
            ))}
          </select>
        </div>

        {selectedItems.length > 0 && (
          <div className="mb-6">
            <h3 className="text-lg font-medium text-gray-800 dark:text-white mb-3">Selected Items</h3>
            <div className="border border-gray-200 dark:border-gray-700 rounded-md overflow-hidden">
              <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
                <thead className="bg-gray-50 dark:bg-gray-700/50">
                  <tr>
                    <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Item</th>
                    <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Quantity</th>
                    <th className="px-4 py-2 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Remove</th>
                  </tr>
                </thead>
                <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                  {selectedItems.map(item => (
                    <tr key={item.ingredient_id}>
                      <td className="px-4 py-3 text-sm text-gray-900 dark:text-white font-medium">
                        {item.name}
                      </td>
                      <td className="px-4 py-3 text-sm">
                        <div className="flex items-center gap-2">
                          <input 
                            type="number"
                            className="form-input w-24 px-2 py-1"
                            value={item.quantity || ''}
                            onChange={(e) => handleQuantityChange(item.ingredient_id, e.target.value)}
                            step="0.01"
                            min="0.01"
                            required
                          />
                          <span className="text-gray-500 dark:text-gray-400">{item.unit}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button 
                          type="button"
                          onClick={() => handleRemoveItem(item.ingredient_id)}
                          className="text-red-500 hover:text-red-700 font-medium text-sm"
                        >
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="mb-6">
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            Notes / Reason (Optional)
          </label>
          <textarea 
            className="form-input"
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g. For today's baking..."
          />
        </div>

        <div className="flex justify-end">
          <button 
            type="submit" 
            className="btn-primary"
            disabled={isSubmitting || selectedItems.length === 0}
          >
            {isSubmitting ? 'Submitting...' : 'Submit Request'}
          </button>
        </div>

      </form>
    </div>
    </Layout>
  );
};
