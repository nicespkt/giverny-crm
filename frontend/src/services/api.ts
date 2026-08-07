import axios from 'axios';
import type {
  LoginResponse,
  User,
  Permission,
  Ingredient,
  CreateIngredientDTO,
  UpdateIngredientDTO,
  PackageItem,
  CreatePackageDTO,
  UpdatePackageDTO,
  MenuItem,
  CreateMenuDTO,
  UpdateMenuDTO,
  Order,
  CreateOrderDTO,
  ProductionQueueItem,
  MaterialRequest,
  CreateMaterialRequestDTO,
  InventoryCategory,
  CreateInventoryCategoryDTO
} from '../types';

const API_BASE = '/api';

const api = axios.create({
  baseURL: API_BASE,
  headers: {
    'Content-Type': 'application/json',
    'ngrok-skip-browser-warning': 'true',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const authAPI = {
  login: (username: string, password: string) =>
    api.post<LoginResponse>('/auth/login', { username, password }),

  getMe: () =>
    api.get<User>('/auth/me'),

  changePassword: (data: { currentPassword: string; newPassword: string }) =>
    api.post('/auth/change-password', data),
};

export const usersAPI = {
  getAll: () =>
    api.get<User[]>('/users'),

  create: (data: { username: string; email: string; password: string; permissions: Permission[] }) =>
    api.post<User>('/users', data),

  update: (id: number, data: { permissions?: Permission[]; password?: string }) =>
    api.patch<User>(`/users/${id}`, data),

  delete: (id: number) =>
    api.delete(`/users/${id}`),
};

export const ingredientsAPI = {
  getAll: () =>
    api.get<Ingredient[]>('/ingredients'),

  getById: (id: number) =>
    api.get<Ingredient>(`/ingredients/${id}`),

  create: (data: CreateIngredientDTO) =>
    api.post<Ingredient>('/ingredients', data),

  update: (id: number, data: UpdateIngredientDTO) =>
    api.patch<Ingredient>(`/ingredients/${id}`, data),

  delete: (id: number) =>
    api.delete(`/ingredients/${id}`),
};

export const menusAPI = {
  getAll: () =>
    api.get<MenuItem[]>('/menus'),

  getById: (id: number) =>
    api.get<MenuItem>(`/menus/${id}`),

  create: (data: CreateMenuDTO) =>
    api.post<MenuItem>('/menus', data),

  update: (id: number, data: UpdateMenuDTO) =>
    api.put<MenuItem>(`/menus/${id}`, data),

  delete: (id: number) =>
    api.delete(`/menus/${id}`),
};

export const ordersAPI = {
  getAll: () =>
    api.get<Order[]>('/orders'),

  getById: (id: number) =>
    api.get<Order>(`/orders/${id}`),

  create: (data: CreateOrderDTO) =>
    api.post<Order>('/orders', data),

  delete: (id: number) =>
    api.delete(`/orders/${id}`),
};

export const productionAPI = {
  getQueue: () =>
    api.get<ProductionQueueItem[]>('/production/queue'),

  accept: (id: number) =>
    api.post(`/production/${id}/accept`),

  complete: (id: number, notes?: string) =>
    api.post(`/production/${id}/complete`, { notes }),
};

export const inventoryAPI = {
  getStock: () =>
    api.get<Ingredient[]>('/inventory/stock'),

  updateStock: (id: number, stock_quantity: number) =>
    api.put<Ingredient>(`/inventory/stock/${id}`, { stock_quantity }),

  // Categories
  getCategories: () =>
    api.get<InventoryCategory[]>('/inventory/categories'),

  createCategory: (data: CreateInventoryCategoryDTO) =>
    api.post<InventoryCategory>('/inventory/categories', data),

  deleteCategory: (id: number) =>
    api.delete(`/inventory/categories/${id}`),

  // Packages
  getPackages: () =>
    api.get<PackageItem[]>('/inventory/packages'),

  createPackage: (data: CreatePackageDTO) =>
    api.post<PackageItem>('/inventory/packages', data),

  updatePackage: (id: number, data: UpdatePackageDTO) =>
    api.put<PackageItem>(`/inventory/packages/${id}`, data),

  updatePackageStock: (id: number, stock_quantity: number) =>
    api.put<PackageItem>(`/inventory/packages/${id}`, { stock_quantity }),

  deletePackage: (id: number) =>
    api.delete(`/inventory/packages/${id}`),

  // Restock (Add quantity to existing stock and optionally update expiry date)
  restock: (data: { type: string; id: number; add_quantity: number; expiry_date?: string }) =>
    api.post('/inventory/restock', data),

  // Material Requests
  createRequest: (data: CreateMaterialRequestDTO) =>
    api.post<{ id: number }>('/inventory/request', data),

  getRequests: () =>
    api.get<MaterialRequest[]>('/inventory/request'),

  cancelRequest: (id: number) =>
    api.post(`/inventory/request/${id}/cancel`),
  acceptRequest: (id: number) =>
    api.post(`/inventory/request/${id}/accept`),
  fulfillRequest: (id: number) =>
    api.post<{ success: boolean }>(`/inventory/request/${id}/fulfill`),
};

export default api;
