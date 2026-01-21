import { createClient } from "@/lib/supabase/server"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Users, Calendar, TrendingUp, Plus } from "lucide-react"
import { IndianRupee } from "@/components/ui/rupee-icon"
import { formatINR } from "@/lib/currency"
import Link from "next/link"

export default async function SalaryDashboard() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return <div>Please login to continue</div>
  }

  // Get user profile
  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single()

  const isManager = profile?.role === "admin" || profile?.role === "manager"

  // Fetch stats
  const { data: staff } = await supabase
    .from("staff")
    .select("*")
    .eq("is_active", true)

  const { data: currentMonthSalaries } = await supabase
    .from("salary_transactions")
    .select("net_salary")
    .eq("month", new Date().getMonth() + 1)
    .eq("year", new Date().getFullYear())

  const { data: pendingAdvances } = await supabase
    .from("salary_advances")
    .select("remaining_amount")
    .in("repayment_status", ["pending", "partial"])

  const totalStaff = staff?.length || 0
  const totalMonthlySalary = staff?.reduce((sum, s) => sum + s.monthly_salary, 0) || 0
  const totalPaidThisMonth = currentMonthSalaries?.reduce((sum, s) => sum + s.net_salary, 0) || 0
  const totalPendingAdvances = pendingAdvances?.reduce((sum, a) => sum + a.remaining_amount, 0) || 0

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Salary Management</h1>
        <p className="text-slate-600 mt-1">Manage staff, process salaries, leaves, and advances</p>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-slate-600">Total Active Staff</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between">
              <div className="text-2xl font-bold">{totalStaff}</div>
              <Users className="h-8 w-8 text-blue-500" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-slate-600">Monthly Salary Budget</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between">
              <div className="text-2xl font-bold">{formatINR(totalMonthlySalary)}</div>
              <IndianRupee className="h-8 w-8 text-green-500" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-slate-600">Paid This Month</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between">
              <div className="text-2xl font-bold">{formatINR(totalPaidThisMonth)}</div>
              <Calendar className="h-8 w-8 text-purple-500" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-slate-600">Pending Advances</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between">
              <div className="text-2xl font-bold">{formatINR(totalPendingAdvances)}</div>
              <TrendingUp className="h-8 w-8 text-amber-500" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle>Quick Actions</CardTitle>
          <CardDescription>Common salary management tasks</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
            <Link href="/dashboard/salary/staff">
              <Button variant="outline" className="w-full h-auto py-6 flex flex-col gap-2">
                <Users className="h-6 w-6" />
                <span>Manage Staff</span>
              </Button>
            </Link>

            {isManager && (
              <>
                <Link href="/dashboard/salary/process">
                  <Button variant="outline" className="w-full h-auto py-6 flex flex-col gap-2">
                    <IndianRupee className="h-6 w-6" />
                    <span>Process Salary</span>
                  </Button>
                </Link>

                <Link href="/dashboard/salary/staff/new">
                  <Button variant="outline" className="w-full h-auto py-6 flex flex-col gap-2">
                    <Plus className="h-6 w-6" />
                    <span>Add Staff</span>
                  </Button>
                </Link>
              </>
            )}

            <Link href="/dashboard/salary/transactions">
              <Button variant="outline" className="w-full h-auto py-6 flex flex-col gap-2">
                <Calendar className="h-6 w-6" />
                <span>View Records</span>
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
