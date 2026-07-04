require('dotenv').config();
const bcrypt = require('bcryptjs');
const { Pool } = require('pg');

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function seed() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Create demo organization
    const orgRes = await client.query(
      `INSERT INTO organizations (name, slug, city, state, email)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name
       RETURNING id`,
      ['Demo NGO', 'demo-ngo', 'Bhopal', 'Madhya Pradesh', 'contact@demongo.org']
    );
    const orgId = orgRes.rows[0].id;
    console.log(`✅ Organization seeded: ${orgId}`);

    // Create admin user
    const hash = await bcrypt.hash('Admin@1234', 12);
    const adminRes = await client.query(
      `INSERT INTO users (organization_id, name, email, password_hash, role)
       VALUES ($1, $2, $3, $4, 'admin')
       ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name
       RETURNING id`,
      [orgId, 'Admin User', 'admin@demongo.org', hash]
    );
    console.log(`✅ Admin user seeded: admin@demongo.org / Admin@1234`);

    // Create dispatcher
    const dispHash = await bcrypt.hash('Disp@1234', 12);
    await client.query(
      `INSERT INTO users (organization_id, name, email, password_hash, role)
       VALUES ($1, $2, $3, $4, 'dispatcher')
       ON CONFLICT (email) DO NOTHING`,
      [orgId, 'Dispatcher One', 'dispatcher@demongo.org', dispHash]
    );
    console.log(`✅ Dispatcher seeded: dispatcher@demongo.org / Disp@1234`);

    // Create volunteer user
    const volHash = await bcrypt.hash('Vol@1234', 12);
    const volUserRes = await client.query(
      `INSERT INTO users (organization_id, name, email, password_hash, role)
       VALUES ($1, $2, $3, $4, 'volunteer')
       ON CONFLICT (email) DO NOTHING
       RETURNING id`,
      [orgId, 'Volunteer One', 'volunteer@demongo.org', volHash]
    );
    if (volUserRes.rows.length) {
      await client.query(
        `INSERT INTO volunteers (user_id, organization_id, name, phone, skills,
           location, is_available)
         VALUES ($1, $2, $3, $4, $5,
           ST_SetSRID(ST_MakePoint(77.4126, 23.2599), 4326), TRUE)
         ON CONFLICT (user_id) DO NOTHING`,
        [volUserRes.rows[0].id, orgId, 'Volunteer One', '9876543210', ['medical', 'transport']]
      );
    }
    console.log(`✅ Volunteer seeded: volunteer@demongo.org / Vol@1234`);

    await client.query('COMMIT');
    console.log('\n🎉 Seed complete! Login with admin@demongo.org / Admin@1234');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Seed failed:', err.message);
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

seed().catch(() => process.exit(1));
