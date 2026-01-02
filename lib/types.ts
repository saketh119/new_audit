export interface Product {
  id: string
  name: string
  category: string | null
  unit: string
  current_stock: number
  min_stock_level: number
  cost_price: number
  selling_price: number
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
  role: "admin" | "manager" | "staff"
  created_at: string
  updated_at: string
}
