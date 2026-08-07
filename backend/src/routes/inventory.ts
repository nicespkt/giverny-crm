import { Router } from 'express';
import pool from '../db';
import { Permission, CreatePackageRequest } from '../types';
import { authenticate, authorize, AuthRequest } from '../middleware/auth';

const router = Router();

// All inventory routes require authentication
router.use(authenticate);

// Get all ingredients with stock
router.get('/stock', authorize(Permission.INVENTORY, Permission.DASHBOARD), async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, code, name, unit, cost_per_unit, stock_quantity, min_stock, expiry_alert_days, type, expiry_date, description FROM ingredients ORDER BY name ASC'
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Get stock error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update ingredient stock manually
router.put('/stock/:id', authorize(Permission.INVENTORY), async (req, res) => {
  try {
    const ingredientId = parseInt(req.params.id);
    const { stock_quantity } = req.body;

    if (stock_quantity === undefined) {
      return res.status(400).json({ error: 'stock_quantity is required' });
    }

    const result = await pool.query(
      'UPDATE ingredients SET stock_quantity = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2 RETURNING *',
      [stock_quantity, ingredientId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Ingredient not found' });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error('Update stock error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ===== INVENTORY CATEGORIES =====

// Get all categories
router.get('/categories', authorize(Permission.INVENTORY, Permission.DASHBOARD), async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, key, label, prefix_code, description, is_system, created_at FROM inventory_categories ORDER BY id ASC'
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Get inventory categories error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create new category
router.post('/categories', authorize(Permission.INVENTORY), async (req, res) => {
  try {
    const { label, prefix_code, description } = req.body;
    if (!label || !label.trim()) {
      return res.status(400).json({ error: 'Category name is required' });
    }

    const trimmedLabel = label.trim();
    let genKey = trimmedLabel
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '_')
      .replace(/_+/g, '_')
      .replace(/^_|_$/g, '');

    if (!genKey) {
      genKey = `CAT_${Date.now()}`;
    }

    const existing = await pool.query('SELECT id FROM inventory_categories WHERE key = $1', [genKey]);
    if (existing.rows.length > 0) {
      genKey = `${genKey}_${Math.floor(100 + Math.random() * 900)}`;
    }

    let pCode = prefix_code?.trim().toUpperCase();
    if (!pCode) {
      const words = trimmedLabel.split(/\s+/);
      if (words.length >= 2) {
        pCode = (words[0][0] + words[1][0]).toUpperCase();
      } else {
        pCode = trimmedLabel.slice(0, 3).toUpperCase();
      }
    }

    const result = await pool.query(
      `INSERT INTO inventory_categories (key, label, prefix_code, description, is_system)
       VALUES ($1, $2, $3, $4, FALSE)
       RETURNING id, key, label, prefix_code, description, is_system, created_at`,
      [genKey, trimmedLabel, pCode, description?.trim() || null]
    );

    res.status(201).json(result.rows[0]);
  } catch (error: any) {
    console.error('Create category error:', error);
    if (error.code === '23505') {
      return res.status(409).json({ error: 'A category with this key or name already exists' });
    }
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete category
router.delete('/categories/:id', authorize(Permission.INVENTORY), async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const catRes = await pool.query('SELECT * FROM inventory_categories WHERE id = $1', [id]);
    if (catRes.rows.length === 0) {
      return res.status(404).json({ error: 'Category not found' });
    }

    const category = catRes.rows[0];
    if (category.is_system) {
      return res.status(400).json({ error: 'System categories cannot be deleted' });
    }

    const ingCheck = await pool.query('SELECT COUNT(*) FROM ingredients WHERE type = $1', [category.key]);
    if (parseInt(ingCheck.rows[0].count) > 0) {
      return res.status(400).json({ error: `Cannot delete category containing ${ingCheck.rows[0].count} item(s)` });
    }

    await pool.query('DELETE FROM inventory_categories WHERE id = $1', [id]);
    res.json({ message: 'Category deleted successfully' });
  } catch (error) {
    console.error('Delete category error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Restock endpoint (add quantity to existing item and optionally update expiry date for new lot)
router.post('/restock', authorize(Permission.INVENTORY), async (req, res) => {
  try {
    const { type, id, add_quantity, expiry_date } = req.body;
    const itemId = parseInt(id);
    const qtyToAdd = parseFloat(add_quantity);

    if (!type || isNaN(itemId) || isNaN(qtyToAdd) || qtyToAdd <= 0) {
      return res.status(400).json({ error: 'Please specify a valid item and quantity (> 0)' });
    }

    const expDate = expiry_date && expiry_date.trim() !== '' ? expiry_date.trim() : null;

    if (type === 'PACKAGE') {
      let query = 'UPDATE packages SET stock_quantity = stock_quantity + $1, updated_at = CURRENT_TIMESTAMP';
      const values: any[] = [qtyToAdd];
      let pCount = 2;
      if (expDate) {
        query += `, expiry_date = $${pCount}`;
        values.push(expDate);
        pCount++;
      }
      query += ` WHERE id = $${pCount} RETURNING *`;
      values.push(itemId);

      const result = await pool.query(query, values);
      if (result.rows.length === 0) {
        return res.status(404).json({ error: 'Packaging item not found' });
      }
      return res.json(result.rows[0]);
    } else {
      let query = 'UPDATE ingredients SET stock_quantity = stock_quantity + $1, updated_at = CURRENT_TIMESTAMP';
      const values: any[] = [qtyToAdd];
      let pCount = 2;
      if (expDate) {
        query += `, expiry_date = $${pCount}`;
        values.push(expDate);
        pCount++;
      }
      query += ` WHERE id = $${pCount} RETURNING *`;
      values.push(itemId);

      const result = await pool.query(query, values);
      if (result.rows.length === 0) {
        return res.status(404).json({ error: 'Item not found' });
      }
      return res.json(result.rows[0]);
    }
  } catch (error) {
    console.error('Restock error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ===== PACKAGES =====

// Get all packages with stock
router.get('/packages', authorize(Permission.INVENTORY, Permission.DASHBOARD), async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, code, name, unit, cost_per_unit, stock_quantity, min_stock, expiry_alert_days, expiry_date, description FROM packages ORDER BY name ASC'
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Get packages error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create new package
router.post('/packages', authorize(Permission.INVENTORY), async (req, res) => {
  try {
    const { code, name, unit, cost_per_unit, stock_quantity, min_stock, expiry_alert_days, expiry_date, description }: CreatePackageRequest = req.body;

    if (!name || !unit) {
      return res.status(400).json({ error: 'ชื่อและหน่วยนับจำเป็นต้องระบุ' });
    }

    const cost = cost_per_unit !== undefined ? Number(cost_per_unit) : 0;
    const qty = stock_quantity !== undefined ? Number(stock_quantity) : 0;
    const minStk = min_stock !== undefined && min_stock !== null ? Number(min_stock) : null;
    const expAlert = expiry_alert_days !== undefined && expiry_alert_days !== null ? Number(expiry_alert_days) : null;
    const expDate = expiry_date ? expiry_date : null;
    const itemCode = code?.trim() || null;

    // If a code is provided, check it doesn't already exist in ingredients table
    if (itemCode) {
      const dupIngredient = await pool.query('SELECT id FROM ingredients WHERE code = $1', [itemCode]);
      if (dupIngredient.rows.length > 0) {
        return res.status(409).json({ error: `Item code "${itemCode}" is already used by an ingredient. Codes must be unique across all items.` });
      }
      const dupPackage = await pool.query('SELECT id FROM packages WHERE code = $1', [itemCode]);
      if (dupPackage.rows.length > 0) {
        return res.status(409).json({ error: `Item code "${itemCode}" is already used by another package.` });
      }
    }

    const result = await pool.query(
      `INSERT INTO packages (code, name, unit, cost_per_unit, stock_quantity, min_stock, expiry_alert_days, expiry_date, description)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [itemCode, name.trim(), unit.trim(), cost, qty, minStk, expAlert, expDate, description?.trim() || null]
    );

    const inserted = result.rows[0];
    if (!inserted.code) {
      let prefix = 'PK';
      const catRes = await pool.query("SELECT prefix_code FROM inventory_categories WHERE key = 'PACKAGE'");
      if (catRes.rows.length > 0 && catRes.rows[0].prefix_code) {
        prefix = catRes.rows[0].prefix_code;
      }
      
      let defaultCode = `${prefix}-${String(inserted.id).padStart(4, '0')}`;
      
      // Make sure auto-generated code doesn't clash with ingredients either
      let dupCheck = await pool.query('SELECT id FROM ingredients WHERE code = $1', [defaultCode]);
      if (dupCheck.rows.length > 0) {
        defaultCode = `${prefix}G-${String(inserted.id).padStart(4, '0')}`;
      }
      
      await pool.query('UPDATE packages SET code = $1 WHERE id = $2', [defaultCode, inserted.id]);
      inserted.code = defaultCode;
    }

    res.status(201).json(inserted);
  } catch (error: any) {
    if (error.code === '23505') {
      return res.status(409).json({ error: 'ชื่อบรรจุภัณฑ์นี้มีอยู่ในระบบแล้ว' });
    }
    console.error('Create package error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update package (full or partial)
router.put('/packages/:id', authorize(Permission.INVENTORY), async (req, res) => {
  try {
    const packageId = parseInt(req.params.id);
    const { code, name, unit, cost_per_unit, stock_quantity, min_stock, expiry_alert_days, expiry_date, description } = req.body;

    const updates: string[] = [];
    const values: any[] = [];
    let paramCount = 1;

    if (code !== undefined) {
      updates.push(`code = $${paramCount}`);
      values.push(code.trim() || null);
      paramCount++;
    }

    if (name !== undefined) {
      updates.push(`name = $${paramCount}`);
      values.push(name.trim());
      paramCount++;
    }

    if (unit !== undefined) {
      updates.push(`unit = $${paramCount}`);
      values.push(unit.trim());
      paramCount++;
    }

    if (cost_per_unit !== undefined) {
      updates.push(`cost_per_unit = $${paramCount}`);
      values.push(Number(cost_per_unit));
      paramCount++;
    }

    if (stock_quantity !== undefined) {
      updates.push(`stock_quantity = $${paramCount}`);
      values.push(Number(stock_quantity));
      paramCount++;
    }

    if (min_stock !== undefined) {
      updates.push(`min_stock = $${paramCount}`);
      values.push(min_stock === null ? null : Number(min_stock));
      paramCount++;
    }

    if (expiry_alert_days !== undefined) {
      updates.push(`expiry_alert_days = $${paramCount}`);
      values.push(expiry_alert_days === null ? null : Number(expiry_alert_days));
      paramCount++;
    }

    if (expiry_date !== undefined) {
      updates.push(`expiry_date = $${paramCount}`);
      values.push(expiry_date || null);
      paramCount++;
    }

    if (description !== undefined) {
      updates.push(`description = $${paramCount}`);
      values.push(description.trim());
      paramCount++;
    }

    if (updates.length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }

    updates.push('updated_at = CURRENT_TIMESTAMP');
    values.push(packageId);

    const query = `
      UPDATE packages
      SET ${updates.join(', ')}
      WHERE id = $${paramCount}
      RETURNING *
    `;

    const result = await pool.query(query, values);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Package not found' });
    }

    res.json(result.rows[0]);
  } catch (error: any) {
    if (error.code === '23505') {
      return res.status(409).json({ error: 'ชื่อบรรจุภัณฑ์นี้มีอยู่ในระบบแล้ว' });
    }
    console.error('Update package error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete package
router.delete('/packages/:id', authorize(Permission.INVENTORY), async (req, res) => {
  try {
    const packageId = parseInt(req.params.id);
    const result = await pool.query('DELETE FROM packages WHERE id = $1 RETURNING id', [packageId]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Package not found' });
    }

    res.json({ message: 'Package deleted successfully' });
  } catch (error) {
    console.error('Delete package error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create material request
router.post('/request', authorize(Permission.INVENTORY_REQUEST), async (req: AuthRequest, res) => {
  const client = await pool.connect();
  try {
    const { notes, items, order_id } = req.body;
    const userId = req.user!.userId;

    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Items required' });
    }

    await client.query('BEGIN');

    // Validate stock availability from DB before creating the request
    for (const item of items) {
      if (!item.item_code) {
        throw new Error(`item_code is required for each item`);
      }
      if (!item.quantity || item.quantity <= 0) {
        throw new Error(`Quantity must be greater than zero`);
      }

      // Check ingredients table
      const ingCheck = await client.query(
        'SELECT name, stock_quantity FROM ingredients WHERE code = $1',
        [item.item_code]
      );
      if (ingCheck.rows.length > 0) {
        const avail = Number(ingCheck.rows[0].stock_quantity);
        if (avail <= 0) {
          throw new Error(`"${ingCheck.rows[0].name}" (${item.item_code}) สต็อกหมดแล้ว`);
        }
        if (avail < Number(item.quantity)) {
          throw new Error(`"${ingCheck.rows[0].name}" (${item.item_code}) สต็อกไม่พอ: มี ${avail} แต่ขอ ${item.quantity}`);
        }
        continue;
      }

      // Check packages table
      const pkgCheck = await client.query(
        'SELECT name, stock_quantity FROM packages WHERE code = $1',
        [item.item_code]
      );
      if (pkgCheck.rows.length > 0) {
        const avail = Number(pkgCheck.rows[0].stock_quantity);
        if (avail <= 0) {
          throw new Error(`"${pkgCheck.rows[0].name}" (${item.item_code}) สต็อกหมดแล้ว`);
        }
        if (avail < Number(item.quantity)) {
          throw new Error(`"${pkgCheck.rows[0].name}" (${item.item_code}) สต็อกไม่พอ: มี ${avail} แต่ขอ ${item.quantity}`);
        }
      }
    }

    const requestRes = await client.query(
      'INSERT INTO material_requests (user_id, notes, order_id) VALUES ($1, $2, $3) RETURNING id',
      [userId, notes || null, order_id || null]
    );
    const requestId = requestRes.rows[0].id;

    for (const item of items) {
      await client.query(
        'INSERT INTO material_request_items (request_id, ingredient_id, item_code, quantity) VALUES ($1, $2, $3, $4)',
        [requestId, item.ingredient_id || null, item.item_code, item.quantity]
      );
    }

    await client.query('COMMIT');
    res.status(201).json({ id: requestId });
  } catch (error: any) {
    await client.query('ROLLBACK');
    console.error('Create material request error:', error);
    const userMsg = error.message?.includes('สต็อก') ? error.message : 'Internal server error';
    res.status(userMsg === 'Internal server error' ? 500 : 400).json({ error: userMsg });
  } finally {
    client.release();
  }
});

// Get request queue (pending & completed)
router.get('/request', authorize(Permission.INVENTORY_ISSUANCE, Permission.DASHBOARD, Permission.INVENTORY_REQUEST), async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT 
        mr.*, 
        u1.username as requested_by_username,
        u2.username as fulfilled_by_username,
        o.order_number
      FROM material_requests mr
      LEFT JOIN users u1 ON mr.user_id = u1.id
      LEFT JOIN users u2 ON mr.fulfilled_by = u2.id
      LEFT JOIN orders o ON mr.order_id = o.id
      ORDER BY 
        CASE mr.status
          WHEN 'PENDING' THEN 1
          WHEN 'COMPLETED' THEN 2
          WHEN 'CANCELLED' THEN 3
        END,
        mr.created_at DESC
    `);

    const requests = await Promise.all(result.rows.map(async (request) => {
      const items = await pool.query(`
        SELECT mri.*,
          COALESCE(
            CASE WHEN mri.item_code IS NOT NULL THEN i.name ELSE NULL END,
            CASE WHEN mri.ingredient_id IS NOT NULL AND mri.item_code IS NULL THEN i2.name ELSE NULL END,
            CASE WHEN mri.item_code IS NOT NULL THEN pk.name ELSE NULL END
          ) as ingredient_name,
          COALESCE(
            CASE WHEN mri.item_code IS NOT NULL THEN i.unit ELSE NULL END,
            CASE WHEN mri.ingredient_id IS NOT NULL AND mri.item_code IS NULL THEN i2.unit ELSE NULL END,
            CASE WHEN mri.item_code IS NOT NULL THEN pk.unit ELSE NULL END
          ) as unit
        FROM material_request_items mri
        LEFT JOIN ingredients i ON mri.item_code IS NOT NULL AND mri.item_code = i.code
        LEFT JOIN ingredients i2 ON mri.item_code IS NULL AND mri.ingredient_id IS NOT NULL AND mri.ingredient_id = i2.id
        LEFT JOIN packages pk ON mri.item_code IS NOT NULL AND mri.item_code = pk.code
        WHERE mri.request_id = $1
      `, [request.id]);

      return { ...request, items: items.rows };
    }));

    res.json(requests);
  } catch (error) {
    console.error('Get material requests error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Accept request (Mark as preparing)
router.post('/request/:id/accept', authorize(Permission.INVENTORY_ISSUANCE), async (req: AuthRequest, res) => {
  const client = await pool.connect();
  try {
    const requestId = parseInt(req.params.id);
    const userId = req.user!.userId;

    await client.query('BEGIN');

    // Check if pending
    const checkRes = await client.query('SELECT status FROM material_requests WHERE id = $1 FOR UPDATE', [requestId]);
    if (checkRes.rows.length === 0) {
      throw new Error('Request not found');
    }
    if (checkRes.rows[0].status !== 'PENDING') {
      throw new Error('Request is not in PENDING state');
    }

    // Update status to ACCEPTED
    await client.query(
      'UPDATE material_requests SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
      ['ACCEPTED', requestId]
    );

    await client.query('COMMIT');
    res.json({ success: true });
  } catch (error: any) {
    await client.query('ROLLBACK');
    console.error('Accept request error:', error);
    if (error.message === 'Request not found' || error.message === 'Request is not in PENDING state') {
      res.status(400).json({ error: error.message });
    } else {
      res.status(500).json({ error: 'Internal server error' });
    }
  } finally {
    client.release();
  }
});

// Fulfill request and deduct stock
router.post('/request/:id/fulfill', authorize(Permission.INVENTORY_ISSUANCE), async (req: AuthRequest, res) => {
  const client = await pool.connect();
  try {
    const requestId = parseInt(req.params.id);
    const userId = req.user!.userId;

    await client.query('BEGIN');

    // Check if accepted (or pending for backwards compatibility during transition, but let's strictly require ACCEPTED)
    const checkRes = await client.query('SELECT status FROM material_requests WHERE id = $1 FOR UPDATE', [requestId]);
    if (checkRes.rows.length === 0) {
      throw new Error('Request not found');
    }
    if (checkRes.rows[0].status !== 'ACCEPTED' && checkRes.rows[0].status !== 'PENDING') {
      throw new Error('Request is not in ACCEPTED state');
    }

    // Get items with item_code for proper stock deduction
    const itemsRes = await client.query(
      'SELECT ingredient_id, item_code, quantity FROM material_request_items WHERE request_id = $1',
      [requestId]
    );

    // Check stock availability first
    for (const item of itemsRes.rows) {
      if (item.item_code) {
        // Check ingredients table first
        const ingCheck = await client.query(
          'SELECT stock_quantity FROM ingredients WHERE code = $1',
          [item.item_code]
        );
        if (ingCheck.rows.length > 0) {
          if (Number(ingCheck.rows[0].stock_quantity) < Number(item.quantity)) {
            throw new Error(`สต็อกไม่พอ: รหัส ${item.item_code} มีแค่ ${ingCheck.rows[0].stock_quantity} แต่ต้องการ ${item.quantity}`);
          }
          continue;
        }
        // Check packages table
        const pkgCheck = await client.query(
          'SELECT stock_quantity FROM packages WHERE code = $1',
          [item.item_code]
        );
        if (pkgCheck.rows.length > 0) {
          if (Number(pkgCheck.rows[0].stock_quantity) < Number(item.quantity)) {
            throw new Error(`สต็อกไม่พอ: รหัส ${item.item_code} มีแค่ ${pkgCheck.rows[0].stock_quantity} แต่ต้องการ ${item.quantity}`);
          }
        }
      } else if (item.ingredient_id) {
        // Fallback for old records without item_code
        const ingCheck = await client.query(
          'SELECT stock_quantity FROM ingredients WHERE id = $1',
          [item.ingredient_id]
        );
        if (ingCheck.rows.length > 0 && Number(ingCheck.rows[0].stock_quantity) < Number(item.quantity)) {
          throw new Error(`สต็อกไม่พอสำหรับ ingredient id ${item.ingredient_id}`);
        }
      }
    }

    // Deduct stock (GREATEST ensures stock never goes below 0)
    for (const item of itemsRes.rows) {
      if (item.item_code) {
        // Try deducting from ingredients by code
        const ingUpdate = await client.query(
          'UPDATE ingredients SET stock_quantity = GREATEST(stock_quantity - $1, 0), updated_at = CURRENT_TIMESTAMP WHERE code = $2 RETURNING id',
          [item.quantity, item.item_code]
        );
        if (ingUpdate.rowCount === 0) {
          // Not found in ingredients, try packages
          await client.query(
            'UPDATE packages SET stock_quantity = GREATEST(stock_quantity - $1, 0), updated_at = CURRENT_TIMESTAMP WHERE code = $2',
            [item.quantity, item.item_code]
          );
        }
      } else if (item.ingredient_id) {
        // Fallback for old records without item_code
        await client.query(
          'UPDATE ingredients SET stock_quantity = GREATEST(stock_quantity - $1, 0), updated_at = CURRENT_TIMESTAMP WHERE id = $2',
          [item.quantity, item.ingredient_id]
        );
      }
    }

    // Update status
    await client.query(
      'UPDATE material_requests SET status = $1, fulfilled_by = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $3',
      ['COMPLETED', userId, requestId]
    );

    await client.query('COMMIT');
    res.json({ success: true });
  } catch (error: any) {
    await client.query('ROLLBACK');
    console.error('Fulfill request error:', error);
    if (error.message === 'Request not found' || error.message === 'Request is not in ACCEPTED state') {
      res.status(400).json({ error: error.message });
    } else {
      res.status(500).json({ error: 'Internal server error' });
    }
  } finally {
    client.release();
  }
});

// Cancel request
router.post('/request/:id/cancel', authorize(Permission.INVENTORY_ISSUANCE), async (req: AuthRequest, res) => {
  const client = await pool.connect();
  try {
    const requestId = parseInt(req.params.id);
    const userId = req.user!.userId;

    await client.query('BEGIN');

    // Check if pending or accepted
    const checkRes = await client.query('SELECT status FROM material_requests WHERE id = $1 FOR UPDATE', [requestId]);
    if (checkRes.rows.length === 0) {
      throw new Error('Request not found');
    }
    if (checkRes.rows[0].status !== 'PENDING' && checkRes.rows[0].status !== 'ACCEPTED') {
      throw new Error('Only pending or accepted requests can be cancelled');
    }

    // Update status
    await client.query(
      'UPDATE material_requests SET status = $1, fulfilled_by = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $3',
      ['CANCELLED', userId, requestId]
    );

    await client.query('COMMIT');
    res.json({ success: true });
  } catch (error: any) {
    await client.query('ROLLBACK');
    console.error('Cancel request error:', error);
    if (error.message === 'Request not found' || error.message === 'Only pending or accepted requests can be cancelled') {
      res.status(400).json({ error: error.message });
    } else {
      res.status(500).json({ error: 'Internal server error' });
    }
  } finally {
    client.release();
  }
});

export default router;
