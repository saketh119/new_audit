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
import { Badge } from "@/components/ui/badge"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { FileText, Wallet, Loader2, CheckCircle2, Package } from "lucide-react"
import { formatINR } from "@/lib/currency"
import { toast } from "sonner"
import { StaffUsageProductBilling } from "./staff-usage-product-billing"
import type { ProductBillingStatus } from "@/lib/types"

interface BillingModalProps {
  staffUsageId: string
  staffUsageIds?: string[] // All item IDs in the group for batch update
  isOpen: boolean
  onClose: () => void
  staffUsageData?: any
  onSuccess?: () => void
}

export function StaffUsageBillingModal({
  staffUsageId,
  staffUsageIds,
  isOpen,
  onClose,
  staffUsageData,
  onSuccess,
}: BillingModalProps) {
  const [billingMode, setBillingMode] = useState<"full" | "partial">("full")
  const [billingType, setBillingType] = useState<"paid" | "salary_deduction" | null>(null)
  const [invoiceNumber, setInvoiceNumber] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [productBillingDetails, setProductBillingDetails] = useState<ProductBillingStatus[]>([])

  const dueAmount = staffUsageData?.remaining_due || (staffUsageData?.final_bill_amount - (staffUsageData?.total_paid_amount || 0)) || 0

  // Initialize product billing details
  useEffect(() => {
    if (staffUsageData && isOpen) {
      // Check if product_billing_details already exist
      if (staffUsageData.product_billing_details && staffUsageData.product_billing_details.length > 0) {
        setProductBillingDetails(staffUsageData.product_billing_details)
      } else if (staffUsageData.items && staffUsageData.items.length > 0) {
        // Multi-product entry - load from items array
        const initialDetails: ProductBillingStatus[] = staffUsageData.items.map((item: any) => ({
          product_id: item.product_id || item.products?.id,
          product_name: item.product_name || item.products?.name || "Product",
          quantity_taken: item.quantity || 0,
          quantity_billed: item.quantity_billed || 0,
          quantity_returned: item.quantity_returned || 0,
          unit_price: item.unit_price || item.products?.distributor_price || 0,
          billed_amount: item.billed_amount || 0,
          returned_value: item.returned_value || 0,
          status: item.billing_status || "pending",
        }))
        setProductBillingDetails(initialDetails)
      } else {
        // Fallback: Create initial product billing status from single product fields
        const quantity = staffUsageData.quantity || staffUsageData.total_quantity || 0
        const initialDetails: ProductBillingStatus[] = [{
          product_id: staffUsageData.product_id || staffUsageData.products?.id,
          product_name: staffUsageData.products?.name || staffUsageData.product_name || "Product",
          quantity_taken: quantity,
          quantity_billed: staffUsageData.quantity_billed || 0,
          quantity_returned: staffUsageData.quantity_returned || 0,
          unit_price: staffUsageData.unit_price || staffUsageData.products?.distributor_price || 0,
          billed_amount: staffUsageData.billed_amount || 0,
          returned_value: staffUsageData.returned_value || 0,
          status: "pending",
        }]
        setProductBillingDetails(initialDetails)
      }
    }
  }, [staffUsageData, isOpen])

  const calculateBillingStatus = (details: ProductBillingStatus[]) => {
    const allBilled = details.every(p => p.quantity_billed === p.quantity_taken)
    const allReturned = details.every(p => p.quantity_returned === p.quantity_taken)
    const someBilledOrReturned = details.some(p => p.quantity_billed > 0 || p.quantity_returned > 0)

    if (allReturned) return "RETURN"
    if (allBilled) return "BILLED"
    if (someBilledOrReturned) return "PARTIAL_BILLED"
    return "PENDING"
  }

  const handleSubmit = async () => {
    if (billingMode === "full" && !billingType) {
      toast.error("Please select a billing option")
      return
    }

    if (billingMode === "full" && billingType === "paid" && !invoiceNumber.trim()) {
      toast.error("Please enter invoice number")
      return
    }

    setIsLoading(true)
    try {
      const billingStatus = billingMode === "partial"
        ? calculateBillingStatus(productBillingDetails)
        : "BILLED"

      const response = await fetch(`/api/staff-usage/${staffUsageId}/billing`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          billing_status: billingMode === "full"
            ? (billingType === "paid" ? "BILLED" : "deducted")
            : billingStatus,
          invoice_number: billingMode === "full" && billingType === "paid" ? invoiceNumber : null,
          billed_at: new Date().toISOString(),
          product_billing_details: billingMode === "partial" ? productBillingDetails : null,
          item_ids: staffUsageIds || [staffUsageId], // Send all item IDs for batch update
        }),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.message || "Failed to update billing")
      }

      const successMessage = billingMode === "full"
        ? (billingType === "paid"
          ? `Billed successfully - Invoice: ${invoiceNumber}`
          : "Marked for salary deduction")
        : "Partial billing updated successfully"

      toast.success(successMessage)

      setBillingType(null)
      setInvoiceNumber("")
      setBillingMode("full")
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
    setBillingMode("full")
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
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
              <span className="text-sm text-slate-600">Due Amount:</span>
              <span className="text-lg font-bold text-amber-600">{formatINR(dueAmount)}</span>
            </div>
          </div>

          {/* Billing Mode Selection */}
          <div className="space-y-3">
            <Label className="text-sm font-medium">Billing Mode</Label>
            <RadioGroup value={billingMode} onValueChange={(v) => setBillingMode(v as "full" | "partial")}>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="full" id="full" />
                <Label htmlFor="full" className="font-normal cursor-pointer">
                  Full Billing (All products billed)
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="partial" id="partial" />
                <Label htmlFor="partial" className="font-normal cursor-pointer">
                  Partial Billing (Select individual products to bill/return)
                </Label>
              </div>
            </RadioGroup>
          </div>

          {billingMode === "full" ? (
            /* Full Billing Options */
            <div className="space-y-3">
              <Label className="text-sm font-medium">Select Billing Option</Label>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    setBillingType("paid")
                    setInvoiceNumber("")
                  }}
                  className={`w-full p-4 border-2 rounded-lg text-left transition-all hover:border-blue-300 ${billingType === "paid"
                    ? "border-blue-500 bg-blue-50"
                    : "border-slate-200 bg-white"
                    }`}
                >
                  <div className="flex items-start gap-3">
                    <FileText className={`h-5 w-5 mt-0.5 ${billingType === "paid" ? "text-blue-600" : "text-slate-400"}`} />
                    <div className="flex-1">
                      <p className="font-medium text-slate-900">Paid (Billed)</p>
                      <p className="text-xs text-slate-600">Staff has paid the bill amount - Invoice required</p>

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

                <button
                  type="button"
                  onClick={() => {
                    setBillingType("salary_deduction")
                    setInvoiceNumber("")
                  }}
                  className={`w-full p-4 border-2 rounded-lg text-left transition-all hover:border-green-300 ${billingType === "salary_deduction"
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
          ) : (
            /* Partial Billing - Product Level Actions */
            <StaffUsageProductBilling
              products={productBillingDetails}
              onUpdate={setProductBillingDetails}
            />
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isLoading}>
            Cancel
          </Button>
          {(billingType || billingMode === "partial") && (
            <Button variant="outline" onClick={handleReset} disabled={isLoading}>
              Reset
            </Button>
          )}
          <Button
            onClick={handleSubmit}
            disabled={isLoading || (billingMode === "full" && !billingType)}
          >
            {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {billingMode === "full" ? "Mark as Billed" : "Update Billing"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
