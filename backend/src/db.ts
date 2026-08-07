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

    // Migration: Check if 'type' column exists in 'ingredients' table
    const checkTypeCol = await client.query(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name='ingredients' AND column_name='type'
    `);
    
    if (checkTypeCol.rows.length === 0) {
      console.log('Migrating type column to ingredients...');
      await client.query(`ALTER TABLE ingredients ADD COLUMN type VARCHAR(50) DEFAULT 'RAW_MATERIAL'`);
      console.log('Migration complete: type column added');
    }

    // Migration: Check if 'expiry_date' column exists in 'ingredients' table
    const checkIngExpiryCol = await client.query(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name='ingredients' AND column_name='expiry_date'
    `);
    
    if (checkIngExpiryCol.rows.length === 0) {
      console.log('Migrating expiry_date column to ingredients...');
      await client.query(`ALTER TABLE ingredients ADD COLUMN expiry_date DATE`);
      console.log('Migration complete: ingredients expiry_date added');
    }

    // Migration: Check if 'expiry_date' column exists in 'packages' table
    const checkPkgTable = await client.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_name='packages'
    `);
    
    if (checkPkgTable.rows.length > 0) {
      const checkPkgExpiryCol = await client.query(`
        SELECT column_name 
        FROM information_schema.columns 
        WHERE table_name='packages' AND column_name='expiry_date'
      `);
      
      if (checkPkgExpiryCol.rows.length === 0) {
        console.log('Migrating expiry_date column to packages...');
        await client.query(`ALTER TABLE packages ADD COLUMN expiry_date DATE`);
        console.log('Migration complete: packages expiry_date added');
      }
    }

    // Migration: Check if 'code' column exists in 'ingredients' table
    const checkIngCodeCol = await client.query(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name='ingredients' AND column_name='code'
    `);
    
    if (checkIngCodeCol.rows.length === 0) {
      console.log('Migrating code column to ingredients...');
      await client.query(`ALTER TABLE ingredients ADD COLUMN code VARCHAR(100)`);
      await client.query(`UPDATE ingredients SET code = 'RM-' || LPAD(id::text, 4, '0') WHERE code IS NULL`);
      console.log('Migration complete: ingredients code added');
    }

    // Migration: Check if 'code' column exists in 'packages' table
    if (checkPkgTable.rows.length > 0) {
      const checkPkgCodeCol = await client.query(`
        SELECT column_name 
        FROM information_schema.columns 
        WHERE table_name='packages' AND column_name='code'
      `);
      
      if (checkPkgCodeCol.rows.length === 0) {
        console.log('Migrating code column to packages...');
        await client.query(`ALTER TABLE packages ADD COLUMN code VARCHAR(100)`);
        await client.query(`UPDATE packages SET code = 'PK-' || LPAD(id::text, 4, '0') WHERE code IS NULL`);
        console.log('Migration complete: packages code added');
      }
    }

    // Migration: Check if 'min_stock' and 'expiry_alert_days' exist in 'ingredients'
    const checkIngMinStock = await client.query(`
      SELECT column_name FROM information_schema.columns 
      WHERE table_name='ingredients' AND column_name='min_stock'
    `);
    if (checkIngMinStock.rows.length === 0) {
      console.log('Migrating min_stock to ingredients...');
      await client.query(`ALTER TABLE ingredients ADD COLUMN min_stock NUMERIC(10, 2) DEFAULT 5`);
    }

    const checkIngAlertDays = await client.query(`
      SELECT column_name FROM information_schema.columns 
      WHERE table_name='ingredients' AND column_name='expiry_alert_days'
    `);
    if (checkIngAlertDays.rows.length === 0) {
      console.log('Migrating expiry_alert_days to ingredients...');
      await client.query(`ALTER TABLE ingredients ADD COLUMN expiry_alert_days INTEGER DEFAULT 7`);
    }

    // Migration: Check if 'min_stock' and 'expiry_alert_days' exist in 'packages'
    if (checkPkgTable.rows.length > 0) {
      const checkPkgMinStock = await client.query(`
        SELECT column_name FROM information_schema.columns 
        WHERE table_name='packages' AND column_name='min_stock'
      `);
      if (checkPkgMinStock.rows.length === 0) {
        console.log('Migrating min_stock to packages...');
        await client.query(`ALTER TABLE packages ADD COLUMN min_stock NUMERIC(10, 2) DEFAULT 5`);
      }

      const checkPkgAlertDays = await client.query(`
        SELECT column_name FROM information_schema.columns 
        WHERE table_name='packages' AND column_name='expiry_alert_days'
      `);
      if (checkPkgAlertDays.rows.length === 0) {
        console.log('Migrating expiry_alert_days to packages...');
        await client.query(`ALTER TABLE packages ADD COLUMN expiry_alert_days INTEGER DEFAULT 7`);
      }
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
        code VARCHAR(100),
        name VARCHAR(255) UNIQUE NOT NULL,
        unit VARCHAR(50) NOT NULL,
        cost_per_unit NUMERIC(10, 2) DEFAULT 0,
        stock_quantity NUMERIC(10, 2) DEFAULT 0,
        min_stock NUMERIC(10, 2) DEFAULT 5,
        expiry_alert_days INTEGER DEFAULT 7,
        type VARCHAR(50) DEFAULT 'RAW_MATERIAL',
        expiry_date DATE,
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
        order_id INTEGER REFERENCES orders(id) ON DELETE SET NULL,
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

      CREATE TABLE IF NOT EXISTS packages (
        id SERIAL PRIMARY KEY,
        code VARCHAR(100),
        name VARCHAR(255) UNIQUE NOT NULL,
        unit VARCHAR(50) NOT NULL,
        cost_per_unit NUMERIC(10, 2) DEFAULT 0,
        stock_quantity NUMERIC(10, 2) DEFAULT 0,
        min_stock NUMERIC(10, 2) DEFAULT 5,
        expiry_alert_days INTEGER DEFAULT 7,
        expiry_date DATE,
        description TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS inventory_categories (
        id SERIAL PRIMARY KEY,
        key VARCHAR(100) UNIQUE NOT NULL,
        label VARCHAR(255) NOT NULL,
        prefix_code VARCHAR(50) NOT NULL DEFAULT 'ITEM',
        description TEXT,
        is_system BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Seed default categories
    await client.query(`
      INSERT INTO inventory_categories (key, label, prefix_code, is_system, description) VALUES
      ('RAW_MATERIAL', 'Raw Materials', 'RM', TRUE, 'Ingredients and raw materials for production'),
      ('PACKAGE', 'Packaging', 'PK', TRUE, 'Boxes, containers, and packaging supplies')
      ON CONFLICT (key) DO UPDATE SET 
        label = EXCLUDED.label,
        prefix_code = EXCLUDED.prefix_code,
        is_system = EXCLUDED.is_system;
    `);

    // Migration: Move PACKAGE items from ingredients to packages table
    const checkPackageMigration = await client.query(`
      SELECT COUNT(*) FROM ingredients WHERE type = 'PACKAGE'
    `);
    if (parseInt(checkPackageMigration.rows[0].count) > 0) {
      console.log('Migrating PACKAGE items from ingredients to packages table...');
      await client.query(`
        INSERT INTO packages (name, unit, cost_per_unit, stock_quantity, description)
        SELECT name, unit, cost_per_unit, stock_quantity, description
        FROM ingredients WHERE type = 'PACKAGE'
        ON CONFLICT (name) DO NOTHING
      `);
      await client.query(`DELETE FROM ingredients WHERE type = 'PACKAGE'`);
      console.log('Migration complete: PACKAGE items moved to packages table');
    }

    // Add order_id to material_requests if it doesn't exist
    await client.query(`
      ALTER TABLE material_requests 
      ADD COLUMN IF NOT EXISTS order_id INTEGER REFERENCES orders(id) ON DELETE SET NULL;
    `);

    // Add notes to order_items if it doesn't exist
    await client.query(`
      ALTER TABLE order_items 
      ADD COLUMN IF NOT EXISTS notes TEXT;
    `);

    // Add item_code to material_request_items (to support packages, not just ingredients)
    await client.query(`
      ALTER TABLE material_request_items
      ADD COLUMN IF NOT EXISTS item_code VARCHAR(100);
    `);

    // Drop NOT NULL on ingredient_id so packages (which don't live in ingredients table) can be stored
    await client.query(`
      ALTER TABLE material_request_items
      ALTER COLUMN ingredient_id DROP NOT NULL;
    `);

    // Backfill item_code from ingredients for existing rows that have ingredient_id but no item_code
    await client.query(`
      UPDATE material_request_items mri
      SET item_code = i.code
      FROM ingredients i
      WHERE mri.ingredient_id = i.id
        AND mri.item_code IS NULL
        AND i.code IS NOT NULL;
    `);

    // Backfill any missing codes for packages
    await client.query(`
      UPDATE packages
      SET code = 'PK-' || LPAD(id::text, 4, '0')
      WHERE code IS NULL OR code = '';
    `);

    // Backfill any missing codes for ingredients
    await client.query(`
      UPDATE ingredients
      SET code = 'RM-' || LPAD(id::text, 4, '0')
      WHERE code IS NULL OR code = '';
    `);

    // Reset any negative stock values to 0 (safety guard)
    await client.query(`UPDATE ingredients SET stock_quantity = 0 WHERE stock_quantity < 0`);
    await client.query(`UPDATE packages SET stock_quantity = 0 WHERE stock_quantity < 0`);

    // Add CHECK constraints to prevent stock from going negative in future (safe to run repeatedly)
    await client.query(`
      DO $$ BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.check_constraints 
          WHERE constraint_name = 'ingredients_stock_non_negative'
        ) THEN
          ALTER TABLE ingredients ADD CONSTRAINT ingredients_stock_non_negative CHECK (stock_quantity >= 0);
        END IF;
      END $$;
    `);
    await client.query(`
      DO $$ BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.check_constraints 
          WHERE constraint_name = 'packages_stock_non_negative'
        ) THEN
          ALTER TABLE packages ADD CONSTRAINT packages_stock_non_negative CHECK (stock_quantity >= 0);
        END IF;
      END $$;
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

    // Seed default ingredients (RAW_MATERIAL only) if table is empty
    const ingCount = await client.query('SELECT COUNT(*) FROM ingredients');
    if (parseInt(ingCount.rows[0].count) === 0) {
      await client.query(`
        INSERT INTO ingredients (name, unit, cost_per_unit, type, description) VALUES
        ('แป้งเค้กสาลี', 'กรัม', 0.05, 'RAW_MATERIAL', 'แป้งเค้กเนื้อละเอียดพิเศษ'),
        ('เนยสดแท้ (จืด)', 'กรัม', 0.35, 'RAW_MATERIAL', 'เนยสดอุณหภูมิห้อง'),
        ('น้ำตาลทรายขาว', 'กรัม', 0.03, 'RAW_MATERIAL', 'น้ำตาลทรายบริสุทธิ์'),
        ('ไข่ไก่ (เบอร์ 2)', 'ฟอง', 4.50, 'RAW_MATERIAL', 'ไข่ไก่สดคัดพิเศษ'),
        ('ผงโกโก้พรีเมียม', 'กรัม', 0.40, 'RAW_MATERIAL', 'ผงโกโก้เข้มข้น 100%'),
        ('ดาร์กช็อกโกแลต 70%', 'กรัม', 0.65, 'RAW_MATERIAL', 'ช็อกโกแลตคูเวอร์เจอร์'),
        ('นมสดพาสเจอร์ไรส์', 'มิลลิลิตร', 0.04, 'RAW_MATERIAL', 'นมโคสดแท้ 100%'),
        ('กลิ่นวานิลลาแท้', 'ช้อนชา', 2.00, 'RAW_MATERIAL', 'สารสกัดวานิลลาธรรมชาติ')
      `);
      console.log('Default ingredients seeded (เฉพาะวัตถุดิบ)');
    }

    // Seed default packages if table is empty
    const pkgCount = await client.query('SELECT COUNT(*) FROM packages');
    if (parseInt(pkgCount.rows[0].count) === 0) {
      await client.query(`
        INSERT INTO packages (name, unit, cost_per_unit, description) VALUES
        ('กล่องเค้ก 1 ปอนด์', 'ใบ', 15.00, 'กล่องกระดาษแข็งสำหรับเค้ก 1 ปอนด์'),
        ('ถุงกระดาษคราฟท์', 'ใบ', 5.00, 'ถุงกระดาษสีน้ำตาลสำหรับใส่ขนม'),
        ('กล่องคุกกี้ใส', 'ใบ', 12.00, 'กล่องพลาสติกใสพร้อมฝาปิด')
      `);
      console.log('Default packages seeded');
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
