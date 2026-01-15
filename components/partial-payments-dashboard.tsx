"use client"

import { useEffect, useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { formatINR, formatINRCompact } from "@/lib/currency"
import { TrendingUp, AlertCircle, Loader2, Package, Warehouse, Users, ChevronDown, ChevronUp } from "lucide-react"
import { PaymentDetailsModal } from "@/components/payment-details-modal"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"

interface PaymentRecord {
  id: string
  type: "unbilled_stock" | "customer_due_stock" | "dynamic_order"
  customer_name?: string
  customer_id?: string
  customer_mobile?: string
  amount_paid?: number
  invoice_number?: string
  invoice_date?: string
  dispatch_date?: string
  payment_date?: string
  store_name?: string
  warehouse_name?: string
  reason?: string
  status?: string
  remaining_amount?: number
  total_value?: number
  created_at?: string
}

interface PartialPaymentsSummary {
  unbilled_payments: PaymentRecord[]
  customer_due_payments: PaymentRecord[]
  dynamic_order_payments: PaymentRecord[]
  totals: {
    unbilled_total: number
    customer_due_total: number
    dynamic_order_total: number
    total_advance_amount: number
  }
}

export function PartialPaymentsDashboard() {
  const [data, setData] = useState<PartialPaymentsSummary | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [expandedCard, setExpandedCard] = useState<"unbilled" | "dynamic" | "customer-due" | null>(null)

  useEffect(() => {
    const fetchData = async () => {
      try {
        setIsLoading(true)
        const response = await fetch("/api/partial-payments")
        if (!response.ok) {
          throw new Error("Failed to fetch partial payments")
        }
        const result = await response.json()
        setData(result.data)
      } catch (err) {
        console.error("Error fetching partial payments:", err)
        setError(err instanceof Error ? err.message : "An error occurred")
      } finally {
        setIsLoading(false)
      }
    }

    fetchData()
  }, [])

  if (isLoading) {
    return (
      <Card className="border-l-4 border-l-emerald-400">
        <CardHeader className="pb-4">
          <CardTitle className="text-lg font-bold text-slate-800 flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-emerald-600" />
            Advance & Partial Payments
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center h-40">
            <Loader2 className="h-6 w-6 animate-spin text-emerald-400" />
          </div>
        </CardContent>
      </Card>
    )
  }

  if (error || !data) {
    return (
      <Card className="border-l-4 border-l-red-400">
        <CardHeader className="pb-4">
          <CardTitle className="text-lg font-bold text-slate-800 flex items-center gap-2">
            <AlertCircle className="h-5 w-5 text-red-600" />
            Advance & Partial Payments
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-red-600">Error loading payment data</p>
        </CardContent>
      </Card>
    )
  }

  const hasPayments =
    data.totals.total_advance_amount > 0 ||
    data.unbilled_payments.length > 0 ||
    data.customer_due_payments.length > 0 ||
    data.dynamic_order_payments.length > 0

  const PaymentTable = ({ payments, type }: { payments: PaymentRecord[]; type: string }) => {
    if (payments.length === 0) {
      return (
        <div className="text-center py-12">
          <p className="text-slate-500">No {type} records found</p>
        </div>
      )
    }

    return (
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b-2 border-slate-200 bg-slate-50">
              <th className="px-4 py-3 text-left font-semibold text-slate-700">Customer</th>
              <th className="px-4 py-3 text-left font-semibold text-slate-700">Reference</th>
              <th className="px-4 py-3 text-left font-semibold text-slate-700">Date</th>
              <th className="px-4 py-3 text-right font-semibold text-slate-700">Amount</th>
              <th className="px-4 py-3 text-right font-semibold text-slate-700">Remaining</th>
              <th className="px-4 py-3 text-center font-semibold text-slate-700">Status</th>
              <th className="px-4 py-3 text-center font-semibold text-slate-700">Details</th>
            </tr>
          </thead>
          <tbody>
            {payments.map((payment, idx) => (
              <tr 
                key={payment.id}
                className={`border-b border-slate-100 hover:bg-slate-50 transition-colors ${
                  idx % 2 === 0 ? "bg-white" : "bg-slate-50/50"
                }`}
              >
                <td className="px-4 py-3">
                  <div className="flex flex-col gap-1">
                    <p className="font-medium text-slate-900">{payment.customer_name || "—"}</p>
                    {payment.customer_mobile && (
                      <p className="text-xs text-slate-500">{payment.customer_mobile}</p>
                    )}
                  </div>
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-col gap-1">
                    {payment.invoice_number && (
                      <p className="font-mono text-xs font-semibold text-slate-700">
                        {payment.invoice_number}
                      </p>
                    )}
                    {payment.store_name && (
                      <p className="text-xs text-slate-500">{payment.store_name}</p>
                    )}
                    {payment.warehouse_name && (
                      <p className="text-xs text-slate-500">{payment.warehouse_name}</p>
                    )}
                  </div>
                </td>
                <td className="px-4 py-3 text-slate-600 text-xs">
                  {payment.payment_date ? new Date(payment.payment_date).toLocaleDateString() : "—"}
                </td>
                <td className="px-4 py-3 text-right">
                  <p className="font-bold text-emerald-600">
                    {formatINR(payment.amount_paid || 0)}
                  </p>
                </td>
                <td className="px-4 py-3 text-right">
                  {payment.remaining_amount && payment.remaining_amount > 0 ? (
                    <p className="font-semibold text-amber-600">
                      {formatINR(payment.remaining_amount)}
                    </p>
                  ) : (
                    <Badge className="bg-green-100 text-green-800 border-green-300">Paid</Badge>
                  )}
                </td>
                <td className="px-4 py-3 text-center">
                  {payment.status ? (
                    <Badge 
                      variant="outline"
                      className={`text-xs font-semibold ${
                        payment.status.toLowerCase().includes("pending")
                          ? "bg-yellow-50 text-yellow-800 border-yellow-300"
                          : payment.status.toLowerCase().includes("fulfilled")
                          ? "bg-green-50 text-green-800 border-green-300"
                          : "bg-blue-50 text-blue-800 border-blue-300"
                      }`}
                    >
                      {payment.status}
                    </Badge>
                  ) : (
                    "—"
                  )}
                </td>
                <td className="px-4 py-3 text-center">
                  <PaymentDetailsModal payment={payment} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )
  }

  return (
    <Card className="border-l-4 border-l-emerald-400 overflow-hidden">
      <CardHeader className="pb-6 bg-linear-to-r from-slate-50 to-slate-100">
        <div className="flex items-start justify-between gap-4 mb-6">
          <div className="flex-1">
            <CardTitle className="text-xl font-bold text-slate-900 flex items-center gap-3 mb-2">
              <div className="p-2 bg-emerald-100 rounded-lg">
                <TrendingUp className="h-5 w-5 text-emerald-600" />
              </div>
              Advance & Partial Payments
            </CardTitle>
            <CardDescription className="text-sm text-slate-600">
              Click on any card below to view payment details
            </CardDescription>
          </div>
          {data.totals.total_advance_amount > 0 && (
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="text-right">
                    <p className="text-xs font-semibold text-slate-500 uppercase tracking-widest mb-1">
                      Total Advance Amount
                    </p>
                    <p className="text-2xl font-bold text-emerald-600">
                      {formatINRCompact(data.totals.total_advance_amount)}
                    </p>
                  </div>
                </TooltipTrigger>
                <TooltipContent>
                  <p>Sum of all advance/partial payments</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )}
        </div>

        {/* Summary Cards - Clickable */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {/* Unbilled Stock Card */}
          <button
            onClick={() =>
              setExpandedCard(expandedCard === "unbilled" ? null : "unbilled")
            }
            className="p-4 bg-white rounded-lg border-2 border-blue-200 hover:shadow-lg hover:border-blue-400 transition-all text-left cursor-pointer"
          >
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs font-semibold text-blue-600 uppercase tracking-wider">
                Unbilled Stock
              </p>
              {expandedCard === "unbilled" ? (
                <ChevronUp className="h-5 w-5 text-blue-600" />
              ) : (
                <ChevronDown className="h-5 w-5 text-blue-400" />
              )}
            </div>
            <p className="text-2xl font-bold text-blue-900 mb-2">
              {formatINRCompact(data.totals.unbilled_total)}
            </p>
            <p className="text-xs text-blue-600">{data.unbilled_payments.length} records</p>
          </button>

          {/* Dynamic Orders Card */}
          <button
            onClick={() =>
              setExpandedCard(expandedCard === "dynamic" ? null : "dynamic")
            }
            className="p-4 bg-white rounded-lg border-2 border-purple-200 hover:shadow-lg hover:border-purple-400 transition-all text-left cursor-pointer"
          >
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs font-semibold text-purple-600 uppercase tracking-wider">
                Dynamic Orders
              </p>
              {expandedCard === "dynamic" ? (
                <ChevronUp className="h-5 w-5 text-purple-600" />
              ) : (
                <ChevronDown className="h-5 w-5 text-purple-400" />
              )}
            </div>
            <p className="text-2xl font-bold text-purple-900 mb-2">
              {formatINRCompact(data.totals.dynamic_order_total)}
            </p>
            <p className="text-xs text-purple-600">{data.dynamic_order_payments.length} orders</p>
          </button>

          {/* Customer Due Card */}
          <button
            onClick={() =>
              setExpandedCard(expandedCard === "customer-due" ? null : "customer-due")
            }
            className="p-4 bg-white rounded-lg border-2 border-amber-200 hover:shadow-lg hover:border-amber-400 transition-all text-left cursor-pointer"
          >
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs font-semibold text-amber-600 uppercase tracking-wider">
                Customer Due
              </p>
              {expandedCard === "customer-due" ? (
                <ChevronUp className="h-5 w-5 text-amber-600" />
              ) : (
                <ChevronDown className="h-5 w-5 text-amber-400" />
              )}
            </div>
            <p className="text-2xl font-bold text-amber-900 mb-2">
              {formatINRCompact(data.totals.customer_due_total)}
            </p>
            <p className="text-xs text-amber-600">{data.customer_due_payments.length} records</p>
          </button>
        </div>
      </CardHeader>

      <CardContent className="pt-0">
        {!hasPayments ? (
          <div className="text-center py-12 bg-slate-50 rounded-lg border-2 border-dashed border-slate-300">
            <TrendingUp className="h-12 w-12 text-slate-300 mx-auto mb-4" />
            <p className="text-slate-600 font-medium">No advance or partial payments recorded yet</p>
            <p className="text-sm text-slate-500 mt-1">Payments will appear here as they are recorded</p>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Unbilled Stock Dropdown */}
            {expandedCard === "unbilled" && data.unbilled_payments.length > 0 && (
              <div className="border-t border-slate-200 pt-4 animate-in fade-in slide-in-from-top-2 duration-300">
                <h3 className="font-semibold text-slate-900 mb-4 flex items-center gap-2 text-sm uppercase tracking-wider">
                  <Package className="h-4 w-4 text-blue-600" />
                  Unbilled Stock Payments
                </h3>
                <PaymentTable payments={data.unbilled_payments} type="unbilled stock" />
              </div>
            )}

            {/* Dynamic Orders Dropdown */}
            {expandedCard === "dynamic" && data.dynamic_order_payments.length > 0 && (
              <div className="border-t border-slate-200 pt-4 animate-in fade-in slide-in-from-top-2 duration-300">
                <h3 className="font-semibold text-slate-900 mb-4 flex items-center gap-2 text-sm uppercase tracking-wider">
                  <Warehouse className="h-4 w-4 text-purple-600" />
                  Dynamic Order Payments
                </h3>
                <PaymentTable payments={data.dynamic_order_payments} type="dynamic order" />
              </div>
            )}

            {/* Customer Due Dropdown */}
            {expandedCard === "customer-due" && data.customer_due_payments.length > 0 && (
              <div className="border-t border-slate-200 pt-4 animate-in fade-in slide-in-from-top-2 duration-300">
                <h3 className="font-semibold text-slate-900 mb-4 flex items-center gap-2 text-sm uppercase tracking-wider">
                  <Users className="h-4 w-4 text-amber-600" />
                  Customer Due Stock Payments
                </h3>
                <PaymentTable payments={data.customer_due_payments} type="customer due" />
              </div>
            )}

            {/* Empty state for expanded card */}
            {expandedCard && ((expandedCard === "unbilled" && data.unbilled_payments.length === 0) ||
              (expandedCard === "dynamic" && data.dynamic_order_payments.length === 0) ||
              (expandedCard === "customer-due" && data.customer_due_payments.length === 0)) && (
              <div className="border-t border-slate-200 pt-4 text-center py-8">
                <p className="text-slate-500">No payments found for this category</p>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
