"use client"

import { useState, useEffect } from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { AlertCircle, Package, FileText, Calendar, User, Phone, CheckCircle, X } from "lucide-react"
import { IndianRupee } from "@/components/ui/rupee-icon"
import { formatINR } from "@/lib/currency"
import { format } from "date-fns"
import { PaymentUpdateDialog } from "@/components/payment-update-dialog"
import { supabase } from "@/lib/supabase/client"
import type { UnbilledStock } from "@/lib/types"

interface BilledRecordViewDialogProps {
  isOpen: boolean
  onClose: () => void
  record: (UnbilledStock & { products?: { id: string; name: string; category: string | null; unit: string } }) | null
  onUpdate?: () => void
}

export function BilledRecordViewDialog({
  isOpen,
  onClose,
  record,
  onUpdate,
}: BilledRecordViewDialogProps) {
  const [paymentUpdateOpen, setPaymentUpdateOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [localRecord, setLocalRecord] = useState(record)

  useEffect(() => {
    setLocalRecord(record)
  }, [record])

  if (!localRecord) return null

  const handlePaymentUpdate = async (previousPaid: number, currentPayment: number) => {
    setLoading(true)
    try {
      const newAmountPaid = previousPaid + currentPayment
      const newDueAmount = Math.max(0, localRecord.total_value - newAmountPaid)
      const isFullyPaid = newDueAmount === 0

      const { error } = await supabase
        .from("unbilled_stock")
        .update({
          amount_paid: newAmountPaid,
          due_amount: newDueAmount,
          settlement_status: isFullyPaid ? "fully_settled" : "partial_settled",
          settlement_date: isFullyPaid ? new Date().toISOString() : localRecord.settlement_date,
          status: isFullyPaid ? "closed" : "billed",
          updated_at: new Date().toISOString(),
        })
        .eq("id", localRecord.id)

      if (error) throw error

      // Update local record
      setLocalRecord({
        ...localRecord,
        amount_paid: newAmountPaid,
        due_amount: newDueAmount,
        settlement_status: isFullyPaid ? "fully_settled" : "partial_settled",
        status: isFullyPaid ? "closed" : "billed",
      })

      setPaymentUpdateOpen(false)
      if (onUpdate) onUpdate()
    } catch (error) {
      console.error("Error updating payment:", error)
      throw error
    } finally {
      setLoading(false)
    }
  }

  const isFullySettled = localRecord.settlement_status === "fully_settled" || localRecord.due_amount === 0
  const isPartiallyPaid = (localRecord.amount_paid || 0) > 0 && (localRecord.due_amount || 0) > 0

  return (
    <>
      <Dialog open={isOpen} onOpenChange={onClose}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Package className="h-5 w-5 text-blue-600" />
              Billed Record Details
            </DialogTitle>
            <DialogDescription>
              View and manage billed stock record
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {/* Header Info */}
            <div className="grid md:grid-cols-2 gap-3 p-3 rounded-lg bg-slate-50 border border-slate-200">
              <div>
                <p className="text-xs text-slate-600 mb-1 flex items-center gap-1">
                  <User className="h-3 w-3" /> Customer
                </p>
                <p className="font-semibold text-slate-900">{localRecord.customer_name || "Walk-in"}</p>
                {localRecord.customer_mobile && (
                  <p className="text-xs text-slate-600 flex items-center gap-1">
                    <Phone className="h-3 w-3" /> {localRecord.customer_mobile}
                  </p>
                )}
              </div>
              <div>
                <p className="text-xs text-slate-600 mb-1 flex items-center gap-1">
                  <Calendar className="h-3 w-3" /> Date
                </p>
                <p className="font-semibold text-slate-900">
                  {format(new Date(localRecord.received_date), "MMM dd, yyyy")}
                </p>
                {localRecord.billing_reference && (
                  <p className="text-xs text-blue-600 font-mono">Invoice: {localRecord.billing_reference}</p>
                )}
              </div>
            </div>

            {/* Status and Settlement Info */}
            <div className="grid md:grid-cols-3 gap-2">
              <div className="rounded-lg border border-slate-200 bg-white p-3">
                <p className="text-xs text-slate-600 mb-1">Status</p>
                <Badge className={`${
                  localRecord.status === "closed" 
                    ? "bg-blue-100 text-blue-800 border-blue-300" 
                    : "bg-green-100 text-green-800 border-green-300"
                }`} variant="secondary">
                  {localRecord.status}
                </Badge>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-3">
                <p className="text-xs text-slate-600 mb-1">Settlement</p>
                <Badge className={`${
                  isFullySettled
                    ? "bg-green-100 text-green-800 border-green-300"
                    : "bg-yellow-100 text-yellow-800 border-yellow-300"
                }`} variant="secondary">
                  {localRecord.settlement_status || "pending"}
                </Badge>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-3">
                <p className="text-xs text-slate-600 mb-1">Payment Mode</p>
                <p className="font-semibold text-slate-900 text-sm capitalize">
                  {localRecord.payment_mode || "—"}
                </p>
              </div>
            </div>

            {/* Tabs for Products and Payment */}
            <Tabs defaultValue="products" className="w-full">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="products">Products</TabsTrigger>
                <TabsTrigger value="payment">Payment</TabsTrigger>
              </TabsList>

              <TabsContent value="products" className="space-y-3 mt-4">
                <div className="rounded-lg border border-slate-200 overflow-hidden">
                  <div className="bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-700 flex items-center gap-2">
                    <Package className="h-4 w-4" /> Product Details
                  </div>
                  <div className="p-3 space-y-2">
                    <div className="flex justify-between items-start pb-2 border-b border-slate-200">
                      <div>
                        <p className="font-semibold text-slate-900">{localRecord.products?.name || "Item"}</p>
                        {localRecord.products?.category && (
                          <p className="text-xs text-slate-600">{localRecord.products.category}</p>
                        )}
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-slate-900">
                          {localRecord.quantity} {localRecord.products?.unit || ""}
                        </p>
                        <p className="text-xs text-slate-600">Unit: {formatINR(localRecord.cost_price)}</p>
                      </div>
                    </div>
                    <div className="flex justify-between items-center pt-2">
                      <span className="text-slate-700">Total Value:</span>
                      <span className="font-bold text-lg text-blue-700">{formatINR(localRecord.total_value)}</span>
                    </div>
                  </div>
                </div>

                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 flex gap-2">
                  <AlertCircle className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5" />
                  <div className="text-sm">
                    <p className="font-semibold text-amber-900">Note:</p>
                    <p className="text-xs text-amber-800 mt-1">
                      {localRecord.notes || "No additional notes provided"}
                    </p>
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="payment" className="space-y-3 mt-4">
                <div className="grid md:grid-cols-2 gap-3">
                  <div className="rounded-lg border border-blue-200 bg-blue-50 p-3">
                    <p className="text-xs text-blue-600 mb-1 flex items-center gap-1">
                      <IndianRupee className="h-3 w-3" /> Amount Paid
                    </p>
                    <p className="text-2xl font-bold text-blue-900">
                      {formatINR(localRecord.amount_paid || 0)}
                    </p>
                  </div>
                  <div className="rounded-lg border border-orange-200 bg-orange-50 p-3">
                    <p className="text-xs text-orange-600 mb-1 flex items-center gap-1">
                      <IndianRupee className="h-3 w-3" /> Due Amount
                    </p>
                    <p className={`text-2xl font-bold ${isFullySettled ? "text-green-600" : "text-orange-900"}`}>
                      {formatINR(localRecord.due_amount || 0)}
                    </p>
                  </div>
                </div>

                {/* Settlement Summary */}
                <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-2">
                  <p className="font-semibold text-slate-900 flex items-center gap-2">
                    <FileText className="h-4 w-4 text-slate-600" /> Settlement Summary
                  </p>
                  <div className="space-y-1 text-sm">
                    <div className="flex justify-between">
                      <span className="text-slate-600">Total Value:</span>
                      <span className="font-semibold text-slate-900">{formatINR(localRecord.total_value)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">Amount Paid:</span>
                      <span className="font-semibold text-blue-600">{formatINR(localRecord.amount_paid || 0)}</span>
                    </div>
                    <div className="border-t border-slate-200 pt-1 mt-1">
                      <div className="flex justify-between">
                        <span className="font-semibold text-slate-900">Remaining Due:</span>
                        <span className={`font-bold text-lg ${isFullySettled ? "text-green-600" : "text-orange-600"}`}>
                          {formatINR(localRecord.due_amount || 0)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {isFullySettled && (
                    <div className="rounded bg-green-50 border border-green-200 p-2 flex gap-2 mt-2">
                      <CheckCircle className="h-4 w-4 text-green-600 flex-shrink-0 mt-0.5" />
                      <p className="text-xs text-green-700 font-semibold">
                        ✓ Payment fully settled. No pending amount.
                      </p>
                    </div>
                  )}

                  {isPartiallyPaid && (
                    <div className="rounded bg-yellow-50 border border-yellow-200 p-2 flex gap-2 mt-2">
                      <AlertCircle className="h-4 w-4 text-yellow-600 flex-shrink-0 mt-0.5" />
                      <p className="text-xs text-yellow-700 font-semibold">
                        ⚠ Partial payment received. Outstanding balance pending.
                      </p>
                    </div>
                  )}
                </div>

                {/* Payment Update Button */}
                {!isFullySettled && (
                  <Button
                    onClick={() => setPaymentUpdateOpen(true)}
                    className="w-full bg-emerald-600 hover:bg-emerald-700"
                  >
                    <IndianRupee className="h-4 w-4 mr-2" />
                    Update Payment
                  </Button>
                )}
              </TabsContent>
            </Tabs>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={onClose}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Payment Update Dialog */}
      <PaymentUpdateDialog
        isOpen={paymentUpdateOpen}
        onClose={() => setPaymentUpdateOpen(false)}
        onConfirm={handlePaymentUpdate}
        totalValue={localRecord.total_value}
        amountPaid={localRecord.amount_paid || 0}
        dueAmount={localRecord.due_amount || 0}
      />
    </>
  )
}
