import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { AlertTriangle, Truck, Warehouse } from "lucide-react"
import { DueStockForm } from "@/components/due-stock-form"
import { DueStockTable } from "@/components/due-stock-table"
import { WarehouseDispatchTable } from "@/components/warehouse-dispatch-table"
import { WarehouseDispatchForm } from "@/components/warehouse-dispatch-form"
import { SimpleTabs } from "@/components/simple-tabs"

export const revalidate = 30

export default async function DueStockSectionPage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    redirect("/auth/login")
  }

  // Fetch reference products
  const { data: products } = await supabase.from("products").select("*").order("name")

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

  // Fetch warehouse dispatches with items/products
  const { data: warehouseDispatch, error: warehouseDispatchError } = await supabase
    .from("warehouse_dispatch")
    .select(`
      *,
      warehouse_dispatch_items (*, products (*))
    `)
    .order("created_at", { ascending: false })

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

  // Tabs rendered via client component

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Due Stock</h1>
          <p className="text-slate-600 mt-1">Access customer due stock and warehouse due from here</p>
        </div>
      </div>

      {/* Tabs: Customer Due vs Warehouse Due */}
      <SimpleTabs
        tabs={[
            {
              key: "customer",
            label: (<><Truck className="mr-2 h-4 w-4" /> Store Due to Customer</>),
              card: {
              title: "Store Due to Customer",
                description: "Record and view customer due stock entries",
                icon: <Truck className="h-5 w-5" />,
              },
            },
            {
              key: "warehouse",
              label: (<><Warehouse className="mr-2 h-4 w-4" /> Warehouse Due</>),
              card: {
                title: "Warehouse Due",
                description: "Track expected warehouse deliveries",
                icon: <Warehouse className="h-5 w-5" />,
              },
            },
        ]}
        defaultActive="customer"
          initialMode="cards"
      >
        {/* Customer Due Stock Content */}
        <div className="space-y-6">
          <DueStockForm products={products || []} userId={user.id} />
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

        {/* Warehouse Due Content */}
        <div className="space-y-6">
          <p className="text-slate-600">Track products dispatched to warehouse and their returns</p>
          <Card>
            <CardHeader>
              <CardTitle>New Warehouse Dispatch</CardTitle>
              <CardDescription>Add one or multiple products dispatched to the warehouse on credit</CardDescription>
            </CardHeader>
            <CardContent>
              <WarehouseDispatchForm products={products || []} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Dispatches and Returns</CardTitle>
              <CardDescription>
                View dispatched products and record warehouse returns
                {warehouseDispatchError && <span className="text-red-600 ml-2">Error loading data</span>}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <WarehouseDispatchTable data={warehouseDispatch || []} />
            </CardContent>
          </Card>
        </div>
      </SimpleTabs>

      {/* Summary Cards */}
      <div className="grid gap-1.5 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-0 pt-1.5 px-2">
            <CardTitle className="text-xs font-semibold text-slate-600">Affected Customers</CardTitle>
          </CardHeader>
          <CardContent className="px-2 pb-2 pt-0.5">
            <div className="text-base font-bold text-blue-600">{affectedCustomers.size}</div>
            <p className="text-xs text-slate-500 mt-0.5">Store due to customer</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-0 pt-1.5 px-2">
            <CardTitle className="text-xs font-semibold text-slate-600">Pending Items</CardTitle>
          </CardHeader>
          <CardContent className="px-2 pb-2 pt-0.5">
            <div className="text-base font-bold text-orange-600">{pendingItems.length}</div>
            <p className="text-xs text-slate-500 mt-0.5">Awaiting delivery</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-0 pt-1.5 px-2">
            <CardTitle className="text-xs font-semibold text-slate-600">Overdue</CardTitle>
          </CardHeader>
          <CardContent className="px-2 pb-2 pt-0.5">
            <div className="text-base font-bold text-red-600">{overdueItems}</div>
            <p className="text-xs text-slate-500 mt-0.5">
              ₹{overdueAmount.toLocaleString(undefined, { maximumFractionDigits: 2 })}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-0 pt-1.5 px-2">
            <CardTitle className="text-xs font-semibold text-slate-600">Total Due Amount</CardTitle>
          </CardHeader>
          <CardContent className="px-2 pb-2 pt-0.5">
            <div className="text-base font-bold text-slate-900">
              ₹{totalPendingAmount.toLocaleString(undefined, { maximumFractionDigits: 2 })}
            </div>
            <p className="text-xs text-slate-500 mt-0.5">Pending deliveries</p>
          </CardContent>
        </Card>
      </div>

      {/* Alert if overdue items (Customer Due) */}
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
    </div>
  )
}
