import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { TransactionsTable } from "@/components/transactions-table"

export const revalidate = 60 // Revalidate every 60 seconds

export default async function TransactionsPage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    redirect("/auth/login")
  }

  const { data: transactions, error } = await supabase
    .from("transactions")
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
    .order("transaction_date", { ascending: false })
    .limit(100)

  return (
    <div className="space-y-8">
      <div className="page-header">
        <div>
          <h1 className="page-title">Transaction Records</h1>
          <p className="page-description">View all inventory transactions</p>
        </div>
      </div>

      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="text-base font-medium text-slate-800">Transaction History</CardTitle>
          <CardDescription className="text-sm">Recent inventory movements and adjustments</CardDescription>
        </CardHeader>
        <CardContent>
          {error ? (
            <div className="rounded-md bg-red-50 p-4 text-sm text-red-800">Error loading data: {error.message}</div>
          ) : (
            <TransactionsTable data={transactions || []} />
          )}
        </CardContent>
      </Card>
    </div>
  )
}
