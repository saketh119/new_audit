"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { TrendingUp, TrendingDown, Package, AlertCircle } from "lucide-react"
import { IndianRupee } from "@/components/ui/rupee-icon"
import type { FinancialSummary } from "@/lib/types"
import { formatINR } from "@/lib/currency"

interface FinancialSummaryCardsProps {
  summary: FinancialSummary
}

export function FinancialSummaryCards({ summary }: FinancialSummaryCardsProps) {
  const cards = [
    {
      title: "Receivable (Unbilled)",
      value: summary.total_receivable,
      icon: IndianRupee,
      color: "text-blue-600",
      bgColor: "bg-blue-100",
      description: "Stock given without billing",
    },
    {
      title: "Expense (Staff Usage)",
      value: summary.total_expense,
      icon: Package,
      color: "text-purple-600",
      bgColor: "bg-purple-100",
      description: "Staff consumption & usage",
    },
    {
      title: "Loss (Expired/Damaged)",
      value: summary.total_loss,
      icon: AlertCircle,
      color: "text-red-600",
      bgColor: "bg-red-100",
      description: "Confirmed losses & damages",
    },
    {
      title: "In Transit (Courier)",
      value: summary.total_in_transit,
      icon: TrendingUp,
      color: "text-orange-600",
      bgColor: "bg-orange-100",
      description: "Stock in delivery",
    },
  ]

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold text-slate-800">Financial Impact Analysis</h3>
      
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon
          return (
            <Card key={card.title}>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-slate-600">{card.title}</CardTitle>
                <div className={`rounded-lg p-2 ${card.bgColor}`}>
                  <Icon className={`h-4 w-4 ${card.color}`} />
                </div>
              </CardHeader>
              <CardContent>
                <div className={`text-2xl font-medium ${card.color}`}>
                  {formatINR(card.value || 0)}
                </div>
                <p className="text-xs text-slate-400 mt-1">{card.description}</p>
              </CardContent>
            </Card>
          )
        })}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card className="border-red-100 bg-red-50/50">
          <CardHeader>
            <CardTitle className="text-base font-semibold flex items-center gap-2 text-red-600">
              <TrendingDown className="h-5 w-5" />
              Net Shortage
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-medium text-red-600">
              {formatINR(summary.net_shortage_value || 0)}
            </div>
            <p className="text-sm text-red-500 mt-1">Stock below system records</p>
          </CardContent>
        </Card>

        <Card className="border-blue-100 bg-blue-50/50">
          <CardHeader>
            <CardTitle className="text-base font-semibold flex items-center gap-2 text-blue-600">
              <TrendingUp className="h-5 w-5" />
              Net Excess
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-medium text-blue-600">
              {formatINR(summary.net_excess_value || 0)}
            </div>
            <p className="text-sm text-blue-500 mt-1">Stock above system records</p>
          </CardContent>
        </Card>
      </div>

      <Card className={summary.net_impact < 0 ? "border-red-200" : "border-emerald-200"}>
        <CardHeader>
          <CardTitle className="text-lg font-semibold text-slate-800">Net Financial Impact</CardTitle>
        </CardHeader>
        <CardContent>
          <div
            className={`text-4xl font-medium ${
              summary.net_impact < 0 ? "text-red-600" : "text-emerald-600"
            }`}
          >
            {summary.net_impact < 0 ? "-" : "+"}{formatINR(Math.abs(summary.net_impact || 0))}
          </div>
          <p className="text-sm text-slate-500 mt-2">
            {summary.net_impact < 0 ? "Total Loss" : "Total Gain"} from all stock movements
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
