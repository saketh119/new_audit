/**
 * MANUAL FIX REQUIRED
 * 
 * The dynamic order products insertion is failing because of a database trigger
 * that references a non-existent column "order_reference".
 * 
 * To fix this, please run the following SQL in your Supabase SQL Editor:
 * (Dashboard → SQL Editor → New Query → Paste and Run)
 */

-- Step 1: Drop the problematic trigger
DROP TRIGGER IF EXISTS trg_sync_to_warehouse_due ON public.dynamic_order_products;

-- Step 2: Update the function to do nothing (no-op)
CREATE OR REPLACE FUNCTION sync_dynamic_orders_to_warehouse_due()
RETURNS TRIGGER AS $$
BEGIN
  -- DISABLED: This function was trying to sync to warehouse_due table
  -- using the order_reference column which no longer exists in the new schema.
  -- The warehouse_due table was redesigned in script 026_warehouse_due_comprehensive.sql
  -- 
  -- If you need this sync functionality, it must be reimplemented to use:
  -- - due_type (instead of status)
  -- - warehouse_id/warehouse_name (instead of supplier) 
  -- - dispatch_date (instead of expected_date)
  -- - etc.
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- That's it! The trigger is now disabled and won't cause errors.
