import { neon } from '@neondatabase/serverless';
import { readFile } from 'node:fs/promises';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error('DATABASE_URL is required. Set it in your private environment before migrating.');
}

const parsed = new URL(connectionString);
if (parsed.protocol !== 'postgres:' && parsed.protocol !== 'postgresql:') {
  throw new Error('DATABASE_URL must use the PostgreSQL protocol.');
}
if (parsed.searchParams.get('sslmode') !== 'require') {
  console.warn('Warning: Neon connections should use sslmode=require.');
}

const sql = neon(connectionString);
const migration = await readFile(
  new URL('../db/migrations/001_initial_hoziana_schema.sql', import.meta.url),
  'utf8'
);

// Execute statements separately because Neon HTTP queries do not use a multi-command transaction.
const statements = migration
  .replace(/^\s*--.*$/gm, '')
  .split(';')
  .map((statement) => statement.trim())
  .filter(Boolean);

for (const statement of statements) {
  await sql.query(statement);
}

const tables = await sql`
  SELECT table_name
  FROM information_schema.tables
  WHERE table_schema = 'public'
    AND table_name IN (
      'admin_credentials',
      'subscribers',
      'access_requests',
      'generated_sites',
      'schema_migrations',
  'marketplace_categories',
  'marketplace_profiles',
  'marketplace_credentials',
  'marketplace_listings',
  'marketplace_listing_images',
  'marketplace_reviews',
  'marketplace_reports',
  'marketplace_audit_log',
      'marketplace_categories',
      'marketplace_profiles',
      'marketplace_credentials',
      'marketplace_listings',
      'marketplace_listing_images',
      'marketplace_reviews',
      'marketplace_reports',
      'marketplace_audit_log'
    )
  ORDER BY table_name
`;

const names = new Set(tables.map((row) => row.table_name));
const required = [
  'admin_credentials',
  'subscribers',
  'access_requests',
  'generated_sites',
  'schema_migrations',
];
const missing = required.filter((name) => !names.has(name));

if (missing.length) {
  throw new Error(`Migration incomplete. Missing tables: ${missing.join(', ')}`);
}

console.log('Hoziana Neon schema migration completed.');
console.log(`Verified tables: ${required.join(', ')}`);
