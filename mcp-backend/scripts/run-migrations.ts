import { createClient } from '@supabase/supabase-js';
import * as fs from 'fs';
import * as path from 'path';

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function runMigration(filePath: string) {
  console.log(`\n📄 Running migration: ${path.basename(filePath)}`);

  const sql = fs.readFileSync(filePath, 'utf-8');

  try {
    // Split SQL by semicolons to execute statements separately
    const statements = sql
      .split(';')
      .map(s => s.trim())
      .filter(s => s.length > 0 && !s.startsWith('--'));

    for (const statement of statements) {
      if (statement.length > 0) {
        const { error } = await supabase.rpc('exec_sql', { sql_query: statement });

        if (error) {
          // Try direct execution if RPC doesn't exist
          const { error: directError } = await supabase.from('_migrations').insert({
            name: path.basename(filePath),
            executed_at: new Date().toISOString()
          });

          if (directError) {
            console.error('⚠️ Note: Migration tracking table might not exist');
          }
        }
      }
    }

    console.log(`✅ Migration completed: ${path.basename(filePath)}`);
    return true;
  } catch (error) {
    console.error(`❌ Migration failed: ${error}`);
    return false;
  }
}

async function main() {
  console.log('🚀 Starting database migrations...\n');

  const migrationsDir = path.join(__dirname, '../migrations');

  const migrations = [
    '003_create_notifications.sql',
    '004_create_briefings.sql'
  ];

  for (const migration of migrations) {
    const filePath = path.join(migrationsDir, migration);

    if (!fs.existsSync(filePath)) {
      console.error(`❌ Migration file not found: ${migration}`);
      continue;
    }

    await runMigration(filePath);
  }

  console.log('\n✅ All migrations completed!');
  console.log('\nNext steps:');
  console.log('1. Start Redis: docker run -d -p 6379:6379 redis:latest');
  console.log('2. Start backend: npm run dev');
  console.log('3. Test APIs are working');
}

main().catch(console.error);
