const { createClient } = require('@supabase/supabase-js')

// Hardcoded from .env.local - temporary for this fix
const supabaseUrl = 'https://mbhapyuppcgsvhfmdhjw.supabase.co'
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1iaGFweXVwcGNnc3ZoZm1kaGp3Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2NzMyNjgzNSwiZXhwIjoyMDgyOTAyODM1fQ.1c7KdDSKCoRMZd_Wj_eXhlDpFT3obCwIU_txTQxeH1g'

console.log('Supabase URL:', supabaseUrl)

const supabase = createClient(supabaseUrl, supabaseKey)

async function fixTrigger() {
  console.log('\n🔧 Fixing warehouse_due trigger issue...\n')
  
  try {
    // Execute the DROP TRIGGER command
    console.log('Step 1: Dropping problematic trigger...')
    const { error: error1 } = await supabase.rpc('exec_sql', {
      sql: 'DROP TRIGGER IF EXISTS trg_sync_to_warehouse_due ON public.dynamic_order_products;'
    })
    
    if (error1) {
      console.log('⚠️  Drop trigger note:', error1.message)
    } else {
      console.log('✅ Trigger dropped')
    }
    
    // Update the function to be a no-op
    console.log('\nStep 2: Updating function...')
    const { error: error2 } = await supabase.rpc('exec_sql', {
      sql: `CREATE OR REPLACE FUNCTION sync_dynamic_orders_to_warehouse_due() RETURNS TRIGGER AS $$ BEGIN RETURN NEW; END; $$ LANGUAGE plpgsql;`
    })
    
    if (error2) {
      console.error('❌ Function update error:', error2.message)
      console.log('\n📝 Please run this SQL manually in Supabase SQL Editor:')
      console.log('---')
      console.log(`DROP TRIGGER IF EXISTS trg_sync_to_warehouse_due ON public.dynamic_order_products;

CREATE OR REPLACE FUNCTION sync_dynamic_orders_to_warehouse_due()
RETURNS TRIGGER AS $$
BEGIN
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;`)
      console.log('---')
    } else {
      console.log('✅ Function updated')
      console.log('\n✨ Fix completed successfully!')
    }
    
  } catch (err) {
    console.error('\n❌ Error:', err)
    console.log('\n📝 Please run fix-warehouse-due-trigger.sql manually in Supabase SQL Editor')
  }
}

fixTrigger().then(() => process.exit(0)).catch(err => {
  console.error(err)
  process.exit(1)
})
