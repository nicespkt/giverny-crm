# Jiverny - Restaurant Order & Production Management System

ระบบจัดการออเดอร์และการผลิตสำหรับร้านอาหาร พร้อม Role-based Access Control (RBAC)

Built with React, TypeScript, Node.js, Express, PostgreSQL และ Docker

---

## 📋 Table of Contents
- [Features](#features)
- [User Roles](#user-roles)
- [Tech Stack](#tech-stack)
- [Prerequisites](#prerequisites)
- [Installation](#installation)
- [Project Structure](#project-structure)
- [API Endpoints](#api-endpoints)
- [Database Schema](#database-schema)
- [Development](#development)
- [Production Deployment](#production-deployment)
- [Troubleshooting](#troubleshooting)

---

## ✨ Features

### 🔐 Authentication & User Management
- JWT-based authentication with bcryptjs password hashing
- Role-based access control (RBAC)
- Admin can manage users (create, update role, reset password, delete)
- Protected routes and API endpoints
- Auto token persistence with localStorage

### 📦 Menu & Ingredients Management
- Create and manage menu items with categories
- Add recipes with detailed instructions
- Link ingredients to menu items with quantities and units
- Support for ingredient notes (e.g., "dice", "julienne")
- Menu categories: APPETIZER, MAIN_COURSE, DESSERT, BEVERAGE, SIDE_DISH
- Ingredient units: g, kg, ml, L, piece, cup, tbsp, tsp

### 🧾 Order Management
- Create orders with multiple menu items
- Auto-generated order numbers (ORD + timestamp)
- Order notes support
- Order statuses: PENDING, IN_PRODUCTION, COMPLETED
- View order history with customer info and timestamps
- Real-time total amount calculation

### 🏭 Production Queue
- Production queue automatically created when order is placed
- Accept orders to start production (status: IN_PROGRESS)
- Complete orders with one click
- View detailed recipe instructions and ingredient requirements
- Ingredient quantities auto-calculated based on order quantity
- Real-time queue updates (auto-refresh every 10 seconds)
- Track who created and who is assigned to each order

### 📊 Dashboard
- Real-time statistics overview
- 4 key metrics: Pending Orders, In Production, Completed Today, Today's Revenue
- Live pending orders list
- Live in-production orders list
- Auto-refresh every 5 seconds

---

## 👥 User Roles

| Role | Permissions |
|------|-------------|
| **ADMIN** | Full system access: manage users, menus, ingredients, orders, production queue |
| **LINE_PRODUCTION** | Access production queue, view orders, mark orders as complete |
| **USER** | Create orders, view menu, view order history |

---

## 🛠 Tech Stack

### Backend
- **Node.js** + **Express** + **TypeScript**
- **PostgreSQL** (Database)
- **JWT** (Authentication)
- **bcryptjs** (Password hashing)
- **pg** (PostgreSQL client)

### Frontend
- **React 18** + **TypeScript**
- **Vite** (Build tool)
- **React Router v6** (Routing)
- **Axios** (HTTP client)
- Custom dark/light theme system

### Infrastructure
- **Docker** + **Docker Compose**
- PostgreSQL 15 Alpine
- Node.js 18 Alpine

---

## 📦 Prerequisites

ต้องติดตั้งก่อนเริ่มใช้งาน:

- **Docker Desktop** (version 20.10+)
- **Docker Compose** (version 2.0+)
- **Git** (optional, for cloning)

### ตรวจสอบว่าติดตั้งครบแล้ว:
```bash
docker --version
docker-compose --version
```

---

## 🚀 Installation

### Step 1: Clone หรือ Download โปรเจค

```bash
git clone <repository-url>
cd jiverny
```

หรือ download ZIP แล้ว extract

### Step 2: ตรวจสอบ Docker Compose Configuration

ไฟล์ `docker-compose.yml` ควรมีการตั้งค่าดังนี้:

```yaml
services:
  postgres:
    image: postgres:15-alpine
    container_name: auth_db
    environment:
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: postgres
      POSTGRES_DB: authdb
    ports:
      - "5432:5432"
    volumes:
      - postgres_data:/var/lib/postgresql/data

  backend:
    build: ./backend
    container_name: backend
    environment:
      DATABASE_URL: postgresql://postgres:postgres@postgres:5432/authdb
      JWT_SECRET: your-secret-key-change-in-production
      PORT: 5000
      NODE_ENV: development
    ports:
      - "5000:5000"
    depends_on:
      - postgres

  frontend:
    build: ./frontend
    container_name: frontend
    environment:
      VITE_API_URL: http://localhost:5000
    ports:
      - "3000:3000"
    depends_on:
      - backend

volumes:
  postgres_data:
```

### Step 3: Start Application

```bash
docker-compose up --build
```

หรือถ้าต้องการรันแบบ background:
```bash
docker-compose up -d --build
```

### Step 4: รอให้ Services พร้อมใช้งาน

ตรวจสอบ logs:
```bash
docker-compose logs -f
```

รอจนกว่าจะเห็น:
- `Database initialized successfully`
- `Server running on port 5000`
- Frontend compiled successfully

### Step 5: เข้าใช้งาน

เปิดเบราว์เซอร์ไปที่:
- **Frontend**: http://localhost:3000
- **Backend API**: http://localhost:5000

### Step 6: Login ด้วย Admin Account

```
Username: admin
Password: admin123
```

**⚠️ สำคัญ: เปลี่ยน password ทันทีหลัง login ครั้งแรก!**

---

## 📁 Project Structure

```
jiverny/
├── backend/
│   ├── src/
│   │   ├── middleware/
│   │   │   └── auth.ts              # JWT authentication & authorization
│   │   ├── routes/
│   │   │   ├── auth.ts              # Login, get current user
│   │   │   ├── users.ts             # User CRUD (admin only)
│   │   │   ├── menus.ts             # Menu CRUD with recipes
│   │   │   ├── ingredients.ts       # Ingredient CRUD
│   │   │   ├── orders.ts            # Order creation & management
│   │   │   └── production.ts        # Production queue operations
│   │   ├── db.ts                    # PostgreSQL connection & init
│   │   ├── types.ts                 # TypeScript interfaces
│   │   └── index.ts                 # Express app entry point
│   ├── Dockerfile
│   ├── package.json
│   └── tsconfig.json
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── Layout.tsx           # Main layout with navbar
│   │   │   └── ProtectedRoute.tsx   # Route guard with role check
│   │   ├── contexts/
│   │   │   ├── AuthContext.tsx      # Authentication state
│   │   │   └── ThemeContext.tsx     # Dark/Light theme
│   │   ├── pages/
│   │   │   ├── Login.tsx            # Login page
│   │   │   ├── Dashboard.tsx        # Dashboard with stats
│   │   │   ├── Orders.tsx           # Order creation & list
│   │   │   ├── Production.tsx       # Production queue
│   │   │   ├── MenuManagement.tsx   # Menu & ingredient management
│   │   │   ├── UserManagement.tsx   # User CRUD (admin)
│   │   │   └── Unauthorized.tsx     # 403 page
│   │   ├── services/
│   │   │   └── api.ts               # Axios API clients
│   │   ├── types.ts                 # TypeScript interfaces
│   │   ├── App.tsx                  # React Router setup
│   │   ├── index.css                # Global styles
│   │   └── main.tsx                 # React entry point
│   ├── Dockerfile
│   ├── package.json
│   ├── vite.config.ts
│   └── index.html
├── docker-compose.yml
├── start.sh                         # Quick start script
├── QUICKSTART.md
└── README.md
```

---

## 🔌 API Endpoints

### Authentication (`/api/auth`)
| Method | Endpoint | Description | Auth | Role |
|--------|----------|-------------|------|------|
| POST | `/api/auth/login` | Login with username/password | ❌ | - |
| GET | `/api/auth/me` | Get current user info | ✅ | All |

### User Management (`/api/users`)
| Method | Endpoint | Description | Auth | Role |
|--------|----------|-------------|------|------|
| GET | `/api/users` | Get all users | ✅ | ADMIN |
| POST | `/api/users` | Create new user | ✅ | ADMIN |
| PATCH | `/api/users/:id` | Update user role/password | ✅ | ADMIN |
| DELETE | `/api/users/:id` | Delete user | ✅ | ADMIN |

### Menu Management (`/api/menus`)
| Method | Endpoint | Description | Auth | Role |
|--------|----------|-------------|------|------|
| GET | `/api/menus` | Get all menus with ingredients | ✅ | All |
| GET | `/api/menus/:id` | Get single menu by ID | ✅ | All |
| POST | `/api/menus` | Create menu with recipe | ✅ | ADMIN |
| PATCH | `/api/menus/:id` | Update menu | ✅ | ADMIN |
| DELETE | `/api/menus/:id` | Delete menu | ✅ | ADMIN |

### Ingredient Management (`/api/ingredients`)
| Method | Endpoint | Description | Auth | Role |
|--------|----------|-------------|------|------|
| GET | `/api/ingredients` | Get all ingredients | ✅ | All |
| POST | `/api/ingredients` | Create ingredient | ✅ | ADMIN |
| PATCH | `/api/ingredients/:id` | Update ingredient | ✅ | ADMIN |
| DELETE | `/api/ingredients/:id` | Delete ingredient | ✅ | ADMIN |

### Order Management (`/api/orders`)
| Method | Endpoint | Description | Auth | Role |
|--------|----------|-------------|------|------|
| GET | `/api/orders` | Get all orders with items | ✅ | All |
| GET | `/api/orders/:id` | Get single order | ✅ | All |
| POST | `/api/orders` | Create order | ✅ | All |
| DELETE | `/api/orders/:id` | Delete order | ✅ | ADMIN |

### Production Queue (`/api/production`)
| Method | Endpoint | Description | Auth | Role |
|--------|----------|-------------|------|------|
| GET | `/api/production/queue` | Get production queue | ✅ | All |
| POST | `/api/production/:id/accept` | Accept order (start production) | ✅ | LINE_PRODUCTION, ADMIN |
| POST | `/api/production/:id/complete` | Mark order as completed | ✅ | LINE_PRODUCTION, ADMIN |

---

## 🗄 Database Schema

### Tables

#### `users`
```sql
- id (SERIAL PRIMARY KEY)
- username (VARCHAR UNIQUE NOT NULL)
- password (VARCHAR NOT NULL)  -- bcrypt hashed
- role (VARCHAR NOT NULL)      -- ADMIN, LINE_PRODUCTION, USER
- created_at (TIMESTAMP DEFAULT NOW())
```

#### `ingredients`
```sql
- id (SERIAL PRIMARY KEY)
- name (VARCHAR UNIQUE NOT NULL)
- unit (VARCHAR NOT NULL)      -- g, kg, ml, L, piece, cup, tbsp, tsp
- cost_per_unit (DECIMAL)
- stock_quantity (DECIMAL)
- created_at (TIMESTAMP DEFAULT NOW())
```

#### `menus`
```sql
- id (SERIAL PRIMARY KEY)
- name (VARCHAR UNIQUE NOT NULL)
- description (TEXT)
- price (DECIMAL NOT NULL)
- category (VARCHAR NOT NULL)  -- APPETIZER, MAIN_COURSE, DESSERT, BEVERAGE, SIDE_DISH
- recipe_instructions (TEXT)
- created_at (TIMESTAMP DEFAULT NOW())
- updated_at (TIMESTAMP DEFAULT NOW())
```

#### `menu_ingredients` (junction table)
```sql
- id (SERIAL PRIMARY KEY)
- menu_id (INTEGER FK → menus.id ON DELETE CASCADE)
- ingredient_id (INTEGER FK → ingredients.id ON DELETE CASCADE)
- quantity (DECIMAL NOT NULL)
- unit (VARCHAR NOT NULL)
- notes (VARCHAR)
```

#### `orders`
```sql
- id (SERIAL PRIMARY KEY)
- order_number (VARCHAR UNIQUE NOT NULL)
- created_by (INTEGER FK → users.id)
- customer_name (VARCHAR)
- status (VARCHAR DEFAULT 'PENDING')  -- PENDING, IN_PRODUCTION, COMPLETED
- total_amount (DECIMAL DEFAULT 0)
- notes (TEXT)
- created_at (TIMESTAMP DEFAULT NOW())
- updated_at (TIMESTAMP DEFAULT NOW())
```

#### `order_items`
```sql
- id (SERIAL PRIMARY KEY)
- order_id (INTEGER FK → orders.id ON DELETE CASCADE)
- menu_id (INTEGER FK → menus.id)
- quantity (INTEGER NOT NULL)
- unit_price (DECIMAL NOT NULL)
- subtotal (DECIMAL NOT NULL)
- created_at (TIMESTAMP DEFAULT NOW())
```

#### `production_queue`
```sql
- id (SERIAL PRIMARY KEY)
- order_id (INTEGER FK → orders.id ON DELETE CASCADE)
- status (VARCHAR DEFAULT 'PENDING')  -- PENDING, IN_PROGRESS, COMPLETED
- assigned_to (INTEGER FK → users.id)
- notes (TEXT)
- accepted_at (TIMESTAMP)
- completed_at (TIMESTAMP)
- created_at (TIMESTAMP DEFAULT NOW())
```

---

## 💻 Development

### Run Without Docker

#### 1. Setup PostgreSQL Database

ต้องมี PostgreSQL running ที่ `localhost:5432`

```bash
psql -U postgres
CREATE DATABASE authdb;
```

#### 2. Run Backend

```bash
cd backend
npm install
npm run dev
```

Backend จะรันที่ `http://localhost:5000`

Database จะ auto-initialize tables และ admin user

#### 3. Run Frontend

```bash
cd frontend
npm install
npm run dev
```

Frontend จะรันที่ `http://localhost:5173` (Vite default port)

**Note**: ต้องแก้ `VITE_API_URL` ใน frontend ให้ตรงกับ backend port

---

### Docker Commands

#### ดู logs
```bash
docker-compose logs -f
docker-compose logs backend
docker-compose logs frontend
docker-compose logs postgres
```

#### Stop services
```bash
docker-compose down
```

#### Stop และลบ volumes (ลบ database data)
```bash
docker-compose down -v
```

#### Restart services
```bash
docker-compose restart
```

#### Rebuild images
```bash
docker-compose up --build --force-recreate
```

#### เข้า database shell
```bash
docker exec -it auth_db psql -U postgres -d authdb
```

#### ดู tables
```sql
\dt
```

#### Query ตัวอย่าง
```sql
SELECT * FROM users;
SELECT * FROM menus;
SELECT * FROM orders;
SELECT * FROM production_queue;
```

---

## 🚀 Production Deployment

### Security Checklist

- [ ] เปลี่ยน `JWT_SECRET` เป็น random string ที่ปลอดภัย
  ```bash
  node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
  ```

- [ ] เปลี่ยน PostgreSQL password
  ```yaml
  POSTGRES_PASSWORD: <strong-password>
  DATABASE_URL: postgresql://postgres:<strong-password>@postgres:5432/authdb
  ```

- [ ] ตั้ง `NODE_ENV=production`

- [ ] ใช้ HTTPS สำหรับ production (SSL/TLS certificates)

- [ ] ตั้งค่า CORS ให้รับเฉพาะ domain ที่อนุญาต
  ```typescript
  app.use(cors({
    origin: 'https://yourdomain.com',
    credentials: true
  }));
  ```

- [ ] เปิด rate limiting สำหรับ API endpoints
  ```bash
  npm install express-rate-limit
  ```

- [ ] ใช้ reverse proxy (nginx) สำหรับ load balancing

- [ ] ตั้งค่า database backups

- [ ] เปิด logging และ monitoring

- [ ] Remove default admin account หรือเปลี่ยน password

---

## 🐛 Troubleshooting

### Port Already in Use

```bash
# หา process ที่ใช้ port
netstat -ano | findstr :3000
netstat -ano | findstr :5000
netstat -ano | findstr :5432

# Kill process (Windows)
taskkill /PID <PID> /F
```

### Database Connection Error

1. ตรวจสอบว่า PostgreSQL container รัน
```bash
docker ps
```

2. ตรวจสอบ logs
```bash
docker-compose logs postgres
```

3. Reset database
```bash
docker-compose down -v
docker-compose up --build
```

### Frontend Can't Connect to Backend

1. ตรวจสอบ `VITE_API_URL` ใน `frontend/Dockerfile`
2. ตรวจสอบว่า backend รันที่ port 5000
3. ตรวจสอบ CORS settings ใน backend

### JWT Token Invalid

1. Clear localStorage ในเบราว์เซอร์
```javascript
localStorage.clear()
```

2. Login ใหม่

### Docker Build Failed

1. Clean Docker cache
```bash
docker system prune -a
```

2. Rebuild
```bash
docker-compose build --no-cache
docker-compose up
```

---

## 📝 License

MIT

---

## 🤝 Contributing

Pull requests are welcome! For major changes, please open an issue first.

---

## 📧 Support

หากพบปัญหาหรือมีคำถาม กรุณาเปิด issue ใน GitHub repository
