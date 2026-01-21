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
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { AlertCircle } from "lucide-react"
import { IndianRupee } from "@/components/ui/rupee-icon"
import { formatINR } from "@/lib/currency"

interface PaymentUpdateDialogProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: (previousPaid: number, currentPayment: number) => Promise<void>
  totalValue: number
  amountPaid: number
  dueAmount: number
}

export function PaymentUpdateDialog({
  isOpen,
  onClose,
  onConfirm,
  totalValue,
  amountPaid,
  dueAmount,
}: PaymentUpdateDialogProps) {
  const [currentPayment, setCurrentPayment] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Calculate projected totals
  const projectedPaid = amountPaid + (parseFloat(currentPayment) || 0)
  const projectedDue = totalValue - projectedPaid
  const isFullyPaid = projectedDue <= 0

  useEffect(() => {
    if (isOpen) {
      setCurrentPayment("")
      setError(null)
    }
  }, [isOpen])

  const handleConfirm = async () => {
    const payment = parseFloat(currentPayment)

    if (!currentPayment.trim()) {
      setError("Please enter a payment amount")
      return
    }

    if (isNaN(payment) || payment <= 0) {
      setError("Please enter a valid payment amount")
      return
    }

    if (amountPaid + payment > totalValue) {
      setError(`Payment exceeds total value. Maximum allowed: ${formatINR(totalValue - amountPaid)}`)
      return
    }

    setLoading(true)
    setError(null)
    try {
      await onConfirm(amountPaid, payment)
      setCurrentPayment("")
      onClose()
    } catch (err: any) {
      setError(err.message || "Error updating payment")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[550px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <IndianRupee className="h-5 w-5 text-emerald-600" />
            Update Payment
          </DialogTitle>
          <DialogDescription>
            Record additional payment and update outstanding balance
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Summary Cards */}
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="text-xs text-slate-600 mb-1">Total Value</div>
              <div className="text-lg font-bold text-slate-900">{formatINR(totalValue)}</div>
            </div>
            <div className="rounded-lg border border-blue-200 bg-blue-50 p-3">
              <div className="text-xs text-blue-600 mb-1">Previously Paid</div>
              <div className="text-lg font-bold text-blue-900">{formatINR(amountPaid)}</div>
            </div>
            <div className="rounded-lg border border-orange-200 bg-orange-50 p-3">
              <div className="text-xs text-orange-600 mb-1">Due Amount</div>
              <div className="text-lg font-bold text-orange-900">{formatINR(dueAmount)}</div>
            </div>
          </div>

          {/* Current Payment Input */}
          <div className="space-y-2">
            <Label htmlFor="current-payment" className="text-slate-700 font-semibold">
              Payment Amount <span className="text-red-500">*</span>
            </Label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-600 font-semibold">₹</span>
              <Input
                id="current-payment"
                type="number"
                placeholder="0.00"
                value={currentPayment}
                onChange={(e) => {
                  setCurrentPayment(e.target.value)
                  setError(null)
                }}
                disabled={loading}
                className="pl-7 font-mono text-right"
                min="0"
                step="0.01"
                max={totalValue - amountPaid}
                autoFocus
              />
            </div>
            <p className="text-xs text-slate-500">
              Max available: {formatINR(totalValue - amountPaid)}
            </p>
            {error && (
              <p className="text-sm text-red-600 flex items-center gap-1">
                <span className="text-red-500">•</span> {error}
              </p>
            )}
          </div>

          {/* Projected Summary */}
          <div className="rounded-lg border-2 border-slate-200 bg-slate-50 p-3 space-y-2">
            <p className="text-xs text-slate-600 font-semibold">After This Payment:</p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className="text-xs text-slate-600">Total Paid</p>
                <p className="text-lg font-bold text-blue-600">{formatINR(projectedPaid)}</p>
              </div>
              <div>
                <p className="text-xs text-slate-600">Remaining Due</p>
                <p className={`text-lg font-bold ${isFullyPaid ? "text-green-600" : "text-orange-600"}`}>
                  {formatINR(Math.max(0, projectedDue))}
                </p>
              </div>
            </div>
            {isFullyPaid && (
              <div className="rounded bg-green-50 border border-green-200 p-2 flex gap-2">
                <AlertCircle className="h-4 w-4 text-green-600 flex-shrink-0 mt-0.5" />
                <p className="text-xs text-green-700 font-semibold">
                  ✓ Payment will be fully settled. Status will be marked as closed.
                </p>
              </div>
            )}
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button
            onClick={handleConfirm}
            disabled={loading || !currentPayment.trim()}
            className="bg-emerald-600 hover:bg-emerald-700"
          >
            {loading ? "Processing..." : "Update Payment"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
