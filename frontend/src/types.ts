export const Permission = {
  DASHBOARD: 'DASHBOARD',
  ORDERS: 'ORDERS',
  PRODUCTION: 'PRODUCTION',
  MENU_MANAGEMENT: 'MENU_MANAGEMENT',
  USER_MANAGEMENT: 'USER_MANAGEMENT',
  INVENTORY: 'INVENTORY',
  INVENTORY_REQUEST: 'INVENTORY_REQUEST',
  INVENTORY_ISSUANCE: 'INVENTORY_ISSUANCE'
} as const;

export type Permission = typeof Permission[keyof typeof Permission];

export interface User {
  id: number;
  username: string;
  email: string;
  permissions: Permission[];
  created_at: string;
  updated_at: string;
}

export interface LoginResponse {
  token: string;
  user: User;
}

export interface AuthContextType {
  user: User | null;
  token: string | null;
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
  isLoading: boolean;
}

export interface InventoryCategory {
  id: number;
  key: string;
  label: string;
  prefix_code: string;
  description?: string;
  is_system: boolean;
  created_at: string;
}

export interface CreateInventoryCategoryDTO {
  label: string;
  prefix_code?: string;
  description?: string;
}

export interface Ingredient {
  id: number;
  code?: string;
  name: string;
  unit: string;
  cost_per_unit: number;
  stock_quantity: number;
  min_stock?: number;
  expiry_alert_days?: number;
  type: string;
  expiry_date?: string;
  description?: string;
  created_at: string;
  updated_at: string;
}

export interface MaterialRequestItem {
  id: number;
  request_id: number;
  ingredient_id: number;
  quantity: number;
  ingredient_name?: string;
  unit?: string;
}

export interface MaterialRequest {
  id: number;
  user_id: number;
  fulfilled_by?: number;
  requested_by_username?: string;
  fulfilled_by_username?: string;
  status: string;
  notes?: string;
  order_id?: number;
  order_number?: string;
  items?: MaterialRequestItem[];
  created_at: string;
  updated_at: string;
}

export interface CreateMaterialRequestDTO {
  notes?: string;
  order_id?: number;
  items: {
    ingredient_id: number;
    quantity: number;
  }[];
}

export interface CreateIngredientDTO {
  code?: string;
  name: string;
  unit: string;
  cost_per_unit?: number;
  stock_quantity?: number;
  min_stock?: number;
  expiry_alert_days?: number;
  type?: string;
  expiry_date?: string;
  description?: string;
}

export interface UpdateIngredientDTO {
  code?: string;
  name?: string;
  unit?: string;
  cost_per_unit?: number;
  stock_quantity?: number;
  min_stock?: number;
  expiry_alert_days?: number;
  type?: string;
  expiry_date?: string;
  description?: string;
}

export interface PackageItem {
  id: number;
  code?: string;
  name: string;
  unit: string;
  cost_per_unit: number;
  stock_quantity: number;
  min_stock?: number;
  expiry_alert_days?: number;
  expiry_date?: string;
  description?: string;
  created_at: string;
  updated_at: string;
}

export interface CreatePackageDTO {
  code?: string;
  name: string;
  unit: string;
  cost_per_unit?: number;
  stock_quantity?: number;
  min_stock?: number;
  expiry_alert_days?: number;
  expiry_date?: string;
  description?: string;
}

export interface UpdatePackageDTO {
  code?: string;
  name?: string;
  unit?: string;
  cost_per_unit?: number;
  stock_quantity?: number;
  min_stock?: number;
  expiry_alert_days?: number;
  expiry_date?: string;
  description?: string;
}

export interface MenuIngredient {
  id?: number;
  menu_id?: number;
  ingredient_id: number;
  ingredient_name?: string;
  quantity: number;
  unit: string;
  cost_per_unit?: number;
  notes?: string;
}

export interface MenuItem {
  id: number;
  name: string;
  category: string;
  price: number;
  description?: string;
  recipe_instructions?: string;
  image_url?: string;
  ingredients?: MenuIngredient[];
  created_at: string;
  updated_at: string;
}

export interface CreateMenuDTO {
  name: string;
  category: string;
  price: number;
  description?: string;
  recipe_instructions?: string;
  image_url?: string;
  ingredients?: {
    ingredient_id: number;
    quantity: number;
    unit: string;
    notes?: string;
  }[];
}

export interface UpdateMenuDTO {
  name?: string;
  category?: string;
  price?: number;
  description?: string;
  recipe_instructions?: string;
  image_url?: string;
  ingredients?: {
    ingredient_id: number;
    quantity: number;
    unit: string;
    notes?: string;
  }[];
}

export interface OrderItem {
  id?: number;
  order_id?: number;
  menu_id: number;
  menu_name?: string;
  quantity: number;
  unit_price: number;
  subtotal: number;
  notes?: string;
}

export interface Order {
  id: number;
  order_number: string;
  created_by: number;
  created_by_username?: string;
  customer_name?: string;
  notes?: string;
  status: string;
  total_amount: number;
  items?: OrderItem[];
  created_at: string;
  updated_at: string;
}

export interface CreateOrderDTO {
  customer_name?: string;
  notes?: string;
  items: {
    menu_id: number;
    quantity: number;
    notes?: string;
  }[];
}

export interface ProductionQueueItem {
  id: number;
  order_id: number;
  order_number?: string;
  order_customer_name?: string;
  total_amount?: number;
  order_created_at?: string;
  created_by_username?: string;
  assigned_to?: number;
  assigned_to_username?: string;
  status: string;
  accepted_at?: string;
  completed_at?: string;
  notes?: string;
  order_items?: Array<OrderItem & {
    category?: string;
    description?: string;
    recipe_instructions?: string;
    ingredients?: MenuIngredient[];
  }>;
  created_at: string;
  updated_at: string;
}

