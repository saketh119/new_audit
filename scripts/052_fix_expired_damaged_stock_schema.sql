-- Fix expired_damaged_stock schema to match frontend requirements
-- Adding missing columns and updating constraints

-- 1. Add missing confirmed column
ALTER TABLE public.expired_damaged_stock 
ADD COLUMN IF NOT EXISTS confirmed BOOLEAN DEFAULT FALSE;

-- 2. Add other missing columns
ALTER TABLE public.expired_damaged_stock 
ADD COLUMN IF NOT EXISTS damage_type TEXT,
ADD COLUMN IF NOT EXISTS identified_date DATE,
ADD COLUMN IF NOT EXISTS batch_number TEXT,
ADD COLUMN IF NOT EXISTS entered_by_name TEXT,
ADD COLUMN IF NOT EXISTS entered_by_role TEXT,
ADD COLUMN IF NOT EXISTS expiry_date DATE;

-- 3. Update reason check constraint to include new values
-- First try to drop the existing constraint if it exists (standard naming)
ALTER TABLE public.expired_damaged_stock DROP CONSTRAINT IF EXISTS expired_damaged_stock_reason_check;

-- Provide a new check constraint that includes 'near_expiry', 'physical_damage'
ALTER TABLE public.expired_damaged_stock 
ADD CONSTRAINT expired_damaged_stock_reason_check 
CHECK (reason IN ('expired', 'damaged', 'theft', 'missing', 'near_expiry', 'physical_damage'));

-- 4. Reload schema cache (notify PostgREST)
NOTIFY pgrst, 'reload schema';
