import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Plus, ChevronLeft } from "lucide-react"
import Link from "next/link"
import { DynamicOrdersComprehensiveTable } from "@/components/dynamic-orders-comprehensive-table"

export default async function DynamicOrdersStandalonePage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    redirect("/auth/login")
  }

  // Fetch dynamic orders with products
  const { data: dynamicOrders, error } = await supabase
    .from("vw_dynamic_orders_detail")
    .select("*")
    .order("order_date", { ascending: false })
    .order("created_at", { ascending: false })

  return (
    <div className="space-y-8">
      <div className="page-header">
        <div className="flex items-center gap-3 mb-4">
          <Link href="/dashboard/due-stock" className="inline-flex items-center gap-1.5 text-sm text-blue-600 hover:text-blue-700 font-medium">
            <ChevronLeft className="h-4 w-4" />
            Back to Due Stock
          </Link>
        </div>
        <div className="flex items-start justify-between">
          <div>
            <h1 className="page-title">Track Dynamic Orders</h1>
            <p className="page-description">Track warehouse orders from placement to stock receipt with validation</p>
          </div>
          <Button asChild>
            <Link href="/dashboard/dynamic-orders-track/new">
              <Plus className="mr-2 h-4 w-4" />
              Create Order
            </Link>
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="text-base font-medium text-slate-800">Dynamic Order Records</CardTitle>
          <CardDescription className="text-sm">View, track, and manage warehouse orders from placement to receipt</CardDescription>
        </CardHeader>
        <CardContent>
          {error ? (
            <div className="rounded-md bg-red-50 p-4 text-sm text-red-800">Error loading data: {error.message}</div>
          ) : (
            <DynamicOrdersComprehensiveTable data={dynamicOrders || []} />
          )}
        </CardContent>
      </Card>
    </div>
  )
}
