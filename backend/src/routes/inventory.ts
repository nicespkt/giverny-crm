import { Router } from 'express';
import pool from '../db';
import { Permission } from '../types';
import { authenticate, authorize, AuthRequest } from '../middleware/auth';

const router = Router();

// All inventory routes require authentication
router.use(authenticate);

// Get all ingredients with stock
router.get('/stock', authorize(Permission.INVENTORY, Permission.DASHBOARD), async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, name, unit, cost_per_unit, stock_quantity, description FROM ingredients ORDER BY name ASC'
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Get stock error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update stock manually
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

// Create material request
router.post('/request', authorize(Permission.INVENTORY_REQUEST), async (req: AuthRequest, res) => {
  const client = await pool.connect();
  try {
    const { notes, items } = req.body;
    const userId = req.user!.userId;

    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Items required' });
    }

    await client.query('BEGIN');

    const requestRes = await client.query(
      'INSERT INTO material_requests (user_id, notes) VALUES ($1, $2) RETURNING id',
      [userId, notes || null]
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
router.get('/request', authorize(Permission.INVENTORY_ISSUANCE, Permission.DASHBOARD), async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT 
        mr.*, 
        u1.username as requested_by_username,
        u2.username as fulfilled_by_username
      FROM material_requests mr
      LEFT JOIN users u1 ON mr.user_id = u1.id
      LEFT JOIN users u2 ON mr.fulfilled_by = u2.id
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
