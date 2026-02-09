import { db } from './db/index.js';
import { sql } from 'drizzle-orm';

async function check() {
  try {
    // Check if __drizzle_migrations table exists
    const result = await db.execute(sql`SELECT * FROM information_schema.tables WHERE table_name = '__drizzle_migrations'`);
    console.log('Migrations table exists?', result.rows.length > 0);
    if (result.rows.length > 0) {
      const migrations = await db.execute(sql`SELECT * FROM "__drizzle_migrations"`);
      console.log('Applied migrations:', migrations.rows);
    }
    // Count tables
    const tables = await db.execute(sql`SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = 'public'`);
    console.log('Total tables in public schema:', tables.rows[0].count);
  } catch (error) {
    console.error('Error:', error.message);
  }
}

check();