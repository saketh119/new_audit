"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { formatINR } from "@/lib/currency"
import { toast } from "sonner"
import { format } from "date-fns"
import { CheckCircle2, AlertCircle, Loader2 } from "lucide-react"
import { IndianRupee } from "@/components/ui/rupee-icon"

interface StaffUsagePaymentModalProps {
  staffUsageId: string
  staffUsageIds?: string[]
  isOpen: boolean
  onClose: () => void
  staffUsageData?: {
    staff_name?: string
    total_value?: number
    advance_amount?: number
    total_paid_amount?: number
    final_bill_amount?: number
  }
  onSuccess?: () => void
}

export function StaffUsagePaymentModal({
  staffUsageId,
  staffUsageIds,
  isOpen,
  onClose,
  staffUsageData,
  onSuccess,
}: StaffUsagePaymentModalProps) {
  const [paymentAmount, setPaymentAmount] = useState("")
  const [paymentDate, setPaymentDate] = useState(format(new Date(), "yyyy-MM-dd"))
  const [paymentMode, setPaymentMode] = useState<"cash" | "upi" | "card" | "bank_transfer" | "salary_deduction" | "other">("cash")
  const [referenceNumber, setReferenceNumber] = useState("")
  const [notes, setNotes] = useState("")
  const [isLoading, setIsLoading] = useState(false)

  // Reset form when modal opens or staffUsageId changes
  useEffect(() => {
    if (isOpen) {
      setPaymentAmount("")
      setPaymentDate(format(new Date(), "yyyy-MM-dd"))
      setPaymentMode("cash")
      setReferenceNumber("")
      setNotes("")
    }
  }, [isOpen, staffUsageId])

  const finalBillAmount = staffUsageData?.final_bill_amount || staffUsageData?.total_value || 0
  const totalPaidAmount = staffUsageData?.total_paid_amount || 0
  const remainingDue = Math.max(0, finalBillAmount - totalPaidAmount)
  const amount = parseFloat(paymentAmount) || 0
  const newTotalPaid = totalPaidAmount + amount
  const newRemainingDue = Math.max(0, finalBillAmount - newTotalPaid)
  const isFullPayment = newRemainingDue === 0 && amount > 0

  const handleSubmit = async () => {
    if (amount <= 0) {
      toast.error("Enter a valid payment amount")
      return
    }

    if (amount > remainingDue) {
      toast.error(`Payment cannot exceed due amount (${formatINR(remainingDue)})`)
      return
    }

    setIsLoading(true)
    try {
      const response = await fetch(`/api/staff-usage/${staffUsageId}/payment`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount_paid: amount,
          payment_date: paymentDate,
          payment_mode: paymentMode,
          reference_number: referenceNumber,
          notes,
          item_ids: staffUsageIds || [staffUsageId],
        }),
      })

      if (!response.ok) {
        const error = await response.json()
        console.error("Payment error:", error)
        throw new Error(error.message || error.error || "Failed to record payment")
      }

      const result = await response.json()
      toast.success(
        isFullPayment
          ? "Payment recorded - Account marked as complete!"
          : `Payment of ${formatINR(amount)} recorded successfully`
      )
      onSuccess?.()
      onClose()
    } catch (error: any) {
      console.error("Payment submission error:", error)
      toast.error(error.message || "Failed to record payment")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <IndianRupee className="h-5 w-5 text-green-600" style={{ transform: 'scaleX(-1)' }} />
            Record Payment
          </DialogTitle>
          <DialogDescription>{staffUsageData?.staff_name || "Staff"}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Bill Summary */}
          <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 rounded-lg border">
            <div>
              <p className="text-xs text-slate-600">Final Bill Amount</p>
              <p className="text-lg font-bold text-slate-900">{formatINR(finalBillAmount)}</p>
            </div>
            <div>
              <p className="text-xs text-slate-600">Already Paid</p>
              <p className="text-lg font-bold text-slate-900">{formatINR(totalPaidAmount)}</p>
            </div>
            <div className="border-t pt-2">
              <p className="text-xs text-slate-600">Remaining Due</p>
              <p className="text-lg font-bold text-amber-600">{formatINR(remainingDue)}</p>
            </div>
            {isFullPayment && (
              <div className="border-t pt-2 flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-green-600" />
                <span className="text-sm font-semibold text-green-600">Full Payment</span>
              </div>
            )}
          </div>

          {/* Payment Form */}
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="amount" className="text-sm font-medium">
                  Payment Amount *
                </Label>
                <Input
                  id="amount"
                  type="number"
                  min="0"
                  max={remainingDue}
                  step="1"
                  placeholder="0"
                  value={paymentAmount}
                  onChange={(e) => setPaymentAmount(e.target.value)}
                  onWheel={(e) => e.currentTarget.blur()}
                  className="h-10"
                />
                <p className="text-xs text-slate-500">Max: {formatINR(remainingDue)}</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="date" className="text-sm font-medium">
                  Payment Date *
                </Label>
                <Input
                  id="date"
                  type="date"
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  className="h-10"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="mode" className="text-sm font-medium">
                  Payment Mode
                </Label>
                <Select value={paymentMode} onValueChange={(value: any) => setPaymentMode(value)}>
                  <SelectTrigger className="h-10">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="cash">Cash</SelectItem>
                    <SelectItem value="upi">UPI</SelectItem>
                    <SelectItem value="card">Card</SelectItem>
                    <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
                    <SelectItem value="salary_deduction">Salary Deduction</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="reference" className="text-sm font-medium">
                  Reference Number (Optional)
                </Label>
                <Input
                  id="reference"
                  placeholder="Txn ID, check #, etc"
                  value={referenceNumber}
                  onChange={(e) => setReferenceNumber(e.target.value)}
                  className="h-10"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="notes" className="text-sm font-medium">
                Notes (Optional)
              </Label>
              <Textarea
                id="notes"
                placeholder="Any additional notes..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={2}
                className="text-sm"
              />
            </div>
          </div>

          {/* New Totals Preview */}
          {amount > 0 && (
            <div className="p-3 bg-emerald-50 rounded-lg border border-emerald-200">
              <p className="text-xs text-slate-600 mb-2">After this payment:</p>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-slate-600">Total Paid</p>
                  <p className="text-sm font-bold text-slate-900">{formatINR(newTotalPaid)}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-600">Remaining Due</p>
                  <p className={`text-sm font-bold ${newRemainingDue > 0 ? "text-amber-600" : "text-green-600"}`}>
                    {formatINR(newRemainingDue)}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isLoading}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={isLoading || amount <= 0} className="bg-emerald-600 hover:bg-emerald-700">
            {isLoading ? "Recording..." : `Record Payment of ${formatINR(amount)}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
