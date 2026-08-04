const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

async function run() {
  const adminUsername = process.env.ADMIN_USERNAME;
  if (!adminUsername) return console.error('No ADMIN_USERNAME in .env');
  
  const res = await pool.query('SELECT id, permissions FROM users WHERE username = $1', [adminUsername]);
  if (res.rows.length > 0) {
    let perms = res.rows[0].permissions;
    if (typeof perms === 'string') perms = JSON.parse(perms);
    
    if (!perms.includes('INVENTORY')) perms.push('INVENTORY');
    if (!perms.includes('INVENTORY_REQUEST')) perms.push('INVENTORY_REQUEST');
    if (!perms.includes('INVENTORY_ISSUANCE')) perms.push('INVENTORY_ISSUANCE');
    
    await pool.query('UPDATE users SET permissions = $1 WHERE id = $2', [JSON.stringify(perms), res.rows[0].id]);
    console.log('Updated admin permissions successfully. New perms:', perms);
  } else {
    console.log('Admin user not found');
  }
  pool.end();
}
run();
