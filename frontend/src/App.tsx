import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { Login } from './pages/Login';
import { Dashboard } from './pages/Dashboard';
import { UserManagement } from './pages/UserManagement';
import { Recipe } from './pages/Recipe';
import { Orders } from './pages/Orders';
import { Production } from './pages/Production';
import { Inventory } from './pages/Inventory';
import { InventoryRequest } from './pages/InventoryRequest';
import { InventoryIssuance } from './pages/InventoryIssuance';
import { Unauthorized } from './pages/Unauthorized';
import { Permission } from './types';
import './styles/theme.css';
import './styles/components.css';

function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/unauthorized" element={<Unauthorized />} />
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <Dashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/orders"
              element={
                <ProtectedRoute allowedPermissions={[Permission.ORDERS]}>
                  <Orders />
                </ProtectedRoute>
              }
            />
            <Route
              path="/production"
              element={
                <ProtectedRoute allowedPermissions={[Permission.PRODUCTION]}>
                  <Production />
                </ProtectedRoute>
              }
            />
            <Route
              path="/inventory"
              element={
                <ProtectedRoute allowedPermissions={[Permission.INVENTORY]}>
                  <Inventory />
                </ProtectedRoute>
              }
            />
            <Route
              path="/inventory/request"
              element={
                <ProtectedRoute allowedPermissions={[Permission.INVENTORY_REQUEST]}>
                  <InventoryRequest />
                </ProtectedRoute>
              }
            />
            <Route
              path="/inventory/queue"
              element={
                <ProtectedRoute allowedPermissions={[Permission.INVENTORY_ISSUANCE]}>
                  <InventoryIssuance />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/recipe"
              element={
                <ProtectedRoute allowedPermissions={[Permission.MENU_MANAGEMENT]}>
                  <Recipe />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/users"
              element={
                <ProtectedRoute allowedPermissions={[Permission.USER_MANAGEMENT]}>
                  <UserManagement />
                </ProtectedRoute>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </ThemeProvider>
  );
}

export default App;
