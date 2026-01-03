import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Plus, PackageCheck, AlertTriangle, TrendingUp } from "lucide-react"
import Link from "next/link"
import { DueStockForm } from "@/components/due-stock-form"
import { DueStockTable } from "@/components/due-stock-table"

export const revalidate = 30

export default async function CustomerDueStockPage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    redirect("/auth/login")
  }

  // Fetch all products
  const { data: products } = await supabase
    .from("products")
    .select("*")
    .order("name")

  // Fetch all customer due stock
  const { data: dueStock, error: dueStockError } = await supabase
    .from("customer_due_stock")
    .select(`
      id,
      customer_id,
      product_id,
      quantity,
      unit_price,
      total_amount,
      payment_status,
      paid_amount,
      payment_date,
      due_date,
      delivered_date,
      is_delivered,
      delivery_notes,
      reason,
      created_at,
      customers (
        id,
        name,
        mobile_number,
        credit_limit
      ),
      products (
        id,
        name,
        category,
        unit,
        product_code
      )
    `)
    .order("due_date", { ascending: true })

  // Calculate summary stats
  const pendingItems = dueStock?.filter((item) => !item.is_delivered) || []
  const deliveredItems = dueStock?.filter((item) => item.is_delivered) || []

  let totalPendingAmount = 0
  let overdueItems = 0
  let overdueAmount = 0
  let affectedCustomers = new Set<string>()

  pendingItems.forEach((item) => {
    totalPendingAmount += item.total_amount
    affectedCustomers.add(item.customer_id)

    const daysUntilDue = Math.ceil(
      (new Date(item.due_date).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)
    )
    if (daysUntilDue < 0) {
      overdueItems += 1
      overdueAmount += item.total_amount
    }
  })

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Customer Due Stock</h1>
          <p className="text-slate-600 mt-1">Track products owed to customers and manage deliveries</p>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Affected Customers</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-blue-600">{affectedCustomers.size}</div>
            <p className="text-xs text-slate-500 mt-1">Customers with pending deliveries</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Pending Items</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-orange-600">{pendingItems.length}</div>
            <p className="text-xs text-slate-500 mt-1">Awaiting delivery</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Overdue</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-red-600">{overdueItems}</div>
            <p className="text-xs text-slate-500 mt-1">
              ₹{overdueAmount.toLocaleString(undefined, { maximumFractionDigits: 2 })}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Total Due Amount</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-slate-900">
              ₹{totalPendingAmount.toLocaleString(undefined, { maximumFractionDigits: 2 })}
            </div>
            <p className="text-xs text-slate-500 mt-1">Pending deliveries</p>
          </CardContent>
        </Card>
      </div>

      {/* Alert if overdue items */}
      {overdueItems > 0 && (
        <div className="rounded-lg border-l-4 border-l-red-600 bg-red-50 p-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
            <div>
              <h3 className="font-semibold text-red-900">⚠️ Overdue Deliveries</h3>
              <p className="text-sm text-red-700 mt-1">
                You have {overdueItems} overdue due stock items with a total value of ₹
                {overdueAmount.toLocaleString(undefined, { maximumFractionDigits: 2 })}. Please prioritize these
                deliveries.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Form to record new due stock */}
      <DueStockForm products={products || []} userId={user.id} />

      {/* Table with all due stock */}
      <Card>
        <CardHeader>
          <CardTitle>All Due Stock Records</CardTitle>
          <CardDescription>
            Complete history of customer due stock with delivery status
            {dueStockError && <span className="text-red-600 ml-2">Error loading data</span>}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {dueStock && <DueStockTable data={dueStock as any} />}
        </CardContent>
      </Card>
    </div>
  )
}
