import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Plus } from "lucide-react"
import Link from "next/link"
import { WarehouseDueTable } from "@/components/warehouse-due-table"

export default async function WarehouseDuePage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    redirect("/auth/login")
  }

  const { data: warehouseDue, error } = await supabase
    .from("warehouse_due")
    .select(
      `
      *,
      products (
        id,
        name,
        category,
        unit
      )
    `,
    )
    .order("expected_date", { ascending: true })

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Warehouse Due</h1>
          <p className="text-slate-600 mt-1">Track expected warehouse deliveries</p>
        </div>
        <Button asChild>
          <Link href="/dashboard/warehouse-due/new">
            <Plus className="mr-2 h-4 w-4" />
            Add Expected Delivery
          </Link>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Expected Deliveries</CardTitle>
          <CardDescription>View and manage warehouse due items</CardDescription>
        </CardHeader>
        <CardContent>
          {error ? (
            <div className="rounded-md bg-red-50 p-4 text-sm text-red-800">Error loading data: {error.message}</div>
          ) : (
            <WarehouseDueTable data={warehouseDue || []} />
          )}
        </CardContent>
      </Card>
    </div>
  )
}
