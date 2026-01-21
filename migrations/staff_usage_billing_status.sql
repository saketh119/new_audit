-- Staff Usage Billing Status Enhancement - Database Migration
-- Run this migration to add billing status tracking to staff_usage table

-- ============================================================================
-- 1. ADD NEW COLUMNS
-- ============================================================================

-- Add billing status field (default: PENDING)
ALTER TABLE staff_usage
ADD COLUMN IF NOT EXISTS billing_status VARCHAR(20) DEFAULT 'PENDING';

-- Add stock taken date (when products were actually taken)
ALTER TABLE staff_usage
ADD COLUMN IF NOT EXISTS stock_taken_date DATE DEFAULT CURRENT_DATE;

-- Add billed date (when billing was confirmed)
ALTER TABLE staff_usage
ADD COLUMN IF NOT EXISTS billed_date TIMESTAMP;

-- Add product-level billing details (JSONB for flexible structure)
ALTER TABLE staff_usage
ADD COLUMN IF NOT EXISTS product_billing_details JSONB;

-- Add total billed amount
ALTER TABLE staff_usage
ADD COLUMN IF NOT EXISTS total_billed_amount DECIMAL(10,2) DEFAULT 0;

-- Add total returned value
ALTER TABLE staff_usage
ADD COLUMN IF NOT EXISTS total_returned_value DECIMAL(10,2) DEFAULT 0;

-- Add total advance received (for aggregated tracking)
ALTER TABLE staff_usage
ADD COLUMN IF NOT EXISTS total_advance_received DECIMAL(10,2) DEFAULT 0;

-- ============================================================================
-- 2. ADD CONSTRAINTS
-- ============================================================================

-- Add check constraint for billing_status enum
ALTER TABLE staff_usage
DROP CONSTRAINT IF EXISTS check_billing_status;

ALTER TABLE staff_usage
ADD CONSTRAINT check_billing_status 
CHECK (billing_status IN ('BILLED', 'PENDING', 'PARTIAL_BILLED', 'RETURN'));

-- ============================================================================
-- 3. CREATE INDEXES FOR PERFORMANCE
-- ============================================================================

-- Index on billing_status for filtering
CREATE INDEX IF NOT EXISTS idx_staff_usage_billing_status 
ON staff_usage(billing_status);

-- Index on stock_taken_date for date range queries
CREATE INDEX IF NOT EXISTS idx_staff_usage_stock_taken_date 
ON staff_usage(stock_taken_date);

-- Index on staff_name for history search
CREATE INDEX IF NOT EXISTS idx_staff_usage_staff_name 
ON staff_usage(staff_name);

-- Composite index for staff + billing status queries
CREATE INDEX IF NOT EXISTS idx_staff_usage_staff_billing 
ON staff_usage(staff_name, billing_status);

-- ============================================================================
-- 4. UPDATE EXISTING DATA (OPTIONAL - BACKFILL)
-- ============================================================================

-- Set stock_taken_date to usage_date for existing records
UPDATE staff_usage
SET stock_taken_date = usage_date
WHERE stock_taken_date IS NULL;

-- Set billing_status based on existing salary_deduction_status
UPDATE staff_usage
SET billing_status = CASE
  WHEN salary_deduction_status = 'billed' OR salary_deduction_status = 'deducted' THEN 'BILLED'
  WHEN salary_deduction_status = 'pending' THEN 'PENDING'
  ELSE 'PENDING'
END
WHERE billing_status IS NULL OR billing_status = '';

-- Set billed_date from billed_at for already billed items
UPDATE staff_usage
SET billed_date = billed_at
WHERE billing_status = 'BILLED' AND billed_at IS NOT NULL AND billed_date IS NULL;

-- Initialize total_billed_amount for BILLED items
UPDATE staff_usage
SET total_billed_amount = total_value
WHERE billing_status = 'BILLED' AND total_billed_amount = 0;

-- Copy advance_amount to total_advance_received if available
UPDATE staff_usage
SET total_advance_received = advance_amount
WHERE advance_amount IS NOT NULL AND advance_amount > 0 AND total_advance_received = 0;

-- ============================================================================
-- 5. VERIFICATION QUERIES
-- ============================================================================

-- Check billing_status distribution
SELECT 
  billing_status,
  COUNT(*) as count,
  SUM(total_value) as total_value,
  SUM(total_billed_amount) as total_billed,
  SUM(total_advance_received) as total_advance
FROM staff_usage
GROUP BY billing_status
ORDER BY billing_status;

-- Verify data integrity
SELECT 
  COUNT(*) as total_records,
  COUNT(CASE WHEN billing_status IS NULL THEN 1 END) as null_billing_status,
  COUNT(CASE WHEN stock_taken_date IS NULL THEN 1 END) as null_stock_date,
  COUNT(CASE WHEN billing_status = 'BILLED' AND invoice_number IS NULL THEN 1 END) as billed_without_invoice
FROM staff_usage;

-- Show sample of updated records
SELECT 
  id,
  staff_name,
  usage_date,
  stock_taken_date,
  billing_status,
  total_value,
  total_billed_amount,
  total_advance_received,
  invoice_number
FROM staff_usage
ORDER BY created_at DESC
LIMIT 10;

-- ============================================================================
-- 6. ROLLBACK SCRIPT (USE ONLY IF NEEDED)
-- ============================================================================

/*
-- WARNING: This will remove all new columns and data
-- Use only if you need to completely rollback this migration

DROP INDEX IF EXISTS idx_staff_usage_billing_status;
DROP INDEX IF EXISTS idx_staff_usage_stock_taken_date;
DROP INDEX IF EXISTS idx_staff_usage_staff_name;
DROP INDEX IF EXISTS idx_staff_usage_staff_billing;

ALTER TABLE staff_usage DROP COLUMN IF EXISTS billing_status;
ALTER TABLE staff_usage DROP COLUMN IF EXISTS stock_taken_date;
ALTER TABLE staff_usage DROP COLUMN IF EXISTS billed_date;
ALTER TABLE staff_usage DROP COLUMN IF EXISTS product_billing_details;
ALTER TABLE staff_usage DROP COLUMN IF EXISTS total_billed_amount;
ALTER TABLE staff_usage DROP COLUMN IF EXISTS total_returned_value;
ALTER TABLE staff_usage DROP COLUMN IF EXISTS total_advance_received;
*/

-- ============================================================================
-- 7. POST-MIGRATION TASKS
-- ============================================================================

-- 1. Run ANALYZE to update statistics
ANALYZE staff_usage;

-- 2. Verify application connectivity and test queries
-- 3. Monitor query performance with new indexes
-- 4. Test new API endpoints with sample data

-- ============================================================================
-- MIGRATION NOTES
-- ============================================================================

/*
IMPORTANT CONSIDERATIONS:

1. BACKUP FIRST
   - Always create a full database backup before running migrations
   - Test migration on staging environment first

2. DOWNTIME
   - This migration can be run without downtime
   - New columns have default values and constraints are backward compatible
   - Existing queries will continue to work

3. DATA VALIDATION
   - Run verification queries after migration
   - Check for any null values in critical fields
   - Verify billing_status constraint is enforced

4. APPLICATION DEPLOYMENT
   - Deploy updated application code after migration
   - Ensure new API endpoints are available
   - Test billing status transitions end-to-end

5. PERFORMANCE
   - Monitor index usage and query performance
   - Consider additional indexes based on query patterns
   - Run VACUUM ANALYZE periodically

6. AUDIT LOGIC UPDATE
   - Update audit calculation queries to exclude BILLED items
   - Test partial billing scenarios in audit
   - Verify returned items appear correctly

7. TESTING CHECKLIST
   - [ ] Create new entry with PENDING status
   - [ ] Mark entry as BILLED with invoice
   - [ ] Test PARTIAL_BILLED status
   - [ ] Test RETURN status
   - [ ] Verify history API with various staff names
   - [ ] Check advance calculations
   - [ ] Validate audit inclusion/exclusion

8. MONITORING
   - Set up alerts for invalid billing_status values
   - Monitor API error rates for billing endpoints
   - Track usage of new features

VERSION: 1.0
DATE: January 21, 2026
AUTHOR: System Enhancement
*/
