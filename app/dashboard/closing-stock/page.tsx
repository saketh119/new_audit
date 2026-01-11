import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Plus } from "lucide-react"
import Link from "next/link"
import { ClosingStockTable } from "@/components/closing-stock-table"

export default async function ClosingStockPage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    redirect("/auth/login")
  }

  const { data: closingStock, error } = await supabase
    .from("closing_stock")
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
    .order("closing_date", { ascending: false })

  return (
    <div className="space-y-8">
      <div className="page-header">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="page-title">Closing Stock</h1>
            <p className="page-description">Record daily closing stock counts</p>
          </div>
          <Button asChild>
            <Link href="/dashboard/closing-stock/new">
              <Plus className="mr-2 h-4 w-4" />
              Record Closing Stock
            </Link>
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="text-base font-medium text-slate-800">Closing Stock Records</CardTitle>
          <CardDescription className="text-sm">View historical closing stock entries</CardDescription>
        </CardHeader>
        <CardContent>
          {error ? (
            <div className="rounded-md bg-red-50 p-4 text-sm text-red-800">Error loading data: {error.message}</div>
          ) : (
            <ClosingStockTable data={closingStock || []} />
          )}
        </CardContent>
      </Card>
    </div>
  )
}
