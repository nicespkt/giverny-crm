# Authentication System with Role-Based Access Control

ระบบ Login พร้อม Role-based Access Control (RBAC) ใช้ React, TypeScript, Node.js, PostgreSQL และ Docker

## Roles
- **ADMIN**: สามารถจัดการ user ทั้งหมด (สร้าง, แก้ไข role, reset password, ลบ)
- **LINE_PRODUCTION**: สำหรับคนที่อยู่ line ผลิต
- **USER**: user ทั่วไป

## Tech Stack

### Backend
- Node.js + Express + TypeScript
- PostgreSQL
- JWT Authentication
- bcryptjs for password hashing

### Frontend
- React + TypeScript
- Vite
- React Router v6
- Axios

### Infrastructure
- Docker Compose
- PostgreSQL database

## Getting Started

### Prerequisites
- Docker
- Docker Compose

### Installation & Run

1. Clone repository
```bash
cd C:\nice\Giverny
```

2. Start all services with Docker Compose
```bash
docker-compose up --build
```

Services:
- Frontend: http://localhost:3000
- Backend API: http://localhost:5000
- PostgreSQL: localhost:5432

### Default Admin Account
```
Username: admin
Password: admin123
```

**⚠️ เปลี่ยน password ทันทีหลัง login ครั้งแรก!**

## API Endpoints

### Authentication
- `POST /api/auth/login` - Login
- `GET /api/auth/me` - Get current user

### User Management (Admin only)
- `GET /api/users` - Get all users
- `POST /api/users` - Create user
- `PATCH /api/users/:id` - Update user (role/password)
- `DELETE /api/users/:id` - Delete user

## Environment Variables

### Backend (.env)
```
DATABASE_URL=postgresql://postgres:postgres@postgres:5432/authdb
JWT_SECRET=your-secret-key-change-in-production
PORT=5000
NODE_ENV=development
```

### Frontend
```
VITE_API_URL=http://localhost:5000
```

## Project Structure

```
.
├── backend/
│   ├── src/
│   │   ├── middleware/
│   │   │   └── auth.ts
│   │   ├── routes/
│   │   │   ├── auth.ts
│   │   │   └── users.ts
│   │   ├── db.ts
│   │   ├── types.ts
│   │   └── index.ts
│   ├── Dockerfile
│   ├── package.json
│   └── tsconfig.json
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   └── ProtectedRoute.tsx
│   │   ├── contexts/
│   │   │   └── AuthContext.tsx
│   │   ├── pages/
│   │   │   ├── Login.tsx
│   │   │   ├── Dashboard.tsx
│   │   │   ├── UserManagement.tsx
│   │   │   └── Unauthorized.tsx
│   │   ├── services/
│   │   │   └── api.ts
│   │   ├── types.ts
│   │   └── App.tsx
│   ├── Dockerfile
│   ├── package.json
│   └── vite.config.ts
└── docker-compose.yml
```

## Features

### Authentication
- ✅ JWT-based authentication
- ✅ Password hashing with bcryptjs
- ✅ Protected routes
- ✅ Auto token refresh from localStorage

### User Management (Admin)
- ✅ Create new users
- ✅ Reset user passwords
- ✅ Change user roles
- ✅ Delete users
- ✅ View all users

### Security
- ✅ Password hashing
- ✅ JWT token validation
- ✅ Role-based access control
- ✅ Protected API endpoints
- ✅ Cannot delete own account

## Development

### Run without Docker

#### Backend
```bash
cd backend
npm install
npm run dev
```

#### Frontend
```bash
cd frontend
npm install
npm run dev
```

#### Database
ต้องมี PostgreSQL running ที่ localhost:5432

## Production Notes

1. เปลี่ยน `JWT_SECRET` ใน docker-compose.yml
2. ใช้ strong password สำหรับ PostgreSQL
3. ใช้ HTTPS สำหรับ production
4. ตั้งค่า CORS ให้เหมาะสม
5. ใช้ environment variables แทนการ hardcode
6. เปิด rate limiting สำหรับ API
7. ใช้ reverse proxy (nginx) สำหรับ production

## License
MIT
