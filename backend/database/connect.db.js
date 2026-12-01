require('dotenv').config();
const { Pool } = require('pg');

let pool;

// Keep the promise query shape already used by the routes while connecting to Neon.
function getPostgresQuery(sql, values = []) {
  let query = sql.trim().replace(/;$/, '');
  let params = values;

  // Expand the schedule admin's batch rows into PostgreSQL value lists.
  if (/VALUES\s*\?/i.test(query)) {
    const rows = values[0] || [];
    const placeholders = [];
    let parameterNumber = 1;

    for (const row of rows) {
      const rowPlaceholders = row.map(() => `$${parameterNumber++}`);
      placeholders.push(`(${rowPlaceholders.join(', ')})`);
    }

    params = rows.flat();
    query = query.replace(/VALUES\s*\?/i, `VALUES ${placeholders.join(', ')}`);
  }

  // Use PostgreSQL conflict handling when a weekly schedule already exists.
  query = query.replace(
    /ON DUPLICATE KEY UPDATE\s+is_open\s*=\s*VALUES\(is_open\),\s*start_time\s*=\s*VALUES\(start_time\),\s*end_time\s*=\s*VALUES\(end_time\),\s*slot_duration_minutes\s*=\s*VALUES\(slot_duration_minutes\)/i,
    'ON CONFLICT (type, day) DO UPDATE SET is_open = EXCLUDED.is_open, start_time = EXCLUDED.start_time, end_time = EXCLUDED.end_time, slot_duration_minutes = EXCLUDED.slot_duration_minutes'
  );

  // Ignore duplicate schedule blocks using PostgreSQL conflict handling.
  const ignoreDuplicates = /^INSERT\s+IGNORE\s+INTO/i.test(query);
  query = query.replace(/^INSERT\s+IGNORE\s+INTO/i, 'INSERT INTO');
  if (ignoreDuplicates) query += ' ON CONFLICT DO NOTHING';

  // Translate a few existing route query expressions to PostgreSQL.
  query = query.replace(/\bRAND\(\)/gi, 'RANDOM()');
  query = query.replace(/\bRefreshToken\b/g, 'refresh_token');

  let parameterIndex = 0;
  query = query.replace(/\?/g, () => `$${++parameterIndex}`);

  // Convert the block-slot array filter to PostgreSQL's array comparison.
  query = query.replace(/IN\s*\((\$\d+)\)/gi, '= ANY($1)');

  return { query, params };
}

async function runQuery(sql, values = []) {
  const { query, params } = getPostgresQuery(sql, values);
  const result = await pool.query(query, params);

  if (/^\s*(SELECT|WITH)\b/i.test(query)) {
    return [result.rows];
  }

  // Existing controllers check affectedRows for UPDATE/DELETE results.
  return [{ affectedRows: result.rowCount, rows: result.rows }];
}

async function ConnectDb() {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL is missing from .env');
  }

  pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 10,
  });

  await pool.query('SELECT 1');
  console.log('Neon PostgreSQL connected successfully');
  return pool;
}

function GetDb() {
  return {
    promise: () => ({ query: runQuery }),
  };
}

module.exports = { ConnectDb, GetDb };
