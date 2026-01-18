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

  // Fetch staff usage with products
  const { data: staffUsage, error } = await supabase
    .from("staff_usage")
    .select(`
      *,
      staff_usage_products (
        id,
        product_id,
        product_name,
        product_code,
        quantity_used,
        unit_price,
        total_value,
        pv_value,
        notes
      )
    `)
    .order("created_at", { ascending: false })

  // For backward compatibility, also fetch old records that might have product_id directly
  const { data: legacyRecords } = await supabase
    .from("staff_usage")
    .select(`
      *,
      products (
        id,
        name,
        category,
        unit
      )
    `)
    .not("product_id", "is", null)
    .order("created_at", { ascending: false })

  // Merge and transform data
  const allRecords = [
    ...(staffUsage || []).map(record => ({
      ...record,
      products: record.staff_usage_products?.length > 0
        ? record.staff_usage_products.map((p: any) => ({
            id: p.product_id,
            name: p.product_name,
            category: null,
            unit: null
          }))
        : []
    })),
    ...(legacyRecords || [])
  ]

  // Calculate summary values - use total_bill_amount for new records, total_value for old
  const totalValue = allRecords?.reduce((sum, item) => 
    sum + (item.total_bill_amount || item.total_value || 0), 0) || 0
  const approvedValue = allRecords?.filter(item => item.status === 'approved')
    .reduce((sum, item) => sum + (item.total_bill_amount || item.total_value || 0), 0) || 0
  const rejectedValue = allRecords?.filter(item => item.status === 'rejected')
    .reduce((sum, item) => sum + (item.total_bill_amount || item.total_value || 0), 0) || 0
  const pendingValue = allRecords?.filter(item => item.status === 'pending')
    .reduce((sum, item) => sum + (item.total_bill_amount || item.total_value || 0), 0) || 0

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
            <StaffUsageTable data={allRecords || []} currentUserId={user.id} userRole={profile?.role || "staff"} />
          )}
        </CardContent>
      </Card>
    </div>
  )
}
