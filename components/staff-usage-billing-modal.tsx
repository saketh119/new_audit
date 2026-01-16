"use client"

import { useState } from "react"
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
import { Badge } from "@/components/ui/badge"
import { FileText, Wallet, Loader2 } from "lucide-react"
import { formatINR } from "@/lib/currency"
import { toast } from "sonner"

interface BillingModalProps {
  staffUsageId: string
  isOpen: boolean
  onClose: () => void
  staffUsageData?: any
  onSuccess?: () => void
}

export function StaffUsageBillingModal({
  staffUsageId,
  isOpen,
  onClose,
  staffUsageData,
  onSuccess,
}: BillingModalProps) {
  const [billingType, setBillingType] = useState<"paid" | "salary_deduction" | null>(null)
  const [invoiceNumber, setInvoiceNumber] = useState("")
  const [isLoading, setIsLoading] = useState(false)

  const finalBill = staffUsageData?.final_bill_amount || staffUsageData?.total_value || 0

  const handleSubmit = async () => {
    if (!billingType) {
      toast.error("Please select a billing option")
      return
    }

    if (billingType === "paid" && !invoiceNumber.trim()) {
      toast.error("Please enter invoice number")
      return
    }

    setIsLoading(true)
    try {
      const response = await fetch(`/api/staff-usage/${staffUsageId}/billing`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          billing_status: billingType === "paid" ? "billed" : "deducted",
          invoice_number: billingType === "paid" ? invoiceNumber : null,
          billed_at: new Date().toISOString(),
        }),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.message || "Failed to update billing")
      }

      toast.success(
        billingType === "paid" 
          ? `Billed successfully - Invoice: ${invoiceNumber}`
          : "Marked for salary deduction"
      )
      
      setBillingType(null)
      setInvoiceNumber("")
      onSuccess?.()
      onClose()
    } catch (error: any) {
      toast.error(error.message || "Failed to update billing")
    } finally {
      setIsLoading(false)
    }
  }

  const handleReset = () => {
    setBillingType(null)
    setInvoiceNumber("")
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Mark as Billed</DialogTitle>
          <DialogDescription>
            {staffUsageData?.staff_name || "Staff"}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Bill Amount Display */}
          <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
            <div className="flex justify-between items-center">
              <span className="text-sm text-slate-600">Final Bill Amount:</span>
              <span className="text-lg font-bold text-slate-900">{formatINR(finalBill)}</span>
            </div>
          </div>

          {/* Billing Options */}
          <div className="space-y-3">
            <Label className="text-sm font-medium">Select Billing Option</Label>
            
            <div className="space-y-2">
              {/* Option 1: Paid */}
              <button
                type="button"
                onClick={() => {
                  setBillingType("paid")
                  setInvoiceNumber("")
                }}
                className={`w-full p-4 border-2 rounded-lg text-left transition-all hover:border-blue-300 ${
                  billingType === "paid"
                    ? "border-blue-500 bg-blue-50"
                    : "border-slate-200 bg-white"
                }`}
              >
                <div className="flex items-start gap-3">
                  <FileText className={`h-5 w-5 mt-0.5 ${billingType === "paid" ? "text-blue-600" : "text-slate-400"}`} />
                  <div className="flex-1">
                    <p className="font-medium text-slate-900">Paid</p>
                    <p className="text-xs text-slate-600">Staff has paid the bill amount</p>
                    
                    {billingType === "paid" && (
                      <div className="mt-3 space-y-2">
                        <Label htmlFor="invoice" className="text-xs">
                          Invoice Number *
                        </Label>
                        <Input
                          id="invoice"
                          placeholder="INV-2024-001"
                          value={invoiceNumber}
                          onChange={(e) => setInvoiceNumber(e.target.value)}
                          className="h-9 text-sm"
                          onClick={(e) => e.stopPropagation()}
                        />
                      </div>
                    )}
                  </div>
                </div>
              </button>

              {/* Option 2: Salary Deduction */}
              <button
                type="button"
                onClick={() => {
                  setBillingType("salary_deduction")
                  setInvoiceNumber("")
                }}
                className={`w-full p-4 border-2 rounded-lg text-left transition-all hover:border-green-300 ${
                  billingType === "salary_deduction"
                    ? "border-green-500 bg-green-50"
                    : "border-slate-200 bg-white"
                }`}
              >
                <div className="flex items-start gap-3">
                  <Wallet className={`h-5 w-5 mt-0.5 ${billingType === "salary_deduction" ? "text-green-600" : "text-slate-400"}`} />
                  <div className="flex-1">
                    <p className="font-medium text-slate-900">Deduct from Salary</p>
                    <p className="text-xs text-slate-600">Amount will be deducted from staff salary</p>
                    
                    {billingType === "salary_deduction" && (
                      <Badge className="bg-green-600 text-white text-xs mt-2">
                        Will be deducted in next salary cycle
                      </Badge>
                    )}
                  </div>
                </div>
              </button>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isLoading}>
            Cancel
          </Button>
          {billingType && (
            <Button variant="outline" onClick={handleReset} disabled={isLoading}>
              Reset
            </Button>
          )}
          <Button onClick={handleSubmit} disabled={isLoading || !billingType}>
            {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Mark as Billed
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
