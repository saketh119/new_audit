"use client"

import { useState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Eye, X, Calendar, User, Briefcase, Phone, Hash } from "lucide-react"
import { IndianRupee } from "@/components/ui/rupee-icon"
import { formatINR } from "@/lib/currency"
import { format } from "date-fns"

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

interface PaymentDetailsModalProps {
  payment: PaymentRecord
}

export function PaymentDetailsModal({ payment }: PaymentDetailsModalProps) {
  const [open, setOpen] = useState(false)

  const getTypeLabel = () => {
    switch (payment.type) {
      case "unbilled_stock":
        return "Unbilled Stock"
      case "customer_due_stock":
        return "Customer Due Stock"
      case "dynamic_order":
        return "Dynamic Order"
      default:
        return payment.type
    }
  }

  const getTypeColor = () => {
    switch (payment.type) {
      case "unbilled_stock":
        return "bg-blue-100 text-blue-800 border-blue-300"
      case "customer_due_stock":
        return "bg-amber-100 text-amber-800 border-amber-300"
      case "dynamic_order":
        return "bg-purple-100 text-purple-800 border-purple-300"
      default:
        return "bg-gray-100 text-gray-800 border-gray-300"
    }
  }

  const getStatusColor = () => {
    if (!payment.status) return "bg-gray-100 text-gray-800"
    const status = payment.status.toLowerCase()
    if (status.includes("pending")) return "bg-yellow-100 text-yellow-800 border-yellow-300"
    if (status.includes("fulfilled") || status.includes("completed")) return "bg-green-100 text-green-800 border-green-300"
    if (status.includes("partial")) return "bg-orange-100 text-orange-800 border-orange-300"
    return "bg-gray-100 text-gray-800 border-gray-300"
  }

  const paidAmount = payment.amount_paid || parseFloat(String(payment.total_value)) || 0
  const remainingAmount = payment.remaining_amount || 0

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => setOpen(true)}
        className="h-8 w-8 p-0 hover:bg-blue-100 hover:text-blue-600 transition-colors"
        title="View payment details"
      >
        <Eye className="h-4 w-4" />
      </Button>

      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader className="bg-linear-to-r from-slate-50 to-slate-100 -m-6 mb-4 p-6 rounded-t-lg border-b">
          <div className="flex items-center justify-between">
            <DialogTitle className="flex items-center gap-3 text-xl">
              <div className="p-2 bg-blue-100 rounded-lg">
                <Eye className="h-5 w-5 text-blue-600" />
              </div>
              <span>Payment Record Details</span>
            </DialogTitle>
            <Badge className={`${getTypeColor()} font-semibold border`}>{getTypeLabel()}</Badge>
          </div>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {/* Customer Information Section */}
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <h3 className="font-semibold text-slate-900 mb-4 flex items-center gap-2">
              <User className="h-4 w-4 text-blue-600" />
              Customer Information
            </h3>
            <div className="grid grid-cols-2 gap-4">
              <div className="rounded bg-white p-3 border border-slate-200">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">Customer Name</p>
                <p className="text-sm font-semibold text-slate-900">{payment.customer_name || "—"}</p>
              </div>
              <div className="rounded bg-white p-3 border border-slate-200">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2 flex items-center gap-1">
                  <Phone className="h-3 w-3" /> Phone
                </p>
                <p className="text-sm font-semibold text-slate-900">{payment.customer_mobile || "—"}</p>
              </div>
            </div>
          </div>

          {/* Reference Information Section */}
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <h3 className="font-semibold text-slate-900 mb-4 flex items-center gap-2">
              <Hash className="h-4 w-4 text-amber-600" />
              Reference Information
            </h3>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {payment.invoice_number && (
                <div className="rounded bg-white p-3 border border-slate-200">
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">Invoice Number</p>
                  <p className="text-sm font-mono font-semibold text-slate-900">{payment.invoice_number}</p>
                </div>
              )}
              {payment.store_name && (
                <div className="rounded bg-white p-3 border border-slate-200">
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">Store Name</p>
                  <p className="text-sm font-semibold text-slate-900">{payment.store_name}</p>
                </div>
              )}
              {payment.warehouse_name && (
                <div className="rounded bg-white p-3 border border-slate-200">
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">Warehouse/Order</p>
                  <p className="text-sm font-semibold text-slate-900">{payment.warehouse_name}</p>
                </div>
              )}
              {payment.reason && (
                <div className="rounded bg-white p-3 border border-slate-200">
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">Reason</p>
                  <p className="text-sm font-semibold text-slate-900 capitalize">{payment.reason.replace(/_/g, ' ')}</p>
                </div>
              )}
            </div>
          </div>

          {/* Payment Information Section */}
          <div className="rounded-lg border-l-4 border-l-emerald-400 border border-emerald-200 bg-emerald-50 p-4">
            <h3 className="font-semibold text-emerald-900 mb-4 flex items-center gap-2">
              <IndianRupee className="h-4 w-4 text-emerald-600" />
              Payment Information
            </h3>
            <div className="space-y-3">
              <div className="flex items-center justify-between rounded bg-white p-3 border border-emerald-200">
                <span className="text-sm font-semibold text-emerald-700">Amount Paid</span>
                <span className="text-lg font-bold text-emerald-900">{formatINR(paidAmount)}</span>
              </div>
              {remainingAmount > 0 && (
                <div className="flex items-center justify-between rounded bg-amber-50 p-3 border border-amber-200">
                  <span className="text-sm font-semibold text-amber-700">Remaining Amount</span>
                  <span className="text-lg font-bold text-amber-900">{formatINR(remainingAmount)}</span>
                </div>
              )}
              {remainingAmount === 0 && paidAmount > 0 && (
                <div className="flex items-center justify-between rounded bg-green-50 p-3 border border-green-200">
                  <span className="text-sm font-semibold text-green-700">Status</span>
                  <Badge className="bg-green-100 text-green-800 border-green-300 font-semibold">Fully Paid</Badge>
                </div>
              )}
            </div>
          </div>

          {/* Date Information Section */}
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <h3 className="font-semibold text-slate-900 mb-4 flex items-center gap-2">
              <Calendar className="h-4 w-4 text-purple-600" />
              Timeline
            </h3>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {payment.payment_date && (
                <div className="rounded bg-white p-3 border border-slate-200">
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">Payment Date</p>
                  <p className="text-sm font-semibold text-slate-900">
                    {format(new Date(payment.payment_date), "dd MMM yyyy")}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">{format(new Date(payment.payment_date), "EEEE")}</p>
                </div>
              )}
              {payment.invoice_date && (
                <div className="rounded bg-white p-3 border border-slate-200">
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">Invoice Date</p>
                  <p className="text-sm font-semibold text-slate-900">
                    {format(new Date(payment.invoice_date), "dd MMM yyyy")}
                  </p>
                </div>
              )}
              {payment.dispatch_date && (
                <div className="rounded bg-white p-3 border border-slate-200">
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">Dispatch Date</p>
                  <p className="text-sm font-semibold text-slate-900">
                    {format(new Date(payment.dispatch_date), "dd MMM yyyy")}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Status Section */}
          {payment.status && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-slate-900 flex items-center gap-2">
                  <Briefcase className="h-4 w-4 text-slate-600" />
                  Record Status
                </h3>
                <Badge className={`${getStatusColor()} font-semibold border`}>{payment.status}</Badge>
              </div>
            </div>
          )}

          {/* Summary Card */}
          <div className="rounded-lg bg-linear-to-r from-blue-50 to-purple-50 border-2 border-dashed border-blue-200 p-4">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-widest mb-2">Record Summary</p>
            <p className="text-sm text-slate-700">
              <span className="font-semibold text-slate-900">{payment.customer_name || 'Customer'}</span> has a {' '}
              <span className="font-semibold text-blue-600">{getTypeLabel()}</span> record with an advance/partial payment of{' '}
              <span className="font-bold text-emerald-600">{formatINR(paidAmount)}</span>
              {remainingAmount > 0 && (
                <>
                  {' '} and a remaining balance of{' '}
                  <span className="font-bold text-amber-600">{formatINR(remainingAmount)}</span>
                </>
              )}
              .
            </p>
          </div>
        </div>

        <div className="flex gap-2 justify-end pt-4 border-t">
          <Button variant="outline" onClick={() => setOpen(false)}>
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
