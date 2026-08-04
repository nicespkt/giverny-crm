import { useState, useEffect } from 'react';
import { inventoryAPI } from '../services/api';
import type { MaterialRequest } from '../types';
import { Layout } from '../components/Layout';

export const InventoryIssuance = () => {
  const [requests, setRequests] = useState<MaterialRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchRequests = async () => {
    try {
      const { data } = await inventoryAPI.getRequests();
      setRequests(data);
    } catch (err) {
      setError('Failed to load request queue');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRequests();
    
    // Polling every 15 seconds
    const interval = setInterval(fetchRequests, 15000);
    return () => clearInterval(interval);
  }, []);

  const handleFulfill = async (id: number) => {
    if (!window.confirm('Are you sure you want to fulfill this request? This will deduct the stock automatically.')) {
      return;
    }

    try {
      await inventoryAPI.fulfillRequest(id);
      fetchRequests();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to fulfill request');
    }
  };

  if (loading && requests.length === 0) return <div className="p-4">Loading queue...</div>;

  const pendingRequests = requests.filter(r => r.status === 'PENDING');
  const historyRequests = requests.filter(r => r.status !== 'PENDING');

  return (
    <Layout>
      <div className="page-container p-6 max-w-7xl mx-auto">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-2xl font-bold text-gray-800 dark:text-white">Inventory Issuance (คิวเบิกของ)</h1>
      </div>

      {error && (
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
          {error}
        </div>
      )}

      {/* Pending Section */}
      <div className="mb-10">
        <h2 className="text-xl font-bold text-gray-800 dark:text-white mb-4">Pending Requests</h2>
        {pendingRequests.length === 0 ? (
          <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-6 text-center text-gray-500 dark:text-gray-400 border border-gray-200 dark:border-gray-700">
            No pending requests.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {pendingRequests.map(req => (
              <div key={req.id} className="bg-white dark:bg-gray-800 rounded-lg shadow border-l-4 border-yellow-500 overflow-hidden flex flex-col">
                <div className="p-4 border-b border-gray-100 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-750 flex justify-between items-start">
                  <div>
                    <div className="text-sm text-gray-500 dark:text-gray-400">Request #{req.id}</div>
                    <div className="font-semibold text-gray-800 dark:text-white">By: {req.requested_by_username}</div>
                  </div>
                  <span className="px-2 py-1 bg-yellow-100 text-yellow-800 text-xs font-semibold rounded-full">
                    {req.status}
                  </span>
                </div>
                
                <div className="p-4 flex-grow">
                  <div className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-2">Items Requested:</div>
                  <ul className="space-y-1 mb-4">
                    {req.items?.map(item => (
                      <li key={item.id} className="text-sm text-gray-800 dark:text-gray-200 flex justify-between">
                        <span>• {item.ingredient_name}</span>
                        <span className="font-medium">{item.quantity} {item.unit}</span>
                      </li>
                    ))}
                  </ul>
                  
                  {req.notes && (
                    <div className="text-sm bg-yellow-50 dark:bg-yellow-900/20 text-yellow-800 dark:text-yellow-200 p-2 rounded">
                      <span className="font-medium">Notes:</span> {req.notes}
                    </div>
                  )}
                </div>

                <div className="p-4 bg-gray-50 dark:bg-gray-700/50 mt-auto border-t border-gray-100 dark:border-gray-700">
                  <button 
                    onClick={() => handleFulfill(req.id)}
                    className="w-full bg-green-600 hover:bg-green-700 text-white font-medium py-2 px-4 rounded transition-colors"
                  >
                    Fulfill & Deduct Stock
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* History Section */}
      <div>
        <h2 className="text-xl font-bold text-gray-800 dark:text-white mb-4">Request History</h2>
        
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm overflow-hidden border border-gray-200 dark:border-gray-700">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
              <thead className="bg-gray-50 dark:bg-gray-700/50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">ID</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Date</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Requested By</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Items</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Status</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Fulfilled By</th>
                </tr>
              </thead>
              <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                {historyRequests.map((req) => (
                  <tr key={req.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors">
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-white">
                      #{req.id}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
                      {new Date(req.created_at).toLocaleString()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                      {req.requested_by_username}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500 dark:text-gray-400">
                      {req.items?.map(i => `${i.ingredient_name} (${i.quantity})`).join(', ')}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm">
                      <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${
                        req.status === 'COMPLETED' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                      }`}>
                        {req.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
                      {req.fulfilled_by_username || '-'}
                    </td>
                  </tr>
                ))}
                {historyRequests.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-6 py-10 text-center text-gray-500 dark:text-gray-400">
                      No request history found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
      
    </div>
    </Layout>
  );
};
