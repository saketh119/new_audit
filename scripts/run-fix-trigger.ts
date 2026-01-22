import { createClient } from '@supabase/supabase-js'
import * as fs from 'fs'
import * as path from 'path'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

const supabase = createClient(supabaseUrl, supabaseServiceKey)

async function runFixScript() {
  try {
    console.log('Reading fix script...')
    const sqlPath = path.join(process.cwd(), 'scripts', 'fix-warehouse-due-trigger.sql')
    const sql = fs.readFileSync(sqlPath, 'utf8')
    
    console.log('Executing SQL...')
    const { data, error } = await supabase.rpc('exec_sql', { sql_query: sql })
    
    if (error) {
      console.error('Error executing SQL:', error)
      
      // Try executing it directly
      console.log('Trying direct SQL execution...')
      const statements = sql.split(';').filter(s => s.trim())
      
      for (const statement of statements) {
        if (statement.trim()) {
          console.log('Executing:', statement.substring(0, 100) + '...')
          const { error: execError } = await supabase.rpc('exec_sql', { sql_query: statement })
          if (execError) {
            console.error('Statement error:', execError)
          } else {
            console.log('✓ Statement executed successfully')
          }
        }
      }
    } else {
      console.log('✓ SQL executed successfully')
    }
    
    console.log('\nAttempting to drop trigger and recreate function...')
    
    // Drop trigger
    const { error: dropError } = await supabase.rpc('exec_sql', {
      sql_query: 'DROP TRIGGER IF EXISTS trg_sync_to_warehouse_due ON public.dynamic_order_products;'
    })
    
    if (dropError) {
      console.error('Drop trigger error:', dropError)
    } else {
      console.log('✓ Trigger dropped')
    }
    
    // Recreate function as no-op
    const functionSQL = `
CREATE OR REPLACE FUNCTION sync_dynamic_orders_to_warehouse_due()
RETURNS TRIGGER AS $$
BEGIN
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
    `
    
    const { error: funcError } = await supabase.rpc('exec_sql', {
      sql_query: functionSQL
    })
    
    if (funcError) {
      console.error('Function creation error:', funcError)
    } else {
      console.log('✓ Function updated')
    }
    
    console.log('\n✓ Fix completed!')
    
  } catch (err) {
    console.error('Error:', err)
  }
}

runFixScript()
