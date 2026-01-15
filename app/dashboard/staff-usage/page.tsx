import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Plus } from "lucide-react"
import Link from "next/link"
import { StaffUsageTable } from "@/components/staff-usage-table"

export default async function StaffUsagePage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    redirect("/auth/login")
  }

  // Get user profile to check role
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single()

  const { data: staffUsage, error } = await supabase
    .from("staff_usage")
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

  // Calculate summary values
  const totalValue = staffUsage?.reduce((sum, item) => sum + (item.total_value || 0), 0) || 0
  const approvedValue = staffUsage?.filter(item => item.status === 'approved').reduce((sum, item) => sum + (item.total_value || 0), 0) || 0
  const rejectedValue = staffUsage?.filter(item => item.status === 'rejected').reduce((sum, item) => sum + (item.total_value || 0), 0) || 0
  const pendingValue = staffUsage?.filter(item => item.status === 'pending').reduce((sum, item) => sum + (item.total_value || 0), 0) || 0

  return (
    <div className="space-y-8">
      <div className="page-header">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="page-title">Staff Usage</h1>
            <p className="page-description">Track and approve staff product usage</p>
          </div>
          <Button asChild>
            <Link href="/dashboard/staff-usage/new">
              <Plus className="mr-2 h-4 w-4" />
              New Usage Request
            </Link>
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-3">
            <CardDescription>Total Staff Usage</CardDescription>
            <CardTitle className="text-2xl font-bold text-slate-900">
              ₹{totalValue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardDescription>Approved Value</CardDescription>
            <CardTitle className="text-2xl font-bold text-green-600">
              ₹{approvedValue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardDescription>Pending Value</CardDescription>
            <CardTitle className="text-2xl font-bold text-yellow-600">
              ₹{pendingValue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardDescription>Rejected Value</CardDescription>
            <CardTitle className="text-2xl font-bold text-red-600">
              ₹{rejectedValue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="text-base font-medium text-slate-800">Staff Usage Records</CardTitle>
          <CardDescription className="text-sm">View and manage staff product usage requests</CardDescription>
        </CardHeader>
        <CardContent>
          {error ? (
            <div className="rounded-md bg-red-50 p-4 text-sm text-red-800">Error loading data: {error.message}</div>
          ) : (
            <StaffUsageTable data={staffUsage || []} currentUserId={user.id} userRole={profile?.role || "staff"} />
          )}
        </CardContent>
      </Card>
    </div>
  )
}
