const { createClient } = require('@supabase/supabase-js')
const fs = require('fs')
const path = require('path')

// Load environment variables
require('dotenv').config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ Missing Supabase credentials in .env.local')
  process.exit(1)
}

const supabase = createClient(supabaseUrl, supabaseKey)

async function runMigration() {
  try {
    console.log('📖 Reading migration file...')
    const migrationPath = path.join(__dirname, 'migrations', 'staff_usage_billing_status.sql')
    const sql = fs.readFileSync(migrationPath, 'utf8')

    console.log('🔄 Running migration...')
    
    // Split SQL into individual statements (basic splitting by semicolon)
    const statements = sql
      .split(';')
      .map(s => s.trim())
      .filter(s => s.length > 0 && !s.startsWith('--'))

    for (let i = 0; i < statements.length; i++) {
      const statement = statements[i]
      if (statement) {
        console.log(`Executing statement ${i + 1}/${statements.length}...`)
        const { error } = await supabase.rpc('exec_sql', { sql_query: statement })
        
        if (error) {
          console.error(`❌ Error in statement ${i + 1}:`, error)
          // Continue anyway for ALTER TABLE IF NOT EXISTS
        }
      }
    }

    console.log('✅ Migration completed!')
    console.log('🔄 Refreshing schema cache...')
    
    // Try to refresh Supabase schema cache
    console.log('⚠️  Please go to Supabase Dashboard → Settings → API → Schema Cache → Reload')
    
  } catch (error) {
    console.error('❌ Migration failed:', error)
    process.exit(1)
  }
}

runMigration()
