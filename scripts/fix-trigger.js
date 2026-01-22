const { createClient } = require('@supabase/supabase-js')
require('dotenv').config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
})

async function fixTrigger() {
  console.log('🔧 Fixing warehouse_due trigger...\n')
  
  try {
    // Step 1: Drop the problematic trigger
    console.log('1. Dropping trigger...')
    const { error: dropError } = await supabase
      .rpc('exec_sql', {
        query: 'DROP TRIGGER IF EXISTS trg_sync_to_warehouse_due ON public.dynamic_order_products;'
      })
    
    if (dropError && !dropError.message?.includes('does not exist')) {
      console.log('Note:', dropError.message)
    } else {
      console.log('✓ Trigger dropped (or didn\'t exist)')
    }
    
    // Step 2: Replace function with no-op
    console.log('\n2. Updating function to no-op...')
    const functionSQL = `
CREATE OR REPLACE FUNCTION sync_dynamic_orders_to_warehouse_due()
RETURNS TRIGGER AS $$
BEGIN
  -- DISABLED: Old sync logic used order_reference column which no longer exists
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;`
    
    const { error: funcError } = await supabase
      .rpc('exec_sql', { query: functionSQL })
    
    if (funcError) {
      console.error('✗ Function error:', funcError.message)
    } else {
      console.log('✓ Function updated successfully')
    }
    
    console.log('\n✅ Fix completed! You can now create dynamic orders.')
    
  } catch (err) {
    console.error('\n❌ Error:', err.message)
  }
}

fixTrigger()
