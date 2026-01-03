import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { FileDown, Save, TrendingUp, TrendingDown, AlertTriangle } from "lucide-react"
import Link from "next/link"
import { AuditResultTable } from "@/components/audit-result-table"
import { FinancialSummaryCards } from "@/components/financial-summary-cards"
import { formatINR } from "@/lib/currency"

export const revalidate = 0 // Always fetch fresh data for audit

export default async function AuditDashboardPage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    redirect("/auth/login")
  }

  // Get today's date
  const today = new Date().toISOString().split("T")[0]

  // Calculate audit
  const { data: auditResults, error: auditError } = await supabase.rpc("calculate_audit_result", {
    p_audit_date: today,
  })

  // Get financial summary
  const { data: financialSummary, error: financialError } = await supabase.rpc("get_financial_summary", {
    p_audit_date: today,
  })

  const summary = financialSummary?.[0] || null

  // Calculate totals
  const totals = auditResults?.reduce(
    (acc: any, item: any) => ({
      systemQty: acc.systemQty + (item.system_qty || 0),
      systemValue: acc.systemValue + (item.system_value || 0),
      physicalQty: acc.physicalQty + (item.total_physical_qty || 0),
      physicalValue: acc.physicalValue + (item.total_physical_value || 0),
      shortageCount: acc.shortageCount + (item.variance_type === "shortage" ? 1 : 0),
      excessCount: acc.excessCount + (item.variance_type === "excess" ? 1 : 0),
      matchCount: acc.matchCount + (item.variance_type === "match" ? 1 : 0),
    }),
    {
      systemQty: 0,
      systemValue: 0,
      physicalQty: 0,
      physicalValue: 0,
      shortageCount: 0,
      excessCount: 0,
      matchCount: 0,
    }
  )

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Audit Dashboard</h1>
          <p className="text-slate-600 mt-1">System vs Physical Stock Reconciliation</p>
          <p className="text-sm text-slate-500 mt-1">Audit Date: {new Date(today).toLocaleDateString()}</p>
        </div>
        <div className="flex gap-2">
          <Link href="/dashboard/audit/history">
            <Button variant="outline">
              <TrendingUp className="mr-2 h-4 w-4" />
              View History
            </Button>
          </Link>
          <Link href="/dashboard/audit/save">
            <Button>
              <Save className="mr-2 h-4 w-4" />
              Save Audit
            </Button>
          </Link>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Total Products</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{auditResults?.length || 0}</div>
            <div className="mt-2 flex gap-2 text-xs">
              <span className="text-green-600">✓ {totals?.matchCount || 0} Match</span>
              <span className="text-orange-600">↓ {totals?.shortageCount || 0} Short</span>
              <span className="text-blue-600">↑ {totals?.excessCount || 0} Excess</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">System Stock</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totals?.systemQty?.toFixed(2) || 0}</div>
            <div className="text-sm text-slate-600 mt-1">
              Value: {formatINR(totals?.systemValue || 0)}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Physical Stock</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totals?.physicalQty?.toFixed(2) || 0}</div>
            <div className="text-sm text-slate-600 mt-1">
              Value: {formatINR(totals?.physicalValue || 0)}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Variance</CardTitle>
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${(totals?.systemValue - totals?.physicalValue) > 0 ? 'text-orange-600' : 'text-green-600'}`}>
              {formatINR(Math.abs(totals?.systemValue - totals?.physicalValue || 0))}
            </div>
            <div className="text-sm text-slate-600 mt-1">
              {(totals?.systemValue - totals?.physicalValue) > 0 ? 'Shortage' : 'Excess'}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Financial Summary */}
      {summary && <FinancialSummaryCards summary={summary} />}

      {/* Audit Results Table */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Audit Results</CardTitle>
              <CardDescription>Product-wise stock reconciliation</CardDescription>
            </div>
            <Button variant="outline" size="sm">
              <FileDown className="mr-2 h-4 w-4" />
              Export
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {auditError ? (
            <div className="rounded-md bg-red-50 p-4 text-sm text-red-800">
              Error loading audit data: {auditError.message}
            </div>
          ) : (
            <AuditResultTable data={auditResults || []} />
          )}
        </CardContent>
      </Card>
    </div>
  )
}
