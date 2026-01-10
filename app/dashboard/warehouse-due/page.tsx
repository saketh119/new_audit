import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Plus } from "lucide-react"
import Link from "next/link"
import { WarehouseDispatchTable } from "@/components/warehouse-dispatch-table"
import { WarehouseDispatchForm } from "@/components/warehouse-dispatch-form"

export default async function WarehouseDuePage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    redirect("/auth/login")
  }
  const { data: products } = await supabase.from("products").select("*").order("name")
  const { data: dispatches } = await supabase
    .from("warehouse_dispatch")
    .select(`
      *,
      warehouse_dispatch_items (*, products (*))
    `)
    .order("created_at", { ascending: false })

  return (
    <div className="space-y-8">
      <div className="page-header">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="page-title">Warehouse Due</h1>
            <p className="page-description">Give products to warehouse, track returns, and bill sold items</p>
          </div>
          <Button asChild>
            <Link href="#dispatch-form">
              <Plus className="mr-2 h-4 w-4" />
              New Dispatch
            </Link>
          </Button>
        </div>
      </div>

      <div id="dispatch-form">
        <WarehouseDispatchForm products={products || []} />
      </div>

      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="text-base font-medium text-slate-800">Warehouse Dispatches</CardTitle>
          <CardDescription className="text-sm">Manage given products, returns, and amounts</CardDescription>
        </CardHeader>
        <CardContent>
          <WarehouseDispatchTable data={dispatches || []} />
        </CardContent>
      </Card>
    </div>
  )
}
