import { Router } from 'express';
import bcrypt from 'bcryptjs';
import pool from '../db';
import { CreateUserRequest, UpdateUserRequest, Permission } from '../types';
import { authenticate, authorize, AuthRequest } from '../middleware/auth';

const router = Router();

// All user management routes require USER_MANAGEMENT permission
router.use(authenticate, authorize(Permission.USER_MANAGEMENT));

// Get all users
router.get('/', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, username, email, permissions, created_at, updated_at FROM users ORDER BY created_at DESC'
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Get users error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create new user
router.post('/', async (req, res) => {
  try {
    const { username, email, password, permissions }: CreateUserRequest = req.body;

    if (!username || !email || !password || !permissions) {
      return res.status(400).json({ error: 'All fields required' });
    }

    if (!Array.isArray(permissions)) {
      return res.status(400).json({ error: 'Invalid permissions' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const result = await pool.query(
      'INSERT INTO users (username, email, password, permissions) VALUES ($1, $2, $3, $4) RETURNING id, username, email, permissions, created_at, updated_at',
      [username, email, hashedPassword, JSON.stringify(permissions)]
    );

    res.status(201).json(result.rows[0]);
  } catch (error: any) {
    if (error.code === '23505') {
      return res.status(409).json({ error: 'Username or email already exists' });
    }
    console.error('Create user error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update user (change permissions or reset password)
router.patch('/:id', async (req, res) => {
  try {
    const userId = parseInt(req.params.id);
    const { permissions, password, reset_to_default }: UpdateUserRequest = req.body;

    if (!permissions && !password && !reset_to_default) {
      return res.status(400).json({ error: 'Permissions, password, or reset_to_default required' });
    }

    // Prevent modifying the default admin
    const adminUsername = process.env.ADMIN_USERNAME;
    if (!adminUsername) {
      return res.status(500).json({ error: 'ADMIN_USERNAME is not configured in .env' });
    }

    const userResult = await pool.query('SELECT username FROM users WHERE id = $1', [userId]);
    if (userResult.rows.length > 0 && userResult.rows[0].username === adminUsername) {
      return res.status(403).json({ error: 'Cannot modify the admin account' });
    }

    const updates: string[] = [];
    const values: any[] = [];
    let paramCount = 1;

    if (permissions) {
      if (!Array.isArray(permissions)) {
        return res.status(400).json({ error: 'Invalid permissions' });
      }
      updates.push(`permissions = $${paramCount}`);
      values.push(JSON.stringify(permissions));
      paramCount++;
    }

    if (reset_to_default) {
      const defaultPassword = process.env.DEFAULT_PASSWORD;
      if (!defaultPassword) {
        return res.status(500).json({ error: 'DEFAULT_PASSWORD is not configured in .env' });
      }
      const hashedPassword = await bcrypt.hash(defaultPassword, 10);
      updates.push(`password = $${paramCount}`);
      values.push(hashedPassword);
      paramCount++;
    } else if (password) {
      const hashedPassword = await bcrypt.hash(password, 10);
      updates.push(`password = $${paramCount}`);
      values.push(hashedPassword);
      paramCount++;
    }

    updates.push(`updated_at = CURRENT_TIMESTAMP`);
    values.push(userId);

    const query = `
      UPDATE users
      SET ${updates.join(', ')}
      WHERE id = $${paramCount}
      RETURNING id, username, email, permissions, created_at, updated_at
    `;

    const result = await pool.query(query, values);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error('Update user error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete user
router.delete('/:id', async (req, res) => {
  try {
    const userId = parseInt(req.params.id);

    // Prevent deleting yourself
    if (userId === (req as AuthRequest).user!.userId) {
      return res.status(400).json({ error: 'Cannot delete your own account' });
    }

    // Prevent deleting the default admin
    const adminUsername = process.env.ADMIN_USERNAME;
    if (!adminUsername) {
      return res.status(500).json({ error: 'ADMIN_USERNAME is not configured in .env' });
    }

    const userResult = await pool.query('SELECT username FROM users WHERE id = $1', [userId]);
    if (userResult.rows.length > 0 && userResult.rows[0].username === adminUsername) {
      return res.status(403).json({ error: 'Cannot delete the admin account' });
    }

    const result = await pool.query('DELETE FROM users WHERE id = $1 RETURNING id', [userId]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json({ message: 'User deleted successfully' });
  } catch (error) {
    console.error('Delete user error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
