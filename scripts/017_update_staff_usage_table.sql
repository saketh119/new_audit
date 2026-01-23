-- Migration: Update staff_usage table to support enhanced staff usage tracking
-- Date: 2026-01-12
-- Description: Add fields for staff details, unit pricing, recovery method, and enhanced tracking

-- Drop existing staff_usage table and recreate with new schema
DROP TABLE IF EXISTS public.staff_usage CASCADE;

CREATE TABLE public.staff_usage (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  
  -- Product reference
  product_id UUID REFERENCES public.products(id) ON DELETE CASCADE NOT NULL,
  
  -- Staff details (flexible - can reference auth.users or be standalone)
  staff_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  staff_name TEXT NOT NULL,
  employee_id TEXT,
  mobile TEXT,
  
  -- Usage details
  quantity_used DECIMAL(10, 2) NOT NULL,
  unit_price DECIMAL(10, 2) DEFAULT 0, -- DP at time of usage
  total_value DECIMAL(10, 2) DEFAULT 0, -- quantity * unit_price
  
  -- Usage metadata
  reason TEXT NOT NULL CHECK (reason IN (
    'personal_use', 
    'family_consumption', 
    'testing', 
    'demonstration', 
    'gift', 
    'damaged_handling', 
    'other'
  )),
  usage_date DATE NOT NULL DEFAULT CURRENT_DATE,
  notes TEXT,
  
  -- Recovery tracking
  recovery_method TEXT DEFAULT 'salary_deduction' CHECK (recovery_method IN (
    'salary_deduction',
    'billed',
    'approved_consumption'
  )),
  status TEXT DEFAULT 'pending' CHECK (status IN (
    'pending',
    'recovered',
    'approved',
    'cancelled',
    'rejected'
  )),
  
  -- Approval tracking
  approved_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  approved_at TIMESTAMPTZ,
  
  -- Audit fields
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create indexes for better performance
CREATE INDEX idx_staff_usage_product_id ON public.staff_usage(product_id);
CREATE INDEX idx_staff_usage_staff_id ON public.staff_usage(staff_id);
CREATE INDEX idx_staff_usage_staff_name ON public.staff_usage(staff_name);
CREATE INDEX idx_staff_usage_usage_date ON public.staff_usage(usage_date);
CREATE INDEX idx_staff_usage_status ON public.staff_usage(status);
CREATE INDEX idx_staff_usage_employee_id ON public.staff_usage(employee_id);

-- Enable Row Level Security
ALTER TABLE public.staff_usage ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view all staff usage" 
  ON public.staff_usage FOR SELECT 
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Users can insert staff usage" 
  ON public.staff_usage FOR INSERT 
  WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Users can update staff usage" 
  ON public.staff_usage FOR UPDATE 
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Only admins can delete staff usage" 
  ON public.staff_usage FOR DELETE 
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE id = auth.uid() 
      AND role = 'admin'
    )
  );

-- Create trigger for updated_at
CREATE TRIGGER update_staff_usage_updated_at 
  BEFORE UPDATE ON public.staff_usage
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Add comment
COMMENT ON TABLE public.staff_usage IS 'Tracks staff product usage/consumption with recovery methods and detailed staff information';
