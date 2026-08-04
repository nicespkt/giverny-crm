import { Router } from 'express';
import pool from '../db';
import { CreateMenuRequest, UpdateMenuRequest, Permission } from '../types';
import { authenticate, authorize } from '../middleware/auth';

const router = Router();

// Helper to fetch full menu details with ingredients
const getMenuWithIngredients = async (menuId: number) => {
  const menuRes = await pool.query('SELECT * FROM menus WHERE id = $1', [menuId]);
  if (menuRes.rows.length === 0) return null;

  const menu = menuRes.rows[0];

  const ingRes = await pool.query(
    `SELECT mi.id, mi.menu_id, mi.ingredient_id, i.name as ingredient_name,
            mi.quantity, mi.unit, mi.notes, i.cost_per_unit
     FROM menu_ingredients mi
     JOIN ingredients i ON i.id = mi.ingredient_id
     WHERE mi.menu_id = $1
     ORDER BY mi.id ASC`,
    [menuId]
  );

  menu.ingredients = ingRes.rows;
  return menu;
};

// Get all menus with ingredients
// Get all menus (authenticated users can read)
router.get('/', authenticate, async (req, res) => {
  try {
    const menusRes = await pool.query(
      'SELECT * FROM menus ORDER BY created_at DESC'
    );

    const menus = menusRes.rows;

    if (menus.length > 0) {
      const menuIds = menus.map(m => m.id);
      const ingRes = await pool.query(
        `SELECT mi.id, mi.menu_id, mi.ingredient_id, i.name as ingredient_name,
                mi.quantity, mi.unit, mi.notes, i.cost_per_unit
         FROM menu_ingredients mi
         JOIN ingredients i ON i.id = mi.ingredient_id
         WHERE mi.menu_id = ANY($1)
         ORDER BY mi.id ASC`,
        [menuIds]
      );

      const ingredientsByMenu: Record<number, any[]> = {};
      ingRes.rows.forEach(ing => {
        if (!ingredientsByMenu[ing.menu_id]) {
          ingredientsByMenu[ing.menu_id] = [];
        }
        ingredientsByMenu[ing.menu_id].push(ing);
      });

      menus.forEach(menu => {
        menu.ingredients = ingredientsByMenu[menu.id] || [];
      });
    }

    res.json(menus);
  } catch (error) {
    console.error('Get menus error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get single menu (authenticated users can read)
router.get('/:id', authenticate, async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const menu = await getMenuWithIngredients(id);
    if (!menu) {
      return res.status(404).json({ error: 'Menu not found' });
    }
    res.json(menu);
  } catch (error) {
    console.error('Get menu error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create menu with ingredients and recipe instructions (admin only)
router.post('/', authenticate, authorize(Permission.MENU_MANAGEMENT), async (req, res) => {
  const client = await pool.connect();
  try {
    const {
      name,
      category,
      price,
      description,
      recipe_instructions,
      image_url,
      ingredients = []
    }: CreateMenuRequest = req.body;

    if (!name || !category) {
      return res.status(400).json({ error: 'Name and category are required' });
    }

    await client.query('BEGIN');

    const menuRes = await client.query(
      `INSERT INTO menus (name, category, price, description, recipe_instructions, image_url)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [
        name.trim(),
        category.trim(),
        price !== undefined ? Number(price) : 0,
        description?.trim() || null,
        recipe_instructions?.trim() || null,
        image_url?.trim() || null
      ]
    );

    const createdMenu = menuRes.rows[0];

    if (ingredients.length > 0) {
      for (const ing of ingredients) {
        if (ing.ingredient_id && ing.quantity > 0) {
          await client.query(
            `INSERT INTO menu_ingredients (menu_id, ingredient_id, quantity, unit, notes)
             VALUES ($1, $2, $3, $4, $5)`,
            [
              createdMenu.id,
              ing.ingredient_id,
              Number(ing.quantity),
              ing.unit || 'กรัม',
              ing.notes?.trim() || null
            ]
          );
        }
      }
    }

    await client.query('COMMIT');

    const fullMenu = await getMenuWithIngredients(createdMenu.id);
    res.status(201).json(fullMenu);
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Create menu error:', error);
    res.status(500).json({ error: 'Internal server error' });
  } finally {
    client.release();
  }
});

// Update menu
router.put('/:id', authenticate, authorize(Permission.MENU_MANAGEMENT), async (req, res) => {
  const client = await pool.connect();
  try {
    const id = parseInt(req.params.id);
    const {
      name,
      category,
      price,
      description,
      recipe_instructions,
      image_url,
      ingredients
    }: UpdateMenuRequest = req.body;

    if (!name || !category) {
      return res.status(400).json({ error: 'Name and category are required' });
    }

    await client.query('BEGIN');

    const menuRes = await client.query(
      `UPDATE menus
       SET name = $1,
           category = $2,
           price = $3,
           description = $4,
           recipe_instructions = $5,
           image_url = $6,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $7
       RETURNING *`,
      [
        name.trim(),
        category.trim(),
        price !== undefined ? Number(price) : 0,
        description?.trim() || null,
        recipe_instructions?.trim() || null,
        image_url?.trim() || null,
        id
      ]
    );

    if (menuRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Menu not found' });
    }

    if (ingredients !== undefined) {
      // Replace existing menu ingredients
      await client.query('DELETE FROM menu_ingredients WHERE menu_id = $1', [id]);

      for (const ing of ingredients) {
        if (ing.ingredient_id && ing.quantity > 0) {
          await client.query(
            `INSERT INTO menu_ingredients (menu_id, ingredient_id, quantity, unit, notes)
             VALUES ($1, $2, $3, $4, $5)`,
            [
              id,
              ing.ingredient_id,
              Number(ing.quantity),
              ing.unit || 'กรัม',
              ing.notes?.trim() || null
            ]
          );
        }
      }
    }

    await client.query('COMMIT');

    const fullMenu = await getMenuWithIngredients(id);
    res.json(fullMenu);
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Update menu error:', error);
    res.status(500).json({ error: 'Internal server error' });
  } finally {
    client.release();
  }
});

// Delete menu
router.delete('/:id', authenticate, authorize(Permission.MENU_MANAGEMENT), async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const result = await pool.query('DELETE FROM menus WHERE id = $1 RETURNING id', [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Menu not found' });
    }

    res.json({ message: 'Menu deleted successfully' });
  } catch (error) {
    console.error('Delete menu error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
