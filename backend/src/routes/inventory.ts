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

    const result = await pool.query(
      `INSERT INTO packages (code, name, unit, cost_per_unit, stock_quantity, min_stock, expiry_alert_days, expiry_date, description)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [itemCode, name.trim(), unit.trim(), cost, qty, minStk, expAlert, expDate, description?.trim() || null]
    );

    const inserted = result.rows[0];
    if (!inserted.code) {
      const defaultCode = `PK-${String(inserted.id).padStart(4, '0')}`;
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

    const requestRes = await client.query(
      'INSERT INTO material_requests (user_id, notes, order_id) VALUES ($1, $2, $3) RETURNING id',
      [userId, notes || null, order_id || null]
    );
    const requestId = requestRes.rows[0].id;

    for (const item of items) {
      await client.query(
        'INSERT INTO material_request_items (request_id, ingredient_id, quantity) VALUES ($1, $2, $3)',
        [requestId, item.ingredient_id, item.quantity]
      );
    }

    await client.query('COMMIT');
    res.status(201).json({ id: requestId });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Create material request error:', error);
    res.status(500).json({ error: 'Internal server error' });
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
        SELECT mri.*, i.name as ingredient_name, i.unit
        FROM material_request_items mri
        LEFT JOIN ingredients i ON mri.ingredient_id = i.id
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

// Fulfill request and deduct stock
router.post('/request/:id/fulfill', authorize(Permission.INVENTORY_ISSUANCE), async (req: AuthRequest, res) => {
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

    // Get items
    const itemsRes = await client.query('SELECT ingredient_id, quantity FROM material_request_items WHERE request_id = $1', [requestId]);
    
    // Deduct stock
    for (const item of itemsRes.rows) {
      await client.query(
        'UPDATE ingredients SET stock_quantity = stock_quantity - $1 WHERE id = $2',
        [item.quantity, item.ingredient_id]
      );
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
    if (error.message === 'Request not found' || error.message === 'Request is not in PENDING state') {
      res.status(400).json({ error: error.message });
    } else {
      res.status(500).json({ error: 'Internal server error' });
    }
  } finally {
    client.release();
  }
});

export default router;
