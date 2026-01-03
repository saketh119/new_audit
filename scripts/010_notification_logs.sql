-- Create notification_logs table for tracking customer notifications
CREATE TABLE IF NOT EXISTS notification_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  due_stock_id UUID NOT NULL REFERENCES customer_due_stock(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  notification_type VARCHAR(50) NOT NULL,  -- sms, email, whatsapp
  message TEXT NOT NULL,
  status VARCHAR(50) NOT NULL DEFAULT 'pending',  -- pending, sent, failed, bounced
  error_message TEXT,
  
  sent_at TIMESTAMP WITH TIME ZONE,
  created_by UUID NOT NULL REFERENCES auth.users(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  
  CONSTRAINT valid_notification_type CHECK (notification_type IN ('sms', 'email', 'whatsapp')),
  CONSTRAINT valid_status CHECK (status IN ('pending', 'sent', 'failed', 'bounced'))
);

-- Create indexes
CREATE INDEX idx_notification_logs_due_stock_id ON notification_logs(due_stock_id);
CREATE INDEX idx_notification_logs_customer_id ON notification_logs(customer_id);
CREATE INDEX idx_notification_logs_status ON notification_logs(status);
CREATE INDEX idx_notification_logs_created_at ON notification_logs(created_at);

-- Enable RLS
ALTER TABLE notification_logs ENABLE ROW LEVEL SECURITY;

-- Create RLS policies
CREATE POLICY "Users can view notification logs"
  ON notification_logs FOR SELECT
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Users can create notification logs"
  ON notification_logs FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL AND created_by = auth.uid());

-- Trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_notification_logs_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = CURRENT_TIMESTAMP;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_update_notification_logs_updated_at ON notification_logs;
CREATE TRIGGER trigger_update_notification_logs_updated_at
  BEFORE UPDATE ON notification_logs
  FOR EACH ROW
  EXECUTE FUNCTION update_notification_logs_updated_at();

-- Create view for notification summary
CREATE OR REPLACE VIEW notification_summary AS
SELECT 
  nl.due_stock_id,
  c.name as customer_name,
  COUNT(*) as total_notifications,
  COUNT(CASE WHEN nl.status = 'sent' THEN 1 END) as sent_count,
  COUNT(CASE WHEN nl.status = 'failed' THEN 1 END) as failed_count,
  MAX(nl.created_at) as last_notification_at
FROM notification_logs nl
JOIN customers c ON nl.customer_id = c.id
GROUP BY nl.due_stock_id, c.name;
