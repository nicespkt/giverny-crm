import { Router } from 'express';
import pool from '../db';
import { CreateIngredientRequest, UpdateIngredientRequest, Permission } from '../types';
import { authenticate, authorize } from '../middleware/auth';

const router = Router();

// All ingredient management routes require MENU_MANAGEMENT or INVENTORY permission
router.use(authenticate, authorize(Permission.MENU_MANAGEMENT, Permission.INVENTORY));

// Get all ingredients
router.get('/', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, code, name, unit, cost_per_unit, stock_quantity, min_stock, expiry_alert_days, type, expiry_date, description, created_at, updated_at FROM ingredients ORDER BY name ASC'
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Get ingredients error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get single ingredient
router.get('/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const result = await pool.query('SELECT * FROM ingredients WHERE id = $1', [id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Ingredient not found' });
    }
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Get ingredient error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create ingredient
router.post('/', async (req, res) => {
  try {
    const { code, name, unit, cost_per_unit, stock_quantity, min_stock, expiry_alert_days, type, expiry_date, description }: CreateIngredientRequest = req.body;

    if (!name || !unit) {
      return res.status(400).json({ error: 'Name and unit are required' });
    }

    const cost = cost_per_unit !== undefined ? Number(cost_per_unit) : 0;
    const stockQty = stock_quantity !== undefined ? Number(stock_quantity) : 0;
    const minStk = min_stock !== undefined && min_stock !== null ? Number(min_stock) : null;
    const expAlert = expiry_alert_days !== undefined && expiry_alert_days !== null ? Number(expiry_alert_days) : null;
    const itemType = type || 'RAW_MATERIAL';
    const expDate = expiry_date ? expiry_date : null;
    const itemCode = code?.trim() || null;

    // Check code uniqueness across both tables
    if (itemCode) {
      const dupPackage = await pool.query('SELECT id FROM packages WHERE code = $1', [itemCode]);
      if (dupPackage.rows.length > 0) {
        return res.status(409).json({ error: `Item code "${itemCode}" is already used by a package. Codes must be unique across all items.` });
      }
      const dupIng = await pool.query('SELECT id FROM ingredients WHERE code = $1', [itemCode]);
      if (dupIng.rows.length > 0) {
        return res.status(409).json({ error: `Item code "${itemCode}" is already used by another ingredient.` });
      }
    }

    const result = await pool.query(
      `INSERT INTO ingredients (code, name, unit, cost_per_unit, stock_quantity, min_stock, expiry_alert_days, type, expiry_date, description)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING id, code, name, unit, cost_per_unit, stock_quantity, min_stock, expiry_alert_days, type, expiry_date, description, created_at, updated_at`,
      [itemCode, name.trim(), unit.trim(), cost, stockQty, minStk, expAlert, itemType, expDate, description?.trim() || null]
    );

    const inserted = result.rows[0];
    if (!inserted.code) {
      let prefix = 'RM';
      const catRes = await pool.query('SELECT prefix_code FROM inventory_categories WHERE key = $1', [itemType]);
      if (catRes.rows.length > 0 && catRes.rows[0].prefix_code) {
        prefix = catRes.rows[0].prefix_code;
      }
      const defaultCode = `${prefix}-${String(inserted.id).padStart(4, '0')}`;
      await pool.query('UPDATE ingredients SET code = $1 WHERE id = $2', [defaultCode, inserted.id]);
      inserted.code = defaultCode;
    }

    res.status(201).json(inserted);
  } catch (error: any) {
    if (error.code === '23505') {
      return res.status(409).json({ error: 'ชื่อวัตถุดิบนี้มีอยู่ในระบบแล้ว' });
    }
    console.error('Create ingredient error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update ingredient
router.patch('/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { code, name, unit, cost_per_unit, stock_quantity, min_stock, expiry_alert_days, type, expiry_date, description }: UpdateIngredientRequest = req.body;

    if (
      code === undefined &&
      name === undefined &&
      unit === undefined &&
      cost_per_unit === undefined &&
      stock_quantity === undefined &&
      min_stock === undefined &&
      expiry_alert_days === undefined &&
      type === undefined &&
      expiry_date === undefined &&
      description === undefined
    ) {
      return res.status(400).json({ error: 'At least one field is required to update' });
    }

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

    if (description !== undefined) {
      updates.push(`description = $${paramCount}`);
      values.push(description.trim());
      paramCount++;
    }

    if (type !== undefined) {
      updates.push(`type = $${paramCount}`);
      values.push(type);
      paramCount++;
    }

    if (expiry_date !== undefined) {
      updates.push(`expiry_date = $${paramCount}`);
      values.push(expiry_date || null);
      paramCount++;
    }

    updates.push('updated_at = CURRENT_TIMESTAMP');
    values.push(id);

    const query = `
      UPDATE ingredients
      SET ${updates.join(', ')}
      WHERE id = $${paramCount}
      RETURNING id, code, name, unit, cost_per_unit, stock_quantity, min_stock, expiry_alert_days, type, expiry_date, description, created_at, updated_at
    `;

    const result = await pool.query(query, values);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Ingredient not found' });
    }

    res.json(result.rows[0]);
  } catch (error: any) {
    if (error.code === '23505') {
      return res.status(409).json({ error: 'ชื่อวัตถุดิบนี้มีอยู่ในระบบแล้ว' });
    }
    console.error('Update ingredient error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete ingredient
router.delete('/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id);

    // Check if ingredient is used in any menus
    const usageCheck = await pool.query(
      `SELECT m.name as menu_name 
       FROM menu_ingredients mi 
       JOIN menus m ON m.id = mi.menu_id 
       WHERE mi.ingredient_id = $1`,
      [id]
    );

    if (usageCheck.rows.length > 0) {
      const menuNames = usageCheck.rows.map(r => r.menu_name).join(', ');
      return res.status(400).json({
        error: `ไม่สามารถลบวัตถุดิบนี้ได้เนื่องจากถูกใช้งานอยู่ในสูตรเมนู: ${menuNames}`
      });
    }

    const result = await pool.query('DELETE FROM ingredients WHERE id = $1 RETURNING id', [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Ingredient not found' });
    }

    res.json({ message: 'Ingredient deleted successfully' });
  } catch (error) {
    console.error('Delete ingredient error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
