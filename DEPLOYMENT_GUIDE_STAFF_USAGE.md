# Deployment Guide - Staff Usage Return & Payment Module

## Pre-Deployment Checklist

- [x] All components created and tested
- [x] API endpoints implemented
- [x] Database migration script ready
- [x] Type definitions updated
- [x] Error handling implemented
- [x] Authentication/Authorization in place

## Step 1: Database Migration

### Execute in Supabase SQL Editor

```sql
-- Execute the migration script
\i scripts/029_staff_usage_returns_payments.sql

-- Refresh PostgREST schema cache
SELECT pg_notify('pgrst', 'reload schema');
```

### Verify Migration

```sql
-- Check return columns exist
SELECT column_name, data_type 
FROM information_schema.columns 
WHERE table_name = 'staff_usage' 
AND column_name IN ('return_status', 'payment_status', 'final_bill_amount', 'remaining_due');

-- Check new tables created
SELECT tablename FROM pg_tables 
WHERE tablename IN ('staff_usage_payments', 'staff_usage_returns');

-- Check indexes created
SELECT indexname FROM pg_indexes 
WHERE tablename = 'staff_usage' 
AND indexname LIKE 'idx_staff_usage_%';
```

## Step 2: Deploy Code Changes

### Files Modified/Created:

**Modified Components:**
- `components/staff-usage-table.tsx` - Added return, payment, details buttons and modals

**New Components:**
- `components/staff-usage-return-modal.tsx` - Return processing modal
- `components/staff-usage-payment-modal.tsx` - Payment recording modal
- `components/staff-usage-details-modal.tsx` - Details view modal

**New API Routes:**
- `app/api/staff-usage/[id]/return/route.ts` - Return endpoint
- `app/api/staff-usage/[id]/payment/route.ts` - Payment endpoint

### Deploy Steps:

1. **Backup current database**
   ```bash
   # Create backup in Supabase
   # Menu → Settings → Backups → Create a backup
   ```

2. **Push code changes**
   ```bash
   git add .
   git commit -m "feat: Add staff usage return and payment tracking"
   git push origin main
   ```

3. **Execute migration**
   - Use Supabase SQL Editor
   - Run commands from Step 1

4. **Verify in Staging**
   - Test return workflow
   - Test payment workflow
   - Test details view
   - Check console for errors

## Step 3: Post-Deployment Validation

### Test Returns Feature:

1. Go to Staff Usage page
2. Find a record with status "approved"
3. Click "Return" button
4. Verify:
   - Modal opens with correct staff name and date
   - Products list shows available items
   - Can select single/multiple items
   - Quantity input validates (≤ quantity taken)
   - Bill calculation shows correctly
   - Can add return reason
   - Submit creates record
   - Modal closes and page refreshes
   - return_status updated in database

### Test Payments Feature:

1. Go to Staff Usage page
2. Find a record with remaining_due > 0
3. Click "Pay" button
4. Verify:
   - Modal opens with correct staff name
   - Shows final bill, already paid, remaining due
   - Amount input validates (≤ remaining due)
   - Can select payment date
   - Can select payment mode
   - Can add reference and notes
   - Preview shows updated totals
   - Submit creates record
   - Modal closes and page refreshes
   - payment_status updated in database

### Test Details View:

1. Go to Staff Usage page
2. Click eye icon on any record
3. Verify:
   - Staff info displays correctly
   - Products section shows items taken
   - Financial summary is accurate
   - Payment section shows all payments (if any)
   - Returns section shows all returns (if any)
   - Status badges display correctly
   - Can close modal

### API Endpoint Tests:

```bash
# Test Return Endpoint
curl -X POST http://localhost:3000/api/staff-usage/{id}/return \
  -H "Content-Type: application/json" \
  -d '{
    "returned_items": [{"product_id": "123", "quantity_returned": 2, "return_value": 500}],
    "total_return_value": 500,
    "return_status": "partial_return",
    "return_notes": "Damaged items",
    "return_date": "2024-01-16T00:00:00Z"
  }'

# Expected Response: 200 with data
# {
#   "data": [...],
#   "message": "Return processed successfully"
# }

# Test Payment Endpoint
curl -X POST http://localhost:3000/api/staff-usage/{id}/payment \
  -H "Content-Type: application/json" \
  -d '{
    "amount_paid": 1000,
    "payment_date": "2024-01-16",
    "payment_mode": "cash",
    "reference_number": "CRN-001",
    "notes": "Paid in person"
  }'

# Expected Response: 200 with data
# {
#   "data": [...],
#   "message": "Payment recorded successfully"
# }
```

## Step 4: Monitor & Troubleshoot

### Check for Errors:

1. **Browser Console**: 
   - Open DevTools (F12)
   - Go to Console tab
   - Look for red errors

2. **Server Logs**:
   ```bash
   # Check Next.js server logs
   npm run dev  # or your production log viewer
   ```

3. **Database Queries**:
   ```sql
   -- Check if records were created
   SELECT * FROM staff_usage_payments ORDER BY created_at DESC LIMIT 5;
   SELECT * FROM staff_usage_returns ORDER BY created_at DESC LIMIT 5;
   
   -- Check if staff_usage updated correctly
   SELECT id, return_status, payment_status, final_bill_amount, remaining_due 
   FROM staff_usage 
   WHERE return_status IS NOT NULL OR payment_status != 'pending';
   ```

### Common Issues & Solutions:

**Issue**: "Unauthorized" error when submitting
- **Solution**: Check session is active, verify NextAuth config

**Issue**: Modal doesn't open
- **Solution**: Check browser console for errors, verify onClick handlers

**Issue**: API returns 400 error
- **Solution**: Check request payload format, verify staffUsageId is valid

**Issue**: Calculations are wrong
- **Solution**: Check database computed column values, verify migration ran completely

**Issue**: Data not persisting
- **Solution**: Check RLS policies on staff_usage table, verify user can update rows

### RLS Policy Check:

```sql
-- Verify RLS policies exist
SELECT * FROM pg_policies 
WHERE tablename = 'staff_usage';

-- If no policies, may need to add:
-- (Assuming staff can update their own usage records)
ALTER TABLE staff_usage ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can update staff usage for themselves"
  ON staff_usage FOR UPDATE
  USING (auth.uid() = user_id OR EXISTS(
    SELECT 1 FROM staff s WHERE s.id = staff_id 
    AND s.user_id = auth.uid()
  ));
```

## Step 5: Rollback Plan

If issues occur:

```bash
# Revert code changes
git revert HEAD~1
git push origin main

# Revert migration (if needed)
# Drop tables and columns added:
DROP TABLE IF EXISTS public.staff_usage_payments CASCADE;
DROP TABLE IF EXISTS public.staff_usage_returns CASCADE;
ALTER TABLE public.staff_usage 
  DROP COLUMN IF EXISTS return_status,
  DROP COLUMN IF EXISTS returned_items,
  DROP COLUMN IF EXISTS total_return_value,
  DROP COLUMN IF EXISTS return_date,
  DROP COLUMN IF EXISTS return_notes,
  DROP COLUMN IF EXISTS payment_status,
  DROP COLUMN IF EXISTS payment_history,
  DROP COLUMN IF EXISTS total_paid_amount,
  DROP COLUMN IF EXISTS last_payment_date,
  DROP COLUMN IF EXISTS remaining_due,
  DROP COLUMN IF EXISTS final_bill_amount;

-- Refresh schema
SELECT pg_notify('pgrst', 'reload schema');
```

## Success Indicators

✅ All modals open and close smoothly
✅ Return records created and visible in database
✅ Payment records created and visible in database
✅ Bill amounts recalculate correctly
✅ Status badges display appropriate values
✅ No console errors
✅ API endpoints return correct responses
✅ Database computed columns calculate accurately

## Performance Notes

- Indexes are created on high-query columns (return_status, payment_status, remaining_due)
- JSONB queries are optimized with indexed columns
- Consider adding pagination if staff_usage_payments/returns tables grow large

## Support & Documentation

- See `STAFF_USAGE_ENHANCEMENT_COMPLETE.md` for feature overview
- See component files for implementation details
- Check migration script for database schema details
