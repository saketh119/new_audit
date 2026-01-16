import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Plus, RefreshCw, TrendingUp, TrendingDown } from "lucide-react"
import Link from "next/link"
import { formatINR } from "@/lib/currency"
import { DynamicAdjustmentsTable } from "@/components/dynamic-adjustments-table"

export const revalidate = 30

export default async function DynamicAdjustmentPage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    redirect("/auth/login")
  }

  const { data: adjustments, error } = await supabase
    .from("dynamic_billing_adjustment")
    .select(`
      *,
      products (
        id,
        name,
        category,
        unit,
        product_code
      )
    `)
    .order("adjustment_date", { ascending: false })

  // Calculate totals
  const totalIncrease = adjustments?.filter(a => a.adjustment_type === "increase")
    .reduce((sum, item) => sum + (item.adjustment_value || 0), 0) || 0
  const totalDecrease = adjustments?.filter(a => a.adjustment_type === "decrease")
    .reduce((sum, item) => sum + (item.adjustment_value || 0), 0) || 0

  return (
    <div className="space-y-8">
      <div className="page-header">
        <div className="action-bar">
          <div>
            <h1 className="page-title">Dynamic / Billing Adjustments</h1>
            <p className="page-description">Track stock adjustments and billing corrections</p>
          </div>
          <Link href="/dashboard/dynamic-adjustment/new">
            <Button className="bg-slate-900 hover:bg-slate-800">
              <Plus className="mr-2 h-4 w-4" />
              New Adjustment
            </Button>
          </Link>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="indicator-card-info">
          <CardHeader className="pb-3">
            <CardTitle className="metric-label">Total Adjustments</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="metric-value">{adjustments?.length || 0}</div>
          </CardContent>
        </Card>

        <Card className="indicator-card-positive">
          <CardHeader className="pb-3">
            <CardTitle className="metric-label flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-emerald-600" />
              Total Increase Value
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="metric-value text-emerald-700">+{formatINR(totalIncrease)}</div>
          </CardContent>
        </Card>

        <Card className="indicator-card-negative">
          <CardHeader className="pb-3">
            <CardTitle className="metric-label flex items-center gap-2">
              <TrendingDown className="h-4 w-4 text-red-600" />
              Total Decrease Value
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="metric-value text-red-700">-{formatINR(totalDecrease)}</div>
          </CardContent>
        </Card>
      </div>

      {/* Adjustments Table */}
      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="text-base font-medium text-slate-800">Adjustment Records</CardTitle>
          <CardDescription className="text-sm">
            All dynamic and billing adjustment entries
          </CardDescription>
        </CardHeader>
        <CardContent>
          {error && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-900">
              Error loading adjustments: {error.message}
            </div>
          )}

          {!adjustments || adjustments.length === 0 ? (
            <div className="text-center py-12">
              <RefreshCw className="mx-auto h-12 w-12 text-slate-400" />
              <h3 className="mt-4 text-lg font-semibold text-slate-900">No adjustment entries</h3>
              <p className="text-slate-600 mt-2">
                Click 'New Adjustment' to record a dynamic or billing adjustment.
              </p>
            </div>
          ) : (
            <DynamicAdjustmentsTable adjustments={adjustments} />
          )}
        </CardContent>
      </Card>
    </div>
  )
}
