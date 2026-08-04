import { Pool } from 'pg';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

export const initDatabase = async () => {
  const client = await pool.connect();
  try {
    // Migration: Check if 'role' column exists in 'users' table
    const checkRoleCol = await client.query(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name='users' AND column_name='role'
    `);
    
    if (checkRoleCol.rows.length > 0) {
      console.log('Migrating role to permissions...');
      await client.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS permissions JSONB DEFAULT '[]'`);
      
      // Update permissions based on role
      await client.query(`
        UPDATE users 
        SET permissions = 
          CASE 
            WHEN role = 'ADMIN' THEN '["DASHBOARD", "ORDERS", "PRODUCTION", "MENU_MANAGEMENT", "USER_MANAGEMENT"]'::jsonb
            WHEN role = 'LINE_PRODUCTION' THEN '["DASHBOARD", "PRODUCTION"]'::jsonb
            ELSE '["DASHBOARD", "ORDERS"]'::jsonb
          END
      `);
      
      await client.query(`ALTER TABLE users DROP COLUMN role`);
      console.log('Migration complete');
    }

    // Migration: Check if 'stock_quantity' column exists in 'ingredients' table
    const checkStockCol = await client.query(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name='ingredients' AND column_name='stock_quantity'
    `);
    
    if (checkStockCol.rows.length === 0) {
      console.log('Migrating stock_quantity to ingredients...');
      await client.query(`ALTER TABLE ingredients ADD COLUMN stock_quantity NUMERIC(10, 2) DEFAULT 0`);
      console.log('Migration complete');
    }

    await client.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        username VARCHAR(255) UNIQUE NOT NULL,
        email VARCHAR(255) UNIQUE NOT NULL,
        password VARCHAR(255) NOT NULL,
        permissions JSONB NOT NULL DEFAULT '[]',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS ingredients (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) UNIQUE NOT NULL,
        unit VARCHAR(50) NOT NULL,
        cost_per_unit NUMERIC(10, 2) DEFAULT 0,
        stock_quantity NUMERIC(10, 2) DEFAULT 0,
        description TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS menus (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        category VARCHAR(100) NOT NULL,
        price NUMERIC(10, 2) NOT NULL DEFAULT 0,
        description TEXT,
        recipe_instructions TEXT,
        image_url TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS menu_ingredients (
        id SERIAL PRIMARY KEY,
        menu_id INTEGER NOT NULL REFERENCES menus(id) ON DELETE CASCADE,
        ingredient_id INTEGER NOT NULL REFERENCES ingredients(id) ON DELETE RESTRICT,
        quantity NUMERIC(10, 3) NOT NULL,
        unit VARCHAR(50) NOT NULL,
        notes VARCHAR(255),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS orders (
        id SERIAL PRIMARY KEY,
        order_number VARCHAR(50) UNIQUE NOT NULL,
        created_by INTEGER NOT NULL REFERENCES users(id),
        customer_name VARCHAR(255),
        notes TEXT,
        status VARCHAR(50) DEFAULT 'PENDING',
        total_amount NUMERIC(10, 2) DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS order_items (
        id SERIAL PRIMARY KEY,
        order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
        menu_id INTEGER NOT NULL REFERENCES menus(id) ON DELETE RESTRICT,
        quantity INTEGER NOT NULL DEFAULT 1,
        unit_price NUMERIC(10, 2) NOT NULL,
        subtotal NUMERIC(10, 2) NOT NULL,
        notes TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS production_queue (
        id SERIAL PRIMARY KEY,
        order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
        assigned_to INTEGER REFERENCES users(id),
        status VARCHAR(50) DEFAULT 'PENDING',
        accepted_at TIMESTAMP,
        completed_at TIMESTAMP,
        notes TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS material_requests (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id),
        fulfilled_by INTEGER REFERENCES users(id),
        status VARCHAR(50) DEFAULT 'PENDING',
        notes TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS material_request_items (
        id SERIAL PRIMARY KEY,
        request_id INTEGER NOT NULL REFERENCES material_requests(id) ON DELETE CASCADE,
        ingredient_id INTEGER NOT NULL REFERENCES ingredients(id) ON DELETE RESTRICT,
        quantity NUMERIC(10, 2) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Sync admin password with environment variable on startup
    const adminUsername = process.env.ADMIN_USERNAME;
    if (!adminUsername) {
      throw new Error('ADMIN_USERNAME must be defined in the .env file');
    }

    const adminExists = await client.query(
      'SELECT id FROM users WHERE username = $1',
      [adminUsername]
    );

    const bcrypt = require('bcryptjs');
    const adminPassword = process.env.ADMIN_PASSWORD;
    if (!adminPassword) {
      throw new Error('ADMIN_PASSWORD must be defined in the .env file');
    }
    const hashedPassword = await bcrypt.hash(adminPassword, 10);

    if (adminExists.rows.length === 0) {
      await client.query(
        'INSERT INTO users (username, email, password, permissions) VALUES ($1, $2, $3, $4)',
        [adminUsername, `${adminUsername}@example.com`, hashedPassword, JSON.stringify(['DASHBOARD', 'ORDERS', 'PRODUCTION', 'MENU_MANAGEMENT', 'USER_MANAGEMENT', 'INVENTORY', 'INVENTORY_REQUEST', 'INVENTORY_ISSUANCE'])]
      );
      console.log(`Default admin user created with password from .env`);
    } else {
      // Ensure the admin has INVENTORY permission explicitly if we are re-syncing
      await client.query(
        `UPDATE users SET password = $1, permissions = 
          (SELECT jsonb_agg(DISTINCT elem) FROM jsonb_array_elements(permissions || '["INVENTORY", "INVENTORY_REQUEST", "INVENTORY_ISSUANCE"]'::jsonb) AS elem)
         WHERE id = $2`,
        [hashedPassword, adminExists.rows[0].id]
      );
      console.log(`Admin password synced with .env ADMIN_PASSWORD`);
    }

    // Seed default ingredients if table is empty
    const ingCount = await client.query('SELECT COUNT(*) FROM ingredients');
    if (parseInt(ingCount.rows[0].count) === 0) {
      await client.query(`
        INSERT INTO ingredients (name, unit, cost_per_unit, description) VALUES
        ('แป้งเค้กสาลี', 'กรัม', 0.05, 'แป้งเค้กเนื้อละเอียดพิเศษ'),
        ('เนยสดแท้ (จืด)', 'กรัม', 0.35, 'เนยสดอุณหภูมิห้อง'),
        ('น้ำตาลทรายขาว', 'กรัม', 0.03, 'น้ำตาลทรายบริสุทธิ์'),
        ('ไข่ไก่ (เบอร์ 2)', 'ฟอง', 4.50, 'ไข่ไก่สดคัดพิเศษ'),
        ('ผงโกโก้พรีเมียม', 'กรัม', 0.40, 'ผงโกโก้เข้มข้น 100%'),
        ('ดาร์กช็อกโกแลต 70%', 'กรัม', 0.65, 'ช็อกโกแลตคูเวอร์เจอร์'),
        ('นมสดพาสเจอร์ไรส์', 'มิลลิลิตร', 0.04, 'นมโคสดแท้ 100%'),
        ('กลิ่นวานิลลาแท้', 'ช้อนชา', 2.00, 'สารสกัดวานิลลาธรรมชาติ')
      `);
      console.log('Default ingredients seeded');
    }

    // Seed default menu if table is empty
    const menuCount = await client.query('SELECT COUNT(*) FROM menus');
    if (parseInt(menuCount.rows[0].count) === 0) {
      const menuRes = await client.query(`
        INSERT INTO menus (name, category, price, description, recipe_instructions) VALUES
        (
          'บราวนี่ฟัดจ์ดาร์กช็อกโกแลต',
          'เบเกอรี่ / ของหวาน',
          85.00,
          'บราวนี่เนื้อฟัดจ์เข้มข้น หน้าฟิล์มกรอบ หอมกลิ่นเนยสดและดาร์กช็อกโกแลตแท้',
          '1. ละลายเนยสดแท้ (120g) กับดาร์กช็อกโกแลต 70% (150g) ด้วยวิธีตุ๋นบนหม้อน้ำร้อน พักให้อุ่น\n2. ตีไข่ไก่ (2 ฟอง) กับน้ำตาลทราย (140g) และกลิ่นวานิลลา (1 ช้อนชา) ด้วยความเร็วปานกลางจนขึ้นฟูเล็กน้อยและน้ำตาลละลายดี\n3. เทส่วนผสมช็อกโกแลตที่ละลายไว้ลงในชามไข่ ตะล่อมให้เข้ากันอย่างเบามือ\n4. ร่อนแป้งเค้ก (60g) และผงโกโก้ (30g) ลงไป ใช้ไม้พายตะล่อมจนไม่เห็นเม็ดแป้ง\n5. เทใส่พิมพ์ขนาด 8x8 นิ้วที่รองกระดาษไข อบที่อุณหภูมิ 175°C ประมาณ 20-22 นาที แล้วนำออกมาพักให้เย็นก่อนตัดเสิร์ฟ'
        ) RETURNING id
      `);
      const menuId = menuRes.rows[0].id;

      // Link ingredients to this menu
      const ings = await client.query('SELECT id, name FROM ingredients');
      const ingMap: Record<string, number> = {};
      ings.rows.forEach((row: { id: number; name: string }) => {
        ingMap[row.name] = row.id;
      });

      if (ingMap['ดาร์กช็อกโกแลต 70%']) {
        await client.query(`
          INSERT INTO menu_ingredients (menu_id, ingredient_id, quantity, unit, notes) VALUES
          ($1, $2, 150, 'กรัม', 'ตุ๋นละลายกับเนย'),
          ($1, $3, 120, 'กรัม', 'อุณหภูมิห้อง'),
          ($1, $4, 2, 'ฟอง', 'อุณหภูมิห้อง'),
          ($1, $5, 140, 'กรัม', 'ละลายในไข่'),
          ($1, $6, 60, 'กรัม', 'ร่อนละเอียด'),
          ($1, $7, 30, 'กรัม', 'ร่อนพร้อมแป้ง'),
          ($1, $8, 1, 'ช้อนชา', 'เพิ่มความหอม')
        `, [
          menuId,
          ingMap['ดาร์กช็อกโกแลต 70%'],
          ingMap['เนยสดแท้ (จืด)'],
          ingMap['ไข่ไก่ (เบอร์ 2)'],
          ingMap['น้ำตาลทรายขาว'],
          ingMap['แป้งเค้กสาลี'],
          ingMap['ผงโกโก้พรีเมียม'],
          ingMap['กลิ่นวานิลลาแท้']
        ]);
      }
      console.log('Default menu seeded');
    }

    console.log('Database initialized successfully');
  } catch (error) {
    console.error('Error initializing database:', error);
    throw error;
  } finally {
    client.release();
  }
};

export default pool;
