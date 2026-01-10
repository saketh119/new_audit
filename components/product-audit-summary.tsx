"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
// Using a minimal header type to avoid coupling to lib types
interface AuditHeaderLike {
  total_products?: number
  total_system_stock_qty?: number
  total_physical_stock_qty?: number
  total_system_value?: number
  total_physical_value?: number
  shortage_value?: number
  excess_value?: number
}
import { formatINR } from "@/lib/currency"

interface DashboardAuditStats {
  total_products: number
  zero_loss_items: number
  shortage_items: number
  excess_items: number
  total_shortage_value: number
  total_excess_value: number
}

interface ProductAuditSummaryProps {
  header: Partial<AuditHeaderLike> | null
  stats: DashboardAuditStats | null
}

export function ProductAuditSummary({ header, stats }: ProductAuditSummaryProps) {
  const totalProducts = stats?.total_products ?? header?.total_products ?? 0
  const matchCount = stats?.zero_loss_items ?? 0
  const shortageCount = stats?.shortage_items ?? 0
  const excessCount = stats?.excess_items ?? 0

  const systemQty = header?.total_system_stock_qty ?? 0
  const systemValue = header?.total_system_value ?? 0
  const physicalQty = header?.total_physical_stock_qty ?? 0
  const physicalValue = header?.total_physical_value ?? 0

  const varianceQty = Number((systemQty - physicalQty).toFixed(2))
  const isShortage = varianceQty > 0
  const isExcess = varianceQty < 0
  const varianceLabel = isShortage ? "Shortage" : isExcess ? "Excess" : "Match"
  const varianceValue = isShortage
    ? Math.abs(stats?.total_shortage_value ?? header?.shortage_value ?? 0)
    : isExcess
      ? Math.abs(stats?.total_excess_value ?? header?.excess_value ?? 0)
      : 0

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      <Card className="indicator-card-info">
        <CardHeader>
          <CardTitle className="metric-label">Total Products</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="metric-value">{totalProducts}</div>
          <div className="mt-2 text-xs">
            <span className="text-emerald-600">{matchCount} Match</span>{" "}
            <span className="text-red-600 ml-2">{shortageCount} Short</span>{" "}
            <span className="text-blue-600 ml-2">{excessCount} Excess</span>
          </div>
        </CardContent>
      </Card>

      <Card className="indicator-card-neutral">
        <CardHeader>
          <CardTitle className="metric-label">System Stock</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="metric-value">{systemQty.toFixed(2)}</div>
          <p className="text-xs text-slate-500 mt-1">Value: {formatINR(systemValue)}</p>
        </CardContent>
      </Card>

      <Card className="indicator-card-neutral">
        <CardHeader>
          <CardTitle className="metric-label">Physical Stock</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="metric-value">{physicalQty.toFixed(2)}</div>
          <p className="text-xs text-slate-500 mt-1">Value: {formatINR(physicalValue)}</p>
        </CardContent>
      </Card>

      <Card className={isShortage ? "indicator-card-negative" : isExcess ? "indicator-card-positive" : "indicator-card-neutral"}>
        <CardHeader>
          <CardTitle className="metric-label">Variance</CardTitle>
        </CardHeader>
        <CardContent>
          <div className={`metric-value ${isShortage ? "text-red-600" : isExcess ? "text-emerald-600" : ""}`}>
            {formatINR(Math.abs(varianceValue))}
          </div>
          <p className="text-xs text-slate-500 mt-1">{varianceLabel}</p>
        </CardContent>
      </Card>
    </div>
  )
}
