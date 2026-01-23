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
  barcode?: string | null // Product barcode for scanning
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
  status: "pending" | "billed" | "closed" | "cancelled"
  customer_id?: string | null
  customer_name?: string | null
  customer_mobile?: string | null
  store_name?: string | null
  amount_paid?: number
  due_amount?: number
  pv_total?: number
  pv_value?: number
  reference_number?: string | null
  payment_mode?: "cash" | "upi" | "card" | "cheque" | "bank_transfer" | "cash+upi" | "other" | null
  settlement_status?: "pending" | "partial_settled" | "fully_settled" | "closed"
  settlement_date?: string | null
  settlement_notes?: string | null
  billing_reference?: string | null
  entry_type?: "event_time" | "retrospective"
  is_editable?: boolean
  settled_by?: string | null
  audit_auto_included?: boolean
  created_by: string | null
  created_at: string
  updated_at: string
  products?: Product
}

export interface UnbilledSettlementHistory {
  id: string
  unbilled_stock_id: string
  settlement_type: "full_billed" | "partial_billed" | "payment_received" | "cancelled"
  amount_settled: number
  quantity_settled?: number | null
  payment_mode?: "cash" | "upi" | "card" | "cheque" | "bank_transfer" | "cash+upi" | "other" | null
  payment_reference?: string | null
  billing_reference?: string | null
  notes?: string | null
  settled_by?: string | null
  settlement_date: string
  created_at: string
}

export interface StaffUsage {
  id: string
  product_id: string
  staff_id: string | null
  quantity: number
  staff_name?: string | null
  staff_mobile?: string | null
  salary_deduction_status?: "pending" | "deducted" | "billed"
  invoice_number?: string | null
  billed_at?: string | null
  usage_date: string
  purpose: string | null
  approved_by: string | null
  status: "pending" | "approved" | "rejected" | "recovered" | "cancelled"
  created_at: string
  updated_at: string
  products?: Product
  unit_price?: number
  total_value?: number
  total_bill_amount?: number
  advance_amount?: number
  return_status?: "no_return" | "partial_return" | "full_return"
  returned_items?: any
  total_return_value?: number
  return_date?: string
  return_notes?: string
  payment_status?: "pending" | "partial" | "completed"
  payment_history?: any
  total_paid_amount?: number
  last_payment_date?: string
  remaining_due?: number
  final_bill_amount?: number
  // New billing status tracking fields
  billing_status?: "BILLED" | "PENDING" | "PARTIAL_BILLED" | "RETURN"
  billing_method?: "paid" | "deducted" | null
  stock_taken_date?: string
  billed_date?: string | null
  product_billing_details?: ProductBillingStatus[]
  total_billed_amount?: number
  total_returned_value?: number
  total_advance_received?: number
}

export interface ProductBillingStatus {
  product_id: string
  product_name?: string
  quantity_taken: number
  quantity_billed: number
  quantity_returned: number
  unit_price: number
  billed_amount: number
  returned_value: number
  status: "pending" | "billed" | "returned" | "partial"
  billed_date?: string | null
  return_date?: string | null
  notes?: string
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
  pv_type?: string | null
  notes: string | null
  created_at: string
  updated_at: string
}

export interface ExpiredDamagedStock {
  id: string
  product_id: string
  quantity: number
  reason: "expired" | "damaged" | "theft" | "missing" | "near_expiry" | "physical_damage"
  damage_type: "physical_damage_courier" | "near_expiry" | "expired" | "physical_damage_store"
  loss_value: number
  evidence_url: string | null
  proof_upload_url: string | null
  batch_number: string | null
  expiry_date: string | null
  reported_date: string
  identified_date: string
  approved_by: string | null
  entered_by_name: string | null
  entered_by_role: string | null
  confirmed: boolean
  confirmed_at: string | null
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

// ============================================
// SALARY MANAGEMENT TYPES
// ============================================

export interface Staff {
  id: string
  name: string
  employee_code: string | null
  designation: string
  department: string | null
  joining_date: string
  basic_salary: number // Amount in INR (₹)
  incentive: number // Amount in INR (₹)
  monthly_salary: number // Amount in INR (₹) - basic_salary + incentive
  total_leave_days: number
  phone_number: string | null
  email: string | null
  address: string | null
  bank_account_number: string | null
  bank_name: string | null
  bank_ifsc: string | null
  aadhar_number: string | null
  pan_number: string | null
  is_active: boolean
  created_by: string | null
  created_at: string
  updated_at: string
}

export interface SalaryTransaction {
  id: string
  staff_id: string
  month: number // 1-12
  year: number
  total_days: number
  working_days: number
  leaves_taken: number
  present_days: number
  basic_salary: number // Amount in INR (₹)
  gross_salary: number // Amount in INR (₹)
  advance_deduction: number // Amount in INR (₹)
  other_deductions: number // Amount in INR (₹)
  total_deductions: number // Amount in INR (₹)
  overtime_amount: number // Amount in INR (₹)
  bonus_amount: number // Amount in INR (₹)
  total_additions: number // Amount in INR (₹)
  net_salary: number // Amount in INR (₹)
  payment_date: string | null
  payment_method: 'cash' | 'bank_transfer' | 'cheque' | 'upi' | null
  payment_status: 'pending' | 'paid' | 'cancelled'
  payment_reference: string | null
  remarks: string | null
  processed_by: string | null
  created_at: string
  updated_at: string
  staff?: Staff
}

export interface StaffLeave {
  id: string
  staff_id: string
  leave_type: 'sick' | 'casual' | 'paid' | 'unpaid' | 'emergency' | 'maternity' | 'paternity'
  from_date: string
  to_date: string
  total_days: number
  reason: string | null
  status: 'pending' | 'approved' | 'rejected'
  approved_by: string | null
  approved_at: string | null
  created_by: string | null
  created_at: string
  updated_at: string
  staff?: Staff
}

export interface SalaryAdvance {
  id: string
  staff_id: string
  advance_date: string
  amount: number // Amount in INR (₹)
  reason: string | null
  repayment_status: 'pending' | 'partial' | 'completed'
  repaid_amount: number // Amount in INR (₹)
  remaining_amount: number // Amount in INR (₹)
  repayment_months: number
  monthly_deduction: number | null // Amount in INR (₹)
  payment_method: 'cash' | 'bank_transfer' | 'cheque' | 'upi' | null
  approved_by: string | null
  approved_at: string | null
  notes: string | null
  created_by: string | null
  created_at: string
  updated_at: string
  staff?: Staff
}

export interface AdvanceRepayment {
  id: string
  advance_id: string
  salary_transaction_id: string | null
  repayment_date: string
  amount: number // Amount in INR (₹)
  created_at: string
}

export interface StaffUsageDeduction {
  id: string
  staff_id: string
  staff_usage_id: string
  deduction_amount: number // Amount in INR (₹)
  deduction_date: string
  status: 'pending' | 'settled' | 'cancelled'
  settled_in_salary_transaction_id: string | null
  settled_date: string | null
  settled_by: string | null
  settlement_notes: string | null
  created_by: string | null
  created_at: string
  updated_at: string
  staff?: Staff
  staff_usage?: StaffUsage
}

// ============================================
// CUSTOMER DUE STOCK TYPES
// ============================================

export interface CustomerDueStock {
  id: string
  customer_id: string | null
  customer_name: string
  customer_mobile: string | null
  entry_mode: 'product_wise' | 'invoice_level'
  invoice_number: string | null
  invoice_date: string | null
  invoice_amount: number | null // Amount in INR (₹)
  total_quantity: number
  total_value: number // Amount in INR (₹)
  fulfilled_quantity: number
  fulfilled_value: number // Amount in INR (₹)
  remaining_quantity: number
  remaining_value: number // Amount in INR (₹)
  status: 'pending' | 'pending_allocation' | 'partially_fulfilled' | 'fully_fulfilled'
  reason: 'zero_stock' | 'dynamic_order' | 'billing_adjustment'
  due_date: string | null
  expected_delivery_date: string | null
  fulfilled_date: string | null
  notes: string | null
  locked_for_audit: boolean
  created_by: string | null
  created_at: string
  updated_at: string
  customer?: Customer
  products?: CustomerDueProduct[]
}

export interface CustomerDueProduct {
  id: string
  due_stock_id: string
  product_id: string
  product_name: string
  product_code: string | null
  quantity_due: number
  quantity_fulfilled: number
  quantity_remaining: number
  unit_price: number // Amount in INR (₹)
  total_value: number // Amount in INR (₹)
  fulfillment_status: 'pending' | 'partially_fulfilled' | 'fully_fulfilled'
  created_at: string
  updated_at: string
  product?: Product
}

export interface CustomerDueFulfillment {
  id: string
  due_stock_id: string
  due_product_id: string | null
  fulfillment_date: string
  quantity_delivered: number
  value_delivered: number // Amount in INR (₹)
  delivery_note: string | null
  received_by: string | null
  fulfilled_by: string | null
  created_at: string
}
// ============================================
// WAREHOUSE DUE TYPES (COMPREHENSIVE)
// ============================================

export type WarehouseDueType = 
  | 'shortage_after_receive_loose'   // Shortage after stock received - Loose stock
  | 'shortage_after_receive_box'     // Shortage after stock received - Full box
  | 'full_box_shortage'              // Full box shortage when courier arrives
  | 'damage_in_transit'              // Damage in transit (courier)

export type WarehouseDueRecoveryStatus = 
  | 'pending'                // Pending Recovery
  | 'recovered_warehouse'    // Recovered from Warehouse
  | 'recovered_courier'      // Recovered from Courier
  | 'written_off'            // Written Off (Approved Loss)

export type WarehouseDueAuditClassification = 
  | 'due'      // Pending entries
  | 'cleared'  // Recovered entries
  | 'loss'     // Written off entries

export interface WarehouseDueEntry {
  id: string
  entry_number: string
  
  // Type of Warehouse Due
  due_type: WarehouseDueType
  
  // Warehouse Details
  warehouse_id: string | null
  warehouse_name: string | null
  
  // Key Dates
  dispatch_date: string
  stock_received_date: string | null
  stock_checked_date: string | null
  
  // Logistics Details
  toi_number: string | null
  courier_name: string | null
  mailed_date: string | null
  
  // Proof Upload
  proof_url: string | null
  proof_type: 'image' | 'pdf' | 'other' | null
  
  // Totals
  total_quantity: number
  total_value: number // Amount in INR (₹)
  
  // Recovery Status
  recovery_status: WarehouseDueRecoveryStatus
  recovery_date: string | null
  recovery_reference: string | null
  recovery_remarks: string | null
  recovery_approved_by: string | null
  
  // Audit Integration
  included_in_audit: boolean
  audit_classification: WarehouseDueAuditClassification
  locked_for_audit: boolean
  
  // Metadata
  notes: string | null
  status: 'active' | 'archived'
  created_by: string | null
  updated_by: string | null
  created_at: string
  updated_at: string
  
  // Relationships
  products?: WarehouseDueProduct[]
  warehouse?: { id: string; name: string }
}

export interface WarehouseDueProduct {
  id: string
  warehouse_due_id: string
  
  // Product Info
  product_id: string
  product_name: string
  product_code: string | null
  
  // Quantity & Value
  quantity: number
  unit_price: number // DP - Distributor Price in INR (₹)
  stock_value: number // Calculated: quantity * unit_price
  
  // Per-product recovery tracking
  recovered_quantity: number
  remaining_quantity: number // Calculated: quantity - recovered_quantity
  
  notes: string | null
  created_at: string
  
  // Relationship
  product?: Product
}

export interface WarehouseDueRecoveryLog {
  id: string
  warehouse_due_id: string
  warehouse_due_product_id: string | null
  
  // Recovery Action
  action: 'status_change' | 'partial_recovery' | 'full_recovery' | 'written_off'
  previous_status: string | null
  new_status: string | null
  
  // Details
  quantity_recovered: number | null
  value_recovered: number | null // Amount in INR (₹)
  reference_number: string | null
  remarks: string | null
  
  // Audit trail
  performed_by: string | null
  performed_at: string
}