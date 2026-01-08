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
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Warehouse Due</h1>
          <p className="text-slate-600 mt-1">Give products to warehouse, track returns, and bill sold items</p>
        </div>
        <Button asChild>
          <Link href="#dispatch-form">
            <Plus className="mr-2 h-4 w-4" />
            New Dispatch
          </Link>
        </Button>
      </div>

      <div id="dispatch-form">
        <WarehouseDispatchForm products={products || []} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Warehouse Dispatches</CardTitle>
          <CardDescription>Manage given products, returns, and amounts</CardDescription>
        </CardHeader>
        <CardContent>
          <WarehouseDispatchTable data={dispatches || []} />
        </CardContent>
      </Card>
    </div>
  )
}
