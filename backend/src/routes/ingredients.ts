import { Router } from 'express';
import pool from '../db';
import { CreateIngredientRequest, UpdateIngredientRequest, Permission } from '../types';
import { authenticate, authorize } from '../middleware/auth';

const router = Router();

// All ingredient management routes require MENU_MANAGEMENT permission
router.use(authenticate, authorize(Permission.MENU_MANAGEMENT));

// Get all ingredients
router.get('/', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, name, unit, cost_per_unit, description, created_at, updated_at FROM ingredients ORDER BY name ASC'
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
    const { name, unit, cost_per_unit, description }: CreateIngredientRequest = req.body;

    if (!name || !unit) {
      return res.status(400).json({ error: 'Name and unit are required' });
    }

    const cost = cost_per_unit !== undefined ? Number(cost_per_unit) : 0;

    const result = await pool.query(
      `INSERT INTO ingredients (name, unit, cost_per_unit, description)
       VALUES ($1, $2, $3, $4)
       RETURNING id, name, unit, cost_per_unit, description, created_at, updated_at`,
      [name.trim(), unit.trim(), cost, description?.trim() || null]
    );

    res.status(201).json(result.rows[0]);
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
    const { name, unit, cost_per_unit, description }: UpdateIngredientRequest = req.body;

    if (!name && !unit && cost_per_unit === undefined && description === undefined) {
      return res.status(400).json({ error: 'At least one field is required to update' });
    }

    const updates: string[] = [];
    const values: any[] = [];
    let paramCount = 1;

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

    if (description !== undefined) {
      updates.push(`description = $${paramCount}`);
      values.push(description.trim());
      paramCount++;
    }

    updates.push('updated_at = CURRENT_TIMESTAMP');
    values.push(id);

    const query = `
      UPDATE ingredients
      SET ${updates.join(', ')}
      WHERE id = $${paramCount}
      RETURNING id, name, unit, cost_per_unit, description, created_at, updated_at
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
