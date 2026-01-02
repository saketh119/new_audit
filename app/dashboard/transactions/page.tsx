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
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-slate-900">Transaction Records</h1>
        <p className="text-slate-600 mt-1">View all inventory transactions</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Transaction History</CardTitle>
          <CardDescription>Recent inventory movements and adjustments</CardDescription>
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
