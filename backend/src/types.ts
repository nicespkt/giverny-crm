export enum Permission {
  DASHBOARD = 'DASHBOARD',
  ORDERS = 'ORDERS',
  PRODUCTION = 'PRODUCTION',
  MENU_MANAGEMENT = 'MENU_MANAGEMENT',
  USER_MANAGEMENT = 'USER_MANAGEMENT',
  INVENTORY = 'INVENTORY',
  INVENTORY_REQUEST = 'INVENTORY_REQUEST',
  INVENTORY_ISSUANCE = 'INVENTORY_ISSUANCE'
}

export interface User {
  id: number;
  username: string;
  email: string;
  password: string;
  permissions: Permission[];
  created_at: Date;
  updated_at: Date;
}

export interface UserResponse {
  id: number;
  username: string;
  email: string;
  permissions: Permission[];
  created_at: Date;
  updated_at: Date;
}

export interface JWTPayload {
  userId: number;
  username: string;
  permissions: Permission[];
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface CreateUserRequest {
  username: string;
  email: string;
  password: string;
  permissions: Permission[];
}

export interface UpdateUserRequest {
  permissions?: Permission[];
  password?: string;
  current_password?: string;
  reset_to_default?: boolean;
}

export interface InventoryCategory {
  id: number;
  key: string;
  label: string;
  prefix_code: string;
  description?: string;
  is_system: boolean;
  created_at: Date;
}

export interface CreateInventoryCategoryRequest {
  key?: string;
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
  expiry_date?: string | Date;
  description?: string;
  created_at: Date;
  updated_at: Date;
}

export interface CreateIngredientRequest {
  code?: string;
  name: string;
  unit: string;
  cost_per_unit?: number;
  stock_quantity?: number;
  min_stock?: number;
  expiry_alert_days?: number;
  type?: string;
  expiry_date?: string | Date;
  description?: string;
}

export interface UpdateIngredientRequest {
  code?: string;
  name?: string;
  unit?: string;
  cost_per_unit?: number;
  stock_quantity?: number;
  min_stock?: number;
  expiry_alert_days?: number;
  type?: string;
  expiry_date?: string | Date | null;
  description?: string;
}

export interface Package {
  id: number;
  code?: string;
  name: string;
  unit: string;
  cost_per_unit: number;
  stock_quantity: number;
  min_stock?: number;
  expiry_alert_days?: number;
  expiry_date?: string | Date;
  description?: string;
  created_at: Date;
  updated_at: Date;
}

export interface CreatePackageRequest {
  code?: string;
  name: string;
  unit: string;
  cost_per_unit?: number;
  stock_quantity?: number;
  min_stock?: number;
  expiry_alert_days?: number;
  expiry_date?: string | Date;
  description?: string;
}

export interface UpdatePackageRequest {
  code?: string;
  name?: string;
  unit?: string;
  cost_per_unit?: number;
  stock_quantity?: number;
  min_stock?: number;
  expiry_alert_days?: number;
  expiry_date?: string | Date | null;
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
  created_at: Date;
  updated_at: Date;
}

export interface CreateMenuRequest {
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

export interface UpdateMenuRequest {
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
  created_at: Date;
  updated_at: Date;
}

export interface CreateOrderRequest {
  customer_name?: string;
  notes?: string;
  items: {
    menu_id: number;
    quantity: number;
  }[];
}

export interface ProductionQueue {
  id: number;
  order_id: number;
  order_number?: string;
  order_customer_name?: string;
  order_items?: OrderItem[];
  assigned_to?: number;
  assigned_to_username?: string;
  status: string;
  accepted_at?: Date;
  completed_at?: Date;
  notes?: string;
  created_at: Date;
  updated_at: Date;
}

