-- Add billing_method column to track paid vs deducted choice
ALTER TABLE staff_usage
ADD COLUMN IF NOT EXISTS billing_method VARCHAR(20) CHECK (billing_method IN ('paid', 'deducted'));

CREATE INDEX IF NOT EXISTS idx_staff_usage_billing_method 
ON staff_usage(billing_method);
