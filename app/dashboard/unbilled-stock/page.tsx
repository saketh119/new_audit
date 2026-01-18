import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Plus } from "lucide-react"
import Link from "next/link"
import { UnbilledStockTable } from "@/components/unbilled-stock-table"

export default async function UnbilledStockPage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    redirect("/auth/login")
  }

  const { data: unbilledStock, error } = await supabase
    .from("unbilled_stock")
    .select(`
      *,
      unbilled_stock_products (
        id,
        product_id,
        product_name,
        product_code,
        quantity_given,
        quantity_sold,
        quantity_returned,
        remaining_quantity,
        unit_price,
        unit_mrp,
        total_value,
        potential_mrp_value,
        billed_quantity,
        billed_amount,
        notes
      )
    `)
    .order("created_at", { ascending: false })

  // For backward compatibility, also fetch old records that might have product_id directly
  const { data: legacyRecords } = await supabase
    .from("unbilled_stock")
    .select(`
      *,
      products (
        id,
        name,
        category,
        unit
      )
    `)
    .not("product_id", "is", null)
    .order("created_at", { ascending: false })

  // Merge records
  const allRecords = [
    ...(unbilledStock || []),
    ...(legacyRecords || [])
  ]

  return (
    <div className="space-y-8">
      <div className="page-header">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="page-title">Unbilled Stock</h1>
            <p className="page-description">Track stock received but not yet billed</p>
          </div>
          <Button asChild>
            <Link href="/dashboard/unbilled-stock/new">
              <Plus className="mr-2 h-4 w-4" />
              Add Unbilled Stock
            </Link>
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="text-base font-medium text-slate-800">Unbilled Stock Records</CardTitle>
          <CardDescription className="text-sm">View and manage all unbilled stock entries</CardDescription>
        </CardHeader>
        <CardContent>
          {error ? (
            <div className="rounded-md bg-red-50 p-4 text-sm text-red-800">Error loading data: {error.message}</div>
          ) : (
            <UnbilledStockTable data={allRecords || []} />
          )}
        </CardContent>
      </Card>
    </div>
  )
}
