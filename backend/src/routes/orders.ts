import { Router } from 'express';
import pool from '../db';
import { CreateOrderRequest, Permission } from '../types';
import { authenticate, authorize, AuthRequest } from '../middleware/auth';

const router = Router();

// All orders routes require authentication
router.use(authenticate);

// Get all orders (Accessible by ORDERS and DASHBOARD)
router.get('/', authorize(Permission.ORDERS, Permission.DASHBOARD), async (req: AuthRequest, res) => {
  try {
    const result = await pool.query(`
      SELECT o.*, u.username as created_by_username
      FROM orders o
      LEFT JOIN users u ON o.created_by = u.id
      ORDER BY o.created_at DESC
    `);

    const orders = await Promise.all(result.rows.map(async (order) => {
      const items = await pool.query(`
        SELECT oi.*, m.name as menu_name
        FROM order_items oi
        LEFT JOIN menus m ON oi.menu_id = m.id
        WHERE oi.order_id = $1
      `, [order.id]);

      return { ...order, items: items.rows };
    }));

    res.json(orders);
  } catch (error) {
    console.error('Get orders error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get single order (Accessible by ORDERS and DASHBOARD)
router.get('/:id', authorize(Permission.ORDERS, Permission.DASHBOARD), async (req, res) => {
  try {
    const orderId = parseInt(req.params.id);
    const result = await pool.query(`
      SELECT o.*, u.username as created_by_username
      FROM orders o
      LEFT JOIN users u ON o.created_by = u.id
      WHERE o.id = $1
    `, [orderId]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Order not found' });
    }

    const order = result.rows[0];
    const items = await pool.query(`
      SELECT oi.*, m.name as menu_name
      FROM order_items oi
      LEFT JOIN menus m ON oi.menu_id = m.id
      WHERE oi.order_id = $1
    `, [orderId]);

    res.json({ ...order, items: items.rows });
  } catch (error) {
    console.error('Get order error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create order (Requires ORDERS permission)
router.post('/', authorize(Permission.ORDERS), async (req: AuthRequest, res) => {
  const client = await pool.connect();
  try {
    const { customer_name, notes, items }: CreateOrderRequest = req.body;

    if (!items || items.length === 0) {
      return res.status(400).json({ error: 'Order must have at least one item' });
    }

    await client.query('BEGIN');

    // Generate order number
    const orderNumber = `ORD${Date.now()}`;

    // Create order
    const orderResult = await client.query(`
      INSERT INTO orders (order_number, created_by, customer_name, notes, status)
      VALUES ($1, $2, $3, $4, 'PENDING')
      RETURNING *
    `, [orderNumber, req.user!.userId, customer_name, notes]);

    const order = orderResult.rows[0];
    let totalAmount = 0;

    // Add order items
    for (const item of items) {
      const menu = await client.query('SELECT * FROM menus WHERE id = $1', [item.menu_id]);
      if (menu.rows.length === 0) {
        throw new Error(`Menu with id ${item.menu_id} not found`);
      }

      const menuData = menu.rows[0];
      const subtotal = menuData.price * item.quantity;
      totalAmount += subtotal;

      await client.query(`
        INSERT INTO order_items (order_id, menu_id, quantity, unit_price, subtotal, notes)
        VALUES ($1, $2, $3, $4, $5, $6)
      `, [order.id, item.menu_id, item.quantity, menuData.price, subtotal, item.notes || null]);
    }

    // Update total amount
    await client.query('UPDATE orders SET total_amount = $1 WHERE id = $2', [totalAmount, order.id]);

    // Create production queue entry
    await client.query(`
      INSERT INTO production_queue (order_id, status)
      VALUES ($1, 'PENDING')
    `, [order.id]);

    await client.query('COMMIT');

    const finalOrder = await client.query(`
      SELECT o.*, u.username as created_by_username
      FROM orders o
      LEFT JOIN users u ON o.created_by = u.id
      WHERE o.id = $1
    `, [order.id]);

    const itemsResult = await client.query(`
      SELECT oi.*, m.name as menu_name
      FROM order_items oi
      LEFT JOIN menus m ON oi.menu_id = m.id
      WHERE oi.order_id = $1
    `, [order.id]);

    res.status(201).json({ ...finalOrder.rows[0], items: itemsResult.rows });
  } catch (error: any) {
    await client.query('ROLLBACK');
    console.error('Create order error:', error);
    res.status(500).json({ error: error.message || 'Internal server error' });
  } finally {
    client.release();
  }
});

// Cancel order
router.put('/:id/cancel', authorize(Permission.ORDERS), async (req: AuthRequest, res) => {
  const client = await pool.connect();
  try {
    const orderId = parseInt(req.params.id);
    await client.query('BEGIN');
    
    const result = await client.query(`
      UPDATE orders SET status = 'CANCELLED', updated_at = CURRENT_TIMESTAMP
      WHERE id = $1 RETURNING *
    `, [orderId]);

    if (result.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Order not found' });
    }

    // Delete from production queue so it doesn't show up in production page
    await client.query('DELETE FROM production_queue WHERE order_id = $1', [orderId]);
    
    await client.query('COMMIT');
    res.json(result.rows[0]);
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Cancel order error:', error);
    res.status(500).json({ error: 'Internal server error' });
  } finally {
    client.release();
  }
});

// Edit order
router.put('/:id', authorize(Permission.ORDERS), async (req: AuthRequest, res) => {
  const client = await pool.connect();
  try {
    const orderId = parseInt(req.params.id);
    const { customer_name, notes, items }: CreateOrderRequest = req.body;

    if (!items || items.length === 0) {
      return res.status(400).json({ error: 'Order must have at least one item' });
    }

    await client.query('BEGIN');

    // Check if order exists
    const orderResult = await client.query('SELECT * FROM orders WHERE id = $1', [orderId]);
    if (orderResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Order not found' });
    }

    // Update orders table
    await client.query(`
      UPDATE orders 
      SET customer_name = $1, notes = $2, updated_at = CURRENT_TIMESTAMP
      WHERE id = $3
    `, [customer_name, notes, orderId]);

    // Delete old items
    await client.query('DELETE FROM order_items WHERE order_id = $1', [orderId]);

    let totalAmount = 0;
    // Add new items
    for (const item of items) {
      const menu = await client.query('SELECT * FROM menus WHERE id = $1', [item.menu_id]);
      if (menu.rows.length === 0) {
        throw new Error(`Menu with id ${item.menu_id} not found`);
      }

      const menuData = menu.rows[0];
      const subtotal = menuData.price * item.quantity;
      totalAmount += subtotal;

      await client.query(`
        INSERT INTO order_items (order_id, menu_id, quantity, unit_price, subtotal, notes)
        VALUES ($1, $2, $3, $4, $5, $6)
      `, [orderId, item.menu_id, item.quantity, menuData.price, subtotal, item.notes || null]);
    }

    // Update total amount
    await client.query('UPDATE orders SET total_amount = $1 WHERE id = $2', [totalAmount, orderId]);

    await client.query('COMMIT');

    const finalOrder = await client.query(`
      SELECT o.*, u.username as created_by_username
      FROM orders o
      LEFT JOIN users u ON o.created_by = u.id
      WHERE o.id = $1
    `, [orderId]);

    const itemsResult = await client.query(`
      SELECT oi.*, m.name as menu_name
      FROM order_items oi
      LEFT JOIN menus m ON oi.menu_id = m.id
      WHERE oi.order_id = $1
    `, [orderId]);

    res.json({ ...finalOrder.rows[0], items: itemsResult.rows });
  } catch (error: any) {
    await client.query('ROLLBACK');
    console.error('Update order error:', error);
    res.status(500).json({ error: error.message || 'Internal server error' });
  } finally {
    client.release();
  }
});

// Delete order (admin only)
router.delete('/:id', authorize(Permission.ORDERS), async (req, res) => {
  try {
    const orderId = parseInt(req.params.id);
    const result = await pool.query('DELETE FROM orders WHERE id = $1 RETURNING id', [orderId]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Order not found' });
    }

    res.json({ message: 'Order deleted successfully' });
  } catch (error) {
    console.error('Delete order error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
