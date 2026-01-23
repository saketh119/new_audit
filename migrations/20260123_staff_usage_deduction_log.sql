-- Staff Usage Deduction Log (captures salary deduction intent at creation and billing)

CREATE TABLE IF NOT EXISTS staff_usage_deduction_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  staff_usage_id UUID NOT NULL,
  staff_id UUID NOT NULL,
  reference_code TEXT,
  product_names TEXT[],
  deduction_amount DECIMAL(12,2) NOT NULL,
  source TEXT NOT NULL CHECK (source IN ('recovery_method', 'billing_deduction', 'backfill')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by UUID,
  UNIQUE(staff_usage_id, source)
);

CREATE INDEX IF NOT EXISTS idx_staff_usage_deduction_log_staff ON staff_usage_deduction_log(staff_id);
CREATE INDEX IF NOT EXISTS idx_staff_usage_deduction_log_usage ON staff_usage_deduction_log(staff_usage_id);

-- Optional: backfill existing pending deductions into the log for visibility
INSERT INTO staff_usage_deduction_log (staff_usage_id, staff_id, reference_code, product_names, deduction_amount, source, created_at, created_by)
SELECT
  sud.staff_usage_id,
  sud.staff_id,
  su.reference_code,
  ARRAY[COALESCE(p.name, 'Unknown')] AS product_names,
  sud.deduction_amount,
  'backfill' AS source,
  COALESCE(sud.created_at, now()),
  sud.created_by
FROM staff_usage_deductions sud
LEFT JOIN staff_usage su ON su.id = sud.staff_usage_id
LEFT JOIN products p ON p.id = su.product_id
ON CONFLICT (staff_usage_id, source) DO NOTHING;
