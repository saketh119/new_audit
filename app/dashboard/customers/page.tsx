import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Plus, FileDown, Upload } from "lucide-react"
import Link from "next/link"
import { CustomersTable } from "@/components/customers-table"

export const revalidate = 30

export default async function CustomersPage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    redirect("/auth/login")
  }

  const { data: customers, error } = await supabase
    .from("customers")
    .select("*")
    .order("name")

  return (
    <div className="space-y-8">
      <div className="page-header">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="page-title">Customer Management</h1>
            <p className="page-description">Manage customers with credit limits and outstanding tracking</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm">
              <Upload className="mr-2 h-4 w-4" />
              Import CSV
            </Button>
            <Button variant="outline" size="sm">
              <FileDown className="mr-2 h-4 w-4" />
              Export
            </Button>
            <Button asChild>
              <Link href="/dashboard/customers/new">
                <Plus className="mr-2 h-4 w-4" />
                Add Customer
              </Link>
            </Button>
          </div>
        </div>
      </div>

      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="text-base font-medium text-slate-800">Customer List</CardTitle>
          <CardDescription className="text-sm">View and manage customer credit limits and outstanding</CardDescription>
        </CardHeader>
        <CardContent>
          {error ? (
            <div className="rounded-md bg-red-50 border border-red-200 p-4 text-sm text-red-800">
              Error loading customers: {error.message}
            </div>
          ) : (
            <CustomersTable data={customers || []} />
          )}
        </CardContent>
      </Card>
    </div>
  )
}
