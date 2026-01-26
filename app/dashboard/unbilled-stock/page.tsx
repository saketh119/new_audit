import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Plus, ChevronLeft } from "lucide-react"
import Link from "next/link"
import { UnbilledStockComprehensiveTable } from "@/components/unbilled-stock-comprehensive-table"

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
    .select(
      `
      *,
      unbilled_stock_products (
        id,
        product_id,
        product_name,
        product_code,
        quantity_given,
        quantity_sold,
        quantity_returned,
        unit_price,
        unit_mrp,
        total_value,
        potential_mrp_value
      ),
      unbilled_stock_payments (
        id,
        payment_mode,
        amount,
        payment_date,
        payment_reference,
        notes
      )
    `,
    )
    .order("created_at", { ascending: false })

  console.log("Unbilled stock data:", unbilledStock?.length, "Error:", error)

  return (
    <div className="space-y-8">
      <div className="page-header">
        <div className="flex items-center gap-3 mb-4">
          <Link href="/dashboard/manage-stock" className="inline-flex items-center gap-1.5 text-sm text-blue-600 hover:text-blue-700 font-medium">
            <ChevronLeft className="h-4 w-4" />
            Back to Manage Stock
          </Link>
        </div>
        <div className="flex items-start justify-between">
          <div>
            <h1 className="page-title">Unbilled Stock / Customer Due</h1>
            <p className="page-description">Track stock received but not yet billed to customers</p>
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
          <CardDescription className="text-sm">View, update, and manage all unbilled stock entries</CardDescription>
        </CardHeader>
        <CardContent>
          {error ? (
            <div className="rounded-md bg-red-50 p-4 text-sm text-red-800">Error loading data: {error.message}</div>
          ) : (
            <UnbilledStockComprehensiveTable data={unbilledStock || []} />
          )}
        </CardContent>
      </Card>
    </div>
  )
}
