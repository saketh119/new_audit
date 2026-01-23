// Script to fix all customer_due_stock header values to match the sum of their products
// Run this once in your environment (Node.js + Supabase client configured)

import { createClient } from "@/lib/supabase/server"

async function fixCustomerDueStockHeaders() {
  const supabase = await createClient()
  const { data: dueStocks, error } = await supabase
    .from("customer_due_stock")
    .select("id")

  if (error) {
    console.error("Failed to fetch due stock records:", error)
    return
  }

  for (const record of dueStocks) {
    const { data: products, error: prodErr } = await supabase
      .from("customer_due_products")
      .select("quantity_due, quantity_remaining, unit_price")
      .eq("due_stock_id", record.id)

    if (prodErr) {
      console.error(`Failed to fetch products for record ${record.id}:`, prodErr)
      continue
    }

    const total_value = products.reduce((sum, p) => sum + (p.quantity_due * p.unit_price), 0)
    const remaining_value = products.reduce((sum, p) => sum + (p.quantity_remaining * p.unit_price), 0)
    const total_quantity = products.reduce((sum, p) => sum + p.quantity_due, 0)
    const remaining_quantity = products.reduce((sum, p) => sum + p.quantity_remaining, 0)

    const { error: updateErr } = await supabase
      .from("customer_due_stock")
      .update({ total_value, remaining_value, total_quantity, remaining_quantity })
      .eq("id", record.id)

    if (updateErr) {
      console.error(`Failed to update record ${record.id}:`, updateErr)
    } else {
      console.log(`Updated record ${record.id}`)
    }
  }

  console.log("All customer_due_stock header values have been fixed.")
}

fixCustomerDueStockHeaders()
