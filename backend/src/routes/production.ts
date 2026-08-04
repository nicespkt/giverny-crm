import { Router } from 'express';
import pool from '../db';
import { Permission } from '../types';
import { authenticate, authorize, AuthRequest } from '../middleware/auth';

const router = Router();

router.use(authenticate);

// Get production queue (Accessible by PRODUCTION and DASHBOARD)
router.get('/queue', authorize(Permission.PRODUCTION, Permission.DASHBOARD), async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        pq.*,
        o.order_number,
        o.customer_name as order_customer_name,
        o.total_amount,
        o.created_at as order_created_at,
        u1.username as created_by_username,
        u2.username as assigned_to_username
      FROM production_queue pq
      LEFT JOIN orders o ON pq.order_id = o.id
      LEFT JOIN users u1 ON o.created_by = u1.id
      LEFT JOIN users u2 ON pq.assigned_to = u2.id
      ORDER BY
        CASE pq.status
          WHEN 'IN_PROGRESS' THEN 1
          WHEN 'PENDING' THEN 2
          WHEN 'COMPLETED' THEN 3
        END,
        pq.created_at ASC
    `);

    const queue = await Promise.all(result.rows.map(async (item) => {
      // Get order items with menu details and ingredients
      const items = await pool.query(`
        SELECT
          oi.*,
          m.name as menu_name,
          m.category,
          m.description,
          m.recipe_instructions
        FROM order_items oi
        LEFT JOIN menus m ON oi.menu_id = m.id
        WHERE oi.order_id = $1
      `, [item.order_id]);

      // Get ingredients for each menu item
      const itemsWithIngredients = await Promise.all(items.rows.map(async (orderItem) => {
        const ingredients = await pool.query(`
          SELECT
            mi.*,
            i.name as ingredient_name,
            i.cost_per_unit
          FROM menu_ingredients mi
          LEFT JOIN ingredients i ON mi.ingredient_id = i.id
          WHERE mi.menu_id = $1
        `, [orderItem.menu_id]);

        return { ...orderItem, ingredients: ingredients.rows };
      }));

      return { ...item, order_items: itemsWithIngredients };
    }));

    res.json(queue);
  } catch (error) {
    console.error('Get production queue error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Accept production item (Requires PRODUCTION permission)
router.post('/:id/accept', authorize(Permission.PRODUCTION), async (req: AuthRequest, res) => {
  try {
    const queueId = parseInt(req.params.id);

    const result = await pool.query(`
      UPDATE production_queue
      SET
        status = 'IN_PROGRESS',
        assigned_to = $1,
        accepted_at = CURRENT_TIMESTAMP,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = $2 AND status = 'PENDING'
      RETURNING *
    `, [req.user!.userId, queueId]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Production item not found or already accepted' });
    }

    // Update order status
    await pool.query(`
      UPDATE orders
      SET status = 'IN_PRODUCTION', updated_at = CURRENT_TIMESTAMP
      WHERE id = $1
    `, [result.rows[0].order_id]);

    res.json(result.rows[0]);
  } catch (error) {
    console.error('Accept production error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Complete production item (Requires PRODUCTION permission)
router.post('/:id/complete', authorize(Permission.PRODUCTION), async (req: AuthRequest, res) => {
  try {
    const queueId = parseInt(req.params.id);
    const { notes } = req.body;

    const result = await pool.query(`
      UPDATE production_queue
      SET
        status = 'COMPLETED',
        completed_at = CURRENT_TIMESTAMP,
        notes = COALESCE($1, notes),
        updated_at = CURRENT_TIMESTAMP
      WHERE id = $2 AND status = 'IN_PROGRESS'
      RETURNING *
    `, [notes, queueId]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Production item not found or not in progress' });
    }

    // Update order status
    await pool.query(`
      UPDATE orders
      SET status = 'COMPLETED', updated_at = CURRENT_TIMESTAMP
      WHERE id = $1
    `, [result.rows[0].order_id]);

    res.json(result.rows[0]);
  } catch (error) {
    console.error('Complete production error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
