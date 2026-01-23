-- Ensure staff_usage status allows rejection
-- Run this after deploying to align DB with UI status options

-- Drop the existing status check constraint (name from CREATE TABLE)
ALTER TABLE staff_usage DROP CONSTRAINT IF EXISTS staff_usage_status_check;

-- Recreate status check with rejected + legacy statuses
ALTER TABLE staff_usage
ADD CONSTRAINT staff_usage_status_check
CHECK (status IN ('pending', 'approved', 'recovered', 'cancelled', 'rejected'));
