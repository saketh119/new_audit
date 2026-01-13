/**
 * Type definitions for Stock Audit System
 * 
 * IMPORTANT: ALL MONETARY VALUES ARE IN INDIAN RUPEES (₹) ONLY
 * - cost_price, selling_price, distributor_price: Amount in INR
 * - total_value, loss_value, variance_value: Amount in INR
 * - credit_limit, current_outstanding: Amount in INR
 * 
 * Use the formatINR() utility from @/lib/currency for display
 */

export interface Product {
  id: string
  name: string
  category: string | null
  unit: string
  current_stock: number
  min_stock_level: number
  cost_price: number // Amount in INR (₹)
  selling_price: number // Amount in INR (₹)
  pv?: number // Point Value
  distributor_price?: number // DP in INR (₹)
  product_code?: string | null
  expiry_date?: string | null
  expiry_alert_days?: number
  created_at: string
  updated_at: string
}

export interface UnbilledStock {
  id: string
  product_id: string
  quantity: number
  cost_price: number
  total_value: number
  supplier: string | null
  received_date: string
  notes: string | null
  status: "pending" | "billed" | "cancelled"
  customer_id?: string | null
  customer_name?: string | null
  customer_mobile?: string | null
  store_name?: string | null
  amount_paid?: number
  due_amount?: number
  pv_total?: number
  created_by: string | null
  created_at: string
  updated_at: string
  products?: Product
}

export interface StaffUsage {
  id: string
  product_id: string
  staff_id: string | null
  quantity: number
  staff_name?: string | null
  staff_mobile?: string | null
  salary_deduction_status?: "pending" | "deducted" | "billed"
  usage_date: string
  purpose: string | null
  approved_by: string | null
  status: "pending" | "approved" | "rejected"
  created_at: string
  updated_at: string
  products?: Product
}

export interface WarehouseDue {
  id: string
  product_id: string
  quantity: number
  expected_date: string
  supplier: string | null
  order_reference: string | null
  status: "pending" | "received" | "cancelled"
  notes: string | null
  created_by: string | null
  created_at: string
  updated_at: string
  customer_id?: string | null
  warehouse_id?: string | null
  unit_price?: number | null
  due_type?: "shortage_after_receive" | "full_box_shortage" | "damage_in_transit" | null
  packaging_type?: "loose_stock" | "full_box" | null
  dispatch_date?: string | null
  stock_received_date?: string | null
  stock_checked_date?: string | null
  toi_number?: string | null
  courier_name?: string | null
  mailed_date?: string | null
  proof_url?: string | null
  stock_value?: number | null
  recovery_action?: string | null
  products?: Product
}

// New multi-product warehouse dispatch tracking
export interface WarehouseDispatch {
  id: string
  warehouse_name?: string | null
  dispatch_date: string
  status: "open" | "partial_return" | "all_returned" | "cancelled"
  all_returned: boolean
  notes: string | null
  created_by: string | null
  created_at: string
  updated_at: string
  items?: WarehouseDispatchItem[]
}

export interface WarehouseDispatchItem {
  id: string
  dispatch_id: string
  product_id: string
  qty_given: number
  qty_returned: number
  unit_price: number
  notes: string | null
  created_at: string
  updated_at: string
  products?: Product
}

export interface Bill {
  id: string
  bill_number: string
  supplier: string | null
  bill_date: string
  total_amount: number
  paid_amount: number
  status: "pending" | "partial" | "paid" | "cancelled"
  notes: string | null
  created_by: string | null
  created_at: string
  updated_at: string
}

export interface BillItem {
  id: string
  bill_id: string
  product_id: string
  quantity: number
  unit_price: number
  total_price: number
  created_at: string
  products?: Product
}

export interface Transaction {
  id: string
  transaction_type: "purchase" | "sale" | "return" | "adjustment" | "staff_usage"
  product_id: string
  quantity: number
  amount: number | null
  reference_id: string | null
  reference_type: string | null
  created_by: string | null
  transaction_date: string
  notes: string | null
  products?: Product
}

export interface Profile {
  id: string
  full_name: string | null
  role: "admin" | "manager" | "staff" | "owner"
  created_at: string
  updated_at: string
}

// New types for Clear Audit Pro

export interface Customer {
  id: string
  name: string
  mobile_number: string
  credit_limit: number
  current_outstanding: number
  status: "active" | "blocked" | "inactive"
  notes: string | null
  created_at: string
  updated_at: string
}

export interface ExpiredDamagedStock {
  id: string
  product_id: string
  quantity: number
  reason: "expired" | "damaged" | "theft" | "missing"
  loss_value: number
  evidence_url: string | null
  reported_date: string
  approved_by: string | null
  status: "pending" | "approved" | "rejected"
  notes: string | null
  created_by: string | null
  created_at: string
  updated_at: string
  products?: Product
}

export interface CourierStock {
  id: string
  product_id: string
  quantity: number
  tracking_number: string | null
  courier_service: string | null
  sent_to: string
  sent_date: string
  expected_delivery: string | null
  status: "in_transit" | "delivered" | "returned" | "lost"
  notes: string | null
  created_by: string | null
  created_at: string
  updated_at: string
  products?: Product
}

export interface DynamicAdjustmentStock {
  id: string
  product_id: string
  quantity: number
  adjustment_type: "billing_adjustment" | "dynamic_stock" | "system_correction"
  invoice_number: string | null
  adjustment_date: string
  status: "pending" | "resolved" | "cancelled"
  notes: string | null
  created_by: string | null
  created_at: string
  updated_at: string
  products?: Product
}

export interface AuditHistory {
  id: string
  audit_date: string
  financial_year: string
  audit_period: string
  total_system_stock_qty: number
  total_physical_stock_qty: number
  total_system_value: number
  total_physical_value: number
  shortage_qty: number
  shortage_value: number
  excess_qty: number
  excess_value: number
  net_loss: number
  audit_status: "in_progress" | "completed" | "locked"
  approved_by: string | null
  notes: string | null
  created_by: string | null
  created_at: string
}

export interface AuditDetail {
  id: string
  audit_id: string
  product_id: string
  system_qty: number
  physical_qty: number
  unbilled_qty: number
  staff_usage_qty: number
  warehouse_due_qty: number
  dynamic_qty: number
  courier_qty: number
  expired_damaged_qty: number
  variance_qty: number
  variance_value: number
  distributor_price: number
  created_at: string
  products?: Product
}

export interface AuditResult {
  product_id: string
  product_name: string
  product_code: string | null
  category: string | null
  pv: number
  distributor_price: number
  system_qty: number
  system_value: number
  shelf_stock_qty: number
  unbilled_qty: number
  staff_usage_qty: number
  warehouse_due_qty: number
  courier_qty: number
  dynamic_qty: number
  expired_damaged_qty: number
  total_physical_qty: number
  total_physical_value: number
  variance_qty: number
  variance_value: number
  variance_type: "match" | "shortage" | "excess"
  receivable_value: number
  expense_value: number
  loss_value: number
  in_transit_value: number
}

export interface FinancialSummary {
  total_receivable: number
  total_expense: number
  total_loss: number
  total_in_transit: number
  net_shortage_value: number
  net_excess_value: number
  net_impact: number
}

export interface Subscription {
  id: string
  store_id: string
  plan_type: "basic" | "standard" | "pro"
  start_date: string
  end_date: string
  status: "active" | "expired" | "suspended" | "cancelled"
  payment_amount: number
  payment_status: "pending" | "paid" | "failed"
  grace_period_end: string | null
  auto_renew: boolean
  created_at: string
  updated_at: string
}

export interface SubscriptionFeature {
  plan_type: "basic" | "standard" | "pro"
  stock_audit: boolean
  finance_value: boolean
  due_staff_tracking: boolean
  audit_comparison: boolean
  expiry_alerts: boolean
  barcode_scan: boolean
  pdf_export: boolean
  pv_arrestment: boolean
  extra_product_exchange: boolean
  monthly_price: number
  quarterly_price: number | null
  yearly_price: number | null
}

export interface PVCombination {
  combination_number: number
  products_json: any // JSONB
  total_pv: number
  pv_difference: number
}

export interface ExtraProduct {
  product_id: string
  product_name: string
  product_code: string | null
  excess_qty: number
  pv: number
  distributor_price: number
  excess_value: number
}

export interface ExtraProductExchange {
  id: string
  excess_product_id: string
  shortage_product_id: string
  quantity: number
  pv_match: number
  exchange_date: string
  status: "pending" | "completed" | "cancelled"
  created_by: string | null
  created_at: string
}

export interface AuditReminder {
  id: string
  reminder_type: "daily" | "weekly" | "monthly" | "custom"
  reminder_time: string
  reminder_days: number[] | null
  is_active: boolean
  last_sent: string | null
  notify_users: string[] | null
  created_by: string | null
  created_at: string
}

export interface ExpiryAlert {
  id: string
  product_name: string
  expiry_date: string
  days_remaining: number
  current_stock: number
  alert_type: "EXPIRED" | "CRITICAL" | "WARNING" | "NOTICE" | "OK"
}

export interface StoreExpense {
  id: string
  expense_date: string
  category: 'rent' | 'electricity' | 'water' | 'salaries' | 'maintenance' | 'transport' | 'packaging' | 'marketing' | 'miscellaneous' | 'office_supplies' | 'telephone' | 'internet' | 'insurance' | 'taxes' | 'other'
  amount: number // Amount in INR (₹)
  description: string | null
  payment_method: 'cash' | 'card' | 'upi' | 'bank_transfer' | 'cheque' | null
  vendor_name: string | null
  invoice_number: string | null
  notes: string | null
  created_by: string | null
  created_at: string
  updated_at: string
}
