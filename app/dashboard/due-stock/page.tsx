import Link from "next/link"
import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { AlertTriangle, Warehouse, Package, Plus } from "lucide-react"
import { WarehouseDueComprehensiveForm } from "@/components/warehouse-due-comprehensive-form"
import { WarehouseDueComprehensiveTable } from "@/components/warehouse-due-comprehensive-table"
import { CustomerDueStockPOSForm } from "@/components/customer-due-stock-pos-form"
import { CustomerDueStockComprehensiveTable } from "@/components/customer-due-stock-comprehensive-table"
import { DueStockCustomersRecordsPage } from "@/components/due-stock-customers-records-page"
import { DynamicOrderForm } from "@/components/dynamic-order-form"
import { DynamicOrdersTrackingTable } from "@/components/dynamic-orders-tracking-table"
import { DynamicOrderReceiptForm } from "@/components/dynamic-order-receipt-form"
import { SimpleTabs } from "@/components/simple-tabs"

export const revalidate = 30

export default async function DueStockSectionPage({
  searchParams,
}: {
  searchParams?: Promise<{ tab?: string; highlight?: string }>
}) {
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

  const firstOverdueId = pendingItems.find((item) => {
    if (!item.expected_delivery_date) return false
    const daysUntilDue = Math.ceil(
      (new Date(item.expected_delivery_date).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)
    )
    return daysUntilDue < 0
  })?.id

  const params = await searchParams
  const tabParam = params?.tab
  const highlightParam = params?.highlight
  const initialMode = tabParam ? "tabs" : "cards"
  const defaultActive = tabParam || "customer_due"

  // Tabs rendered via client component

  return (
    <div className="space-y-8">
      <div className="page-header">
        <div>
           <h1 className="page-title">Dynamic Orders & Due Stock</h1>
           <p className="page-description">Manage customer orders, track pending deliveries, and record stock owed to customers</p>
        </div>
      </div>

      {/* Tabs: Dynamic Order vs Customer Due */}
      <SimpleTabs
         tabs={[
             {
               key: "customer_due",
               label: (<><Package className="mr-2 h-4 w-4" /> Create Entry</>),
               card: {
                 title: "Create Due Stock Entry",
                 description: "Record stock owed BY store TO customer with product or invoice level tracking",
                 icon: <Package className="h-5 w-5" />,
               },
             },
             {
               key: "customer_records",
               label: (<><Package className="mr-2 h-4 w-4" /> All Records</>),
               card: {
                 title: "Due Stock Records",
                 description: "View records, confirm deliveries, track history, allocate products",
                 icon: <Package className="h-5 w-5" />,
               },
             },
             {
               key: "warehouse",
               label: (<><Warehouse className="mr-2 h-4 w-4" /> Track Dynamic Orders</>),
               href: "/dashboard/dynamic-orders-track",
               card: {
                 title: "Track Dynamic Orders",
                 description: "Place warehouse orders, track receipts, and validate quantities",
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
        defaultActive={defaultActive}
        initialMode={initialMode as any}
      >
        {/* Due Stock to Customer - Create Entry */}
        <div className="space-y-6">
          <CustomerDueStockPOSForm products={products || []} customers={customers || []} userId={user.id} />
        </div>

        {/* Due Stock to Customer - Enhanced Records Page */}
        <div className="space-y-6">
          <DueStockCustomersRecordsPage
            data={customerDueStock || []}
            isManager={["admin", "manager"].includes(profile?.role || "")}
            highlightId={highlightParam || undefined}
          />
        </div>

        {/* Warehouse Orders Section - Stock coming INTO store */}
        <div className="space-y-6">
          <div className="action-bar">
            <p className="text-sm text-slate-500">Manage warehouse orders from placement to stock receipt with validation</p>
            <Button asChild>
              <Link href="/dashboard/dynamic-orders-track">
                <Plus className="mr-2 h-4 w-4" /> Track All Orders
              </Link>
            </Button>
          </div>
        </div>

        {/* Warehouse Due/Shortage Section */}
        <div className="space-y-8">
          {/* Header */}
          <div className="flex items-start justify-between">
            <div>
              <h3 className="text-xl font-bold text-slate-900">Warehouse Due Management</h3>
              <p className="text-slate-600 mt-1">Record and track shortages/damages with recovery status</p>
            </div>
          </div>

          {/* Two Column Layout */}
          <div className="grid grid-cols-1 xl:grid-cols-5 gap-8">
            {/* Left Column - Create Entry (3/5 width) */}
            <div className="xl:col-span-3">
              <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                    <Package className="h-5 w-5 text-blue-600" />
                  </div>
                  <div>
                    <h4 className="font-semibold text-slate-900">Create Entry</h4>
                    <p className="text-sm text-slate-600">Record shortages or damages with warehouse details</p>
                  </div>
                </div>
                <WarehouseDueComprehensiveForm products={products || []} userId={user.id} />
              </div>
            </div>

            {/* Right Column - Records Table (2/5 width) */}
            <div className="xl:col-span-2">
              <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
                    <Warehouse className="h-5 w-5 text-green-600" />
                  </div>
                  <div>
                    <h4 className="font-semibold text-slate-900">Due Records</h4>
                    <p className="text-sm text-slate-600">
                      View shortages and damages with recovery tracking
                      {warehouseDueError && <span className="text-red-600 ml-1">• Error loading data</span>}
                    </p>
                  </div>
                </div>
                <WarehouseDueComprehensiveTable data={warehouseDue || []} isManager={true} />
              </div>
            </div>
          </div>
        </div>
      </SimpleTabs>

      {/* Alert if overdue items (Customer Due) */}
      {overdueItems > 0 && (
        <Link
          href={firstOverdueId ? `/dashboard/due-stock?tab=customer_records&highlight=${firstOverdueId}` : "#"}
          className="block rounded-lg border-l-4 border-l-red-600 bg-red-50 p-4 transition hover:bg-red-100"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
            <div>
              <h3 className="font-semibold text-red-900">Overdue Deliveries</h3>
              <p className="text-sm text-red-700 mt-1">
                You have {overdueItems} overdue due stock items with a total value of ₹
                {overdueAmount.toLocaleString(undefined, { maximumFractionDigits: 2 })}. Tap to view and prioritize these deliveries.
              </p>
            </div>
          </div>
        </Link>
      )}
    </div>
  )
}
