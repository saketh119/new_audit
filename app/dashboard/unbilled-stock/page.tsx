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
    .order("created_at", { ascending: false })

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Unbilled Stock</h1>
          <p className="text-slate-600 mt-1">Track stock received but not yet billed</p>
        </div>
        <Button asChild>
          <Link href="/dashboard/unbilled-stock/new">
            <Plus className="mr-2 h-4 w-4" />
            Add Unbilled Stock
          </Link>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Unbilled Stock Records</CardTitle>
          <CardDescription>View and manage all unbilled stock entries</CardDescription>
        </CardHeader>
        <CardContent>
          {error ? (
            <div className="rounded-md bg-red-50 p-4 text-sm text-red-800">Error loading data: {error.message}</div>
          ) : (
            <UnbilledStockTable data={unbilledStock || []} />
          )}
        </CardContent>
      </Card>
    </div>
  )
}
