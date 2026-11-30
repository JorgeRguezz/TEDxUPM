// Aplica db/schema.sql en la base de DATABASE_URL (ver docs/superpowers/plans/2026-11-30-auth-cuenta-estado.md).
import { readFile } from 'node:fs/promises';
import { Pool } from '@neondatabase/serverless';

if (!process.env.DATABASE_URL) throw new Error('Falta DATABASE_URL');
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
await pool.query(await readFile('db/schema.sql', 'utf8'));
await pool.end();
console.log('Esquema aplicado.');
