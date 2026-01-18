import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { AlertTriangle, Warehouse, Info, Package } from "lucide-react"
import { WarehouseDispatchTable } from "@/components/warehouse-dispatch-table"
import { WarehouseDispatchForm } from "@/components/warehouse-dispatch-form"
import { WarehouseDueComprehensiveForm } from "@/components/warehouse-due-comprehensive-form"
import { WarehouseDueComprehensiveTable } from "@/components/warehouse-due-comprehensive-table"
import { CustomerDueStockForm } from "@/components/customer-due-stock-form"
import { CustomerDueStockComprehensiveTable } from "@/components/customer-due-stock-comprehensive-table"
import { SimpleTabs } from "@/components/simple-tabs"

export const revalidate = 30

// Page explanation component for clarity
function PageExplanation({ title, description }: { title: string; description: string }) {
  return (
    <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-100 rounded-lg p-4 mb-6">
      <div className="flex items-start gap-3">
        <Info className="h-5 w-5 text-blue-600 mt-0.5 shrink-0" />
        <div>
          <h3 className="font-semibold text-blue-900">{title}</h3>
          <p className="text-sm text-blue-700 mt-1">{description}</p>
        </div>
      </div>
    </div>
  )
}

export default async function DueStockSectionPage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    redirect("/auth/login")
  }

  // Fetch user profile for role check
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single()

  // Fetch reference products
  const { data: products } = await supabase.from("products").select("*").order("name")

  // Fetch customers for the new customer due stock form
  const { data: customers } = await supabase
    .from("customers")
    .select("*")
    .order("name")

  // Fetch NEW customer due stock entries with products
  const { data: customerDueStock, error: customerDueStockError } = await supabase
    .from("customer_due_stock")
    .select(`
      *,
      customer_due_products (*)
    `)
    .order("created_at", { ascending: false })

  // Fetch warehouse due entries with products (comprehensive)
  const { data: warehouseDue, error: warehouseDueError } = await supabase
    .from("warehouse_due")
    .select(`
      *,
      warehouse_due_products (*)
    `)
    .order("created_at", { ascending: false })

  // Fetch warehouse dispatches with items/products
  const { data: warehouseDispatch, error: warehouseDispatchError } = await supabase
    .from("warehouse_dispatch")
    .select(`
      *,
      warehouse_dispatch_items (*, products (*))
    `)
    .order("created_at", { ascending: false })

  // Calculate summary stats from new customer due stock
  const pendingItems = customerDueStock?.filter((item) => item.status === 'pending' || item.status === 'pending_allocation' || item.status === 'partially_fulfilled') || []
  const fulfilledItems = customerDueStock?.filter((item) => item.status === 'fully_fulfilled') || []

  let totalPendingAmount = 0
  let overdueItems = 0
  let overdueAmount = 0
  let affectedCustomers = new Set<string>()

  pendingItems.forEach((item) => {
    totalPendingAmount += item.remaining_value || 0
    if (item.customer_id) affectedCustomers.add(item.customer_id)
    if (item.customer_name) affectedCustomers.add(item.customer_name)

    if (item.expected_delivery_date) {
      const daysUntilDue = Math.ceil(
        (new Date(item.expected_delivery_date).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)
      )
      if (daysUntilDue < 0) {
        overdueItems += 1
        overdueAmount += item.remaining_value || 0
      }
    }
  })

  // Tabs rendered via client component

  return (
    <div className="space-y-8">
      <div className="page-header">
        <div>
           <h1 className="page-title">Dynamic Orders & Due Stock</h1>
           <p className="page-description">Manage customer orders, track pending deliveries, and record stock owed to customers</p>
        </div>
      </div>

      <PageExplanation 
        title="What is Due Stock?"
        description="Due Stock tracks items that the store owes to customers but hasn't delivered yet. This includes situations where customers paid but products were out of stock, dynamic orders for future delivery, or billing adjustments. These entries are critical for accurate audit calculations."
      />

      {/* Tabs: Dynamic Order vs Customer Due */}
      <SimpleTabs
         tabs={[
             {
               key: "customer_due",
               label: (<><Package className="mr-2 h-4 w-4" /> Due Stock to Customer</>),
               card: {
                 title: "Due Stock to Customer",
                 description: "Record stock owed BY store TO customer with product or invoice level tracking",
                 icon: <Package className="h-5 w-5" />,
               },
             },
             {
               key: "warehouse",
               label: (<><Warehouse className="mr-2 h-4 w-4" /> Track Dynamic Orders</>),
               card: {
                 title: "Track Dynamic Orders",
                 description: "Create orders for customers with payment tracking",
                 icon: <Warehouse className="h-5 w-5" />,
               },
             },
             {
               key: "warehouse_due",
               label: (<><Warehouse className="mr-2 h-4 w-4" /> Warehouse Due</>),
               card: {
                 title: "Warehouse Due",
                 description: "Shortages/damages with courier and recovery tracking",
                 icon: <Warehouse className="h-5 w-5" />,
               },
             },
         ]}
         defaultActive="customer_due"
          initialMode="cards"
      >
        {/* Due Stock to Customer Content */}
        <div className="space-y-6">
          <PageExplanation 
            title="Record Due Stock to Customer"
            description="Use this section when you owe stock to a customer. Choose 'Product-wise' if you know exact products, or 'Invoice-level' if you only have the total invoice amount. All entries here are deducted from your physical stock during audits."
          />
          <CustomerDueStockForm products={products || []} customers={customers || []} userId={user.id} />
          <Card>
            <CardHeader>
              <CardTitle>Due Stock to Customer Records</CardTitle>
              <CardDescription>
                View and manage all pending deliveries to customers. Mark as fulfilled when delivered.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <CustomerDueStockComprehensiveTable data={customerDueStock || []} isManager={["admin", "manager"].includes(profile?.role || "")} />
            </CardContent>
          </Card>
        </div>

        {/* Dynamic Orders Content */}
        <div className="space-y-6">
          <PageExplanation 
            title="Track Dynamic Orders"
            description="Dynamic orders are for situations where customers order items that need to be fulfilled later. Track payments, partial deliveries, and returns all in one place."
          />
          <Card>
            <CardHeader>
              <CardTitle>Create Dynamic Order</CardTitle>
              <CardDescription>Create a dynamic order for a customer with products and payment tracking</CardDescription>
            </CardHeader>
            <CardContent>
              <WarehouseDispatchForm products={products || []} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Active Dynamic Orders</CardTitle>
              <CardDescription>
                Manage dynamic orders with payment and completion tracking
                {warehouseDispatchError && <span className="text-red-600 ml-2">Error loading data</span>}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <WarehouseDispatchTable data={warehouseDispatch || []} />
            </CardContent>
          </Card>
        </div>

        {/* Warehouse Due Content */}
        <div className="space-y-6">
          <PageExplanation 
            title="Record Warehouse Shortages & Damages"
            description="Track stock shortages or damages from warehouse dispatch or courier transit. Entries here automatically reflect in audit calculations. Recovery happens later after confirmation from warehouse/courier."
          />
          <Card>
            <CardHeader>
              <CardTitle>Create Warehouse Due Entry</CardTitle>
              <CardDescription>
                Record shortages or damages with warehouse details, courier info, and proof uploads. 
                Supports multiple products per entry.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <WarehouseDueComprehensiveForm products={products || []} userId={user.id} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Warehouse Due Records</CardTitle>
              <CardDescription>
                View all warehouse shortages and damages with recovery status tracking
                {warehouseDueError && <span className="text-red-600 ml-2">Error loading data</span>}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <WarehouseDueComprehensiveTable data={warehouseDue || []} isManager={true} />
            </CardContent>
          </Card>
        </div>
      </SimpleTabs>

      {/* Alert if overdue items (Customer Due) */}
      {overdueItems > 0 && (
        <div className="rounded-lg border-l-4 border-l-red-600 bg-red-50 p-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
            <div>
              <h3 className="font-semibold text-red-900">Overdue Deliveries</h3>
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
