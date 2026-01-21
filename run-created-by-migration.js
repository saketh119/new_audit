#!/usr/bin/env node

const { createClient } = require('@supabase/supabase-js')
const fs = require('fs')
const path = require('path')

// Load environment variables from .env.local
const envPath = path.join(__dirname, '.env.local')
const envContent = fs.readFileSync(envPath, 'utf8')

const env = {}
envContent.split('\n').forEach(line => {
  const match = line.match(/^([^=]+)=(.*)$/)
  if (match) {
    const key = match[1].trim()
    const value = match[2].trim()
    env[key] = value
  }
})

const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL
const supabaseKey = env.SUPABASE_SERVICE_ROLE_KEY

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ Missing Supabase credentials in .env.local')
  console.error('Required: NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY')
  process.exit(1)
}

console.log('🔌 Connecting to Supabase...')
console.log('URL:', supabaseUrl)

const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
})

async function runMigration() {
  try {
    console.log('\n📖 Reading migration file...')
    const migrationPath = path.join(__dirname, 'scripts', '026_add_created_by_to_staff_usage.sql')
    const sql = fs.readFileSync(migrationPath, 'utf8')
    
    console.log('📄 Migration content:')
    console.log('---')
    console.log(sql)
    console.log('---\n')

    console.log('🔄 Executing migration via SQL query...')
    
    // Execute the SQL directly
    const { data, error } = await supabase.rpc('exec_sql', { sql_text: sql })
    
    if (error) {
      console.error('❌ Migration failed:', error)
      console.error('\n💡 Alternative: Copy the SQL above and run it manually in Supabase Dashboard → SQL Editor')
      process.exit(1)
    }

    console.log('✅ Migration executed successfully!')
    console.log('\n🔄 Note: You may need to reload the schema cache in Supabase Dashboard')
    console.log('   Go to: Dashboard → Settings → API → Reload Schema')
    
  } catch (error) {
    console.error('❌ Error:', error.message)
    console.error('\n💡 Manual steps:')
    console.log('1. Go to Supabase Dashboard → SQL Editor')
    console.log('2. Copy and paste the SQL from scripts/026_add_created_by_to_staff_usage.sql')
    console.log('3. Click "Run"')
    console.log('4. Go to Settings → API → Reload Schema')
    process.exit(1)
  }
}

runMigration()
