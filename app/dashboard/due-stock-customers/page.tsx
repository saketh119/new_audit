import { supabase } from "@/lib/supabase/client"
import { DueStockCustomersRecordsPage } from "@/components/due-stock-customers-records-page"
import { redirect } from "next/navigation"

export const dynamic = "force-dynamic"
export const revalidate = 0

async function getDueStockRecords() {
  const { data: session } = await supabase.auth.getSession()
  
  if (!session?.session) {
    redirect("/auth/login")
  }

  // Fetch all due stock records with products
  const { data: records, error } = await supabase
    .from("customer_due_stock")
    .select(`
      *,
      customer_due_products (
        id,
        product_id,
        product_name,
        product_code,
        quantity_due,
        quantity_fulfilled,
        quantity_remaining,
        unit_price,
        total_value,
        fulfillment_status
      )
    `)
    .order("created_at", { ascending: false })

  if (error) {
    console.error("Error fetching due stock records:", error)
    return []
  }

  return records || []
}

export default async function DueStockCustomersPage() {
  const records = await getDueStockRecords()

  return (
    <div className="container mx-auto py-8 px-4">
      <DueStockCustomersRecordsPage data={records} isManager={true} />
    </div>
  )
}
