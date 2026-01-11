import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Plus } from "lucide-react"
import Link from "next/link"
import { BillsTable } from "@/components/bills-table"

export const revalidate = 30 // Revalidate every 30 seconds

export default async function BillsPage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    redirect("/auth/login")
  }

  const { data: bills, error } = await supabase.from("bills").select("*").order("bill_date", { ascending: false })

  return (
    <div className="space-y-8">
      <div className="page-header">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="page-title">Bills</h1>
            <p className="page-description">Manage and edit supplier bills</p>
          </div>
          <Button asChild>
            <Link href="/dashboard/bills/new">
              <Plus className="mr-2 h-4 w-4" />
              Create Bill
            </Link>
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="text-base font-medium text-slate-800">Bill Records</CardTitle>
          <CardDescription className="text-sm">View and manage all bills</CardDescription>
        </CardHeader>
        <CardContent>
          {error ? (
            <div className="rounded-md bg-red-50 p-4 text-sm text-red-800">Error loading data: {error.message}</div>
          ) : (
            <BillsTable data={bills || []} />
          )}
        </CardContent>
      </Card>
    </div>
  )
}
