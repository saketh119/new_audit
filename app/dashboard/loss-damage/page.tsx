import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Plus, Shield, AlertTriangle } from "lucide-react"
import Link from "next/link"
import { formatINR } from "@/lib/currency"
import { Badge } from "@/components/ui/badge"

export const revalidate = 30

export default async function LossDamagePage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    redirect("/auth/login")
  }

  // Check user role
  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single()

  const userRole = profile?.role || "staff"
  const hasPermission = ["admin", "manager", "owner"].includes(userRole)

  const { data: entries, error } = await supabase
    .from("expired_damaged_stock")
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
    .order("reported_date", { ascending: false })

  // Calculate totals
  const totalLossValue = entries?.reduce((sum, item) => sum + (item.total_loss_value || 0), 0) || 0
  const totalMRPValue = entries?.reduce((sum, item) => sum + (item.mrp_value || 0), 0) || 0

  return (
    <div className="space-y-8">
      <div className="page-header">
        <div className="action-bar">
          <div>
            <h1 className="page-title flex items-center gap-2">
              <AlertTriangle className="h-6 w-6 text-red-600" />
              Loss / Theft / Damage
            </h1>
            <p className="page-description">Track confirmed losses with CCTV or physical proof</p>
            {!hasPermission && (
              <p className="text-sm text-red-600 mt-2 flex items-center gap-2">
                <Shield className="h-4 w-4" />
                Manager/Owner access only - Staff cannot enter or edit
              </p>
            )}
          </div>
          {hasPermission && (
            <Link href="/dashboard/loss-damage/new">
              <Button className="bg-red-600 hover:bg-red-700">
                <Plus className="mr-2 h-4 w-4" />
                New Loss Entry
              </Button>
            </Link>
          )}
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="indicator-card indicator-card-neutral">
          <CardContent className="pt-4">
            <p className="metric-label">Total Entries</p>
            <p className="metric-value text-slate-900">{entries?.length || 0}</p>
          </CardContent>
        </Card>

        <Card className="indicator-card indicator-card-negative">
          <CardContent className="pt-4">
            <p className="metric-label">Total Loss Value (DP)</p>
            <p className="metric-value text-red-700">{formatINR(totalLossValue)}</p>
          </CardContent>
        </Card>

        <Card className="indicator-card indicator-card-negative">
          <CardContent className="pt-4">
            <p className="metric-label">MRP Value Lost</p>
            <p className="metric-value text-red-700">{formatINR(totalMRPValue)}</p>
          </CardContent>
        </Card>
      </div>

      {/* Entries Table */}
      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="text-base font-medium text-slate-800">Loss/Damage Records</CardTitle>
          <CardDescription className="text-sm">
            Confirmed entries with CCTV or physical proof - Manager/Owner only
          </CardDescription>
        </CardHeader>
        <CardContent>
          {error && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-800 text-sm">
              Error loading entries: {error.message}
            </div>
          )}

          {!entries || entries.length === 0 ? (
            <div className="text-center py-12">
              <AlertTriangle className="mx-auto h-10 w-10 text-slate-300" />
              <h3 className="mt-4 text-base font-medium text-slate-900">No loss/damage entries</h3>
              <p className="text-sm text-slate-500 mt-1">
                {hasPermission 
                  ? "Click 'New Loss Entry' to record a confirmed loss or damage."
                  : "Only managers can add loss/damage entries."}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="enterprise-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Product</th>
                    <th>Loss Type</th>
                    <th>Quantity</th>
                    <th>Loss Value</th>
                    <th>Proof</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {entries.map((entry: any) => (
                    <tr key={entry.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 text-sm">
                        {new Date(entry.discovery_date).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-3">
                        <div>
                          <p className="text-sm font-normal text-slate-700">{entry.products?.name}</p>
                          <p className="text-xs text-slate-400">{entry.products?.product_code}</p>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="outline" className="bg-red-50 text-red-700 border-red-200">
                          {entry.loss_type === "theft" && "Theft"}
                          {entry.loss_type === "damage" && "Damage"}
                          {entry.loss_type === "missing" && "Missing"}
                          {entry.loss_type === "expired" && "Expired"}
                          {!["theft", "damage", "missing", "expired"].includes(entry.loss_type) && entry.loss_type}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-sm font-medium text-red-600">
                        {entry.quantity_lost} {entry.products?.unit}
                      </td>
                      <td className="px-4 py-3 text-sm font-medium text-red-600">
                        {formatINR(entry.total_loss_value)}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {entry.proof_type === "cctv" && "CCTV"}
                        {entry.proof_type === "physical_inspection" && "Physical"}
                        {entry.proof_type === "inventory_count" && "Inventory"}
                        {!["cctv", "physical_inspection", "inventory_count"].includes(entry.proof_type) && entry.proof_type}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200">
                          {entry.status}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Info Section */}
      {!hasPermission && (
        <Card className="border-red-200 bg-red-50">
          <CardContent className="p-6">
            <div className="flex items-start gap-3">
              <Shield className="h-5 w-5 text-red-600 mt-0.5" />
              <div>
                <h3 className="font-semibold text-red-900">Access Restricted</h3>
                <p className="text-sm text-red-800 mt-1">
                  Loss/Damage entries require Manager or Owner privileges. Only authorized personnel can
                  enter or modify these records for security and accountability purposes.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
