# Quick Start Guide

## เริ่มใช้งานเร็ว

### 1. Start ระบบ

```bash
docker-compose up --build
```

รอ 1-2 นาที จนเห็น:
- ✅ Database initialized successfully
- ✅ Default admin user created
- ✅ Server running on port 5000
- ✅ Frontend running on port 3000

### 2. เปิด Browser

ไปที่: http://localhost:3000

### 3. Login ด้วย Admin

```
Username: admin
Password: admin123
```

### 4. ทดสอบ Features

#### สำหรับ Admin:
1. กด "Manage Users" button
2. กด "Create User" 
3. สร้าง user ใหม่:
   - Username: test_line
   - Email: line@example.com
   - Password: password123
   - Role: Line Production
4. ทดสอบ:
   - Reset Password
   - Change Role
   - Delete User

#### ทดสอบ Roles:
1. Logout
2. Login ด้วย user ที่สร้างใหม่
3. เช็คว่า "Manage Users" button หายไป (เพราะไม่ใช่ admin)

### 5. API Testing (Optional)

#### Login
```bash
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin123"}'
```

#### Get Users (ต้องใช้ token จาก login)
```bash
curl http://localhost:5000/api/users \
  -H "Authorization: Bearer YOUR_TOKEN_HERE"
```

### Stop ระบบ

```bash
# หยุดชั่วคราว
docker-compose stop

# หยุดและลบ containers
docker-compose down

# หยุดและลบทั้งหมดรวม database
docker-compose down -v
```

## Troubleshooting

### Port ถูกใช้แล้ว
```bash
# เช็ค process ที่ใช้ port
netstat -ano | findstr :3000
netstat -ano | findstr :5000
netstat -ano | findstr :5432

# Kill process
taskkill /PID <PID_NUMBER> /F
```

### Database connection failed
```bash
# รอให้ postgres ขึ้นก่อน backend
docker-compose restart backend
```

### Frontend cannot connect to backend
เช็ค `VITE_API_URL` ใน docker-compose.yml ต้องเป็น `http://localhost:5000`

## ขั้นตอนต่อไป

1. เปลี่ยน JWT_SECRET ใน docker-compose.yml
2. เปลี่ยน admin password ทันที
3. เพิ่ม features สำหรับแต่ละ role
4. ปรับแต่ง UI ตามต้องการ
5. เพิ่ม validation และ error handling
