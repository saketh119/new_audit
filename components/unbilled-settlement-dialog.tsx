"use client"

import React, { useState } from "react"
import { useRouter } from "next/navigation"
import { supabase } from "@/lib/supabase/client"
import type { UnbilledStock } from "@/lib/types"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogDescription } from "@/components/ui/dialog"
import { CheckCircle2, AlertCircle, Receipt, Banknote } from "lucide-react"
import { formatINR } from "@/lib/currency"
import { toast } from "sonner"

interface UnbilledSettlementDialogProps {
  unbilledItems: (UnbilledStock & { products?: { name: string; product_code?: string } })[]
  customerName: string
  userId: string
  trigger?: React.ReactNode
}

export function UnbilledSettlementDialog({ 
  unbilledItems, 
  customerName, 
  userId,
  trigger 
}: UnbilledSettlementDialogProps) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [settlementType, setSettlementType] = useState<"full_billed" | "partial_billed">("full_billed")
  const [paymentMode, setPaymentMode] = useState<"cash" | "upi" | "card" | "cheque" | "bank_transfer" | "other">("cash")
  const [amountToSettle, setAmountToSettle] = useState("")
  const [billingReference, setBillingReference] = useState("")
  const [notes, setNotes] = useState("")
  const [isProcessing, setIsProcessing] = useState(false)
  const [selectedItems, setSelectedItems] = useState<string[]>(unbilledItems.map(item => item.id))

  const totals = {
    totalValue: unbilledItems.reduce((sum, item) => sum + item.total_value, 0),
    totalDue: unbilledItems.reduce((sum, item) => sum + (item.due_amount || 0), 0),
    totalPaid: unbilledItems.reduce((sum, item) => sum + (item.amount_paid || 0), 0)
  }

  const selectedTotals = {
    totalValue: unbilledItems
      .filter(item => selectedItems.includes(item.id))
      .reduce((sum, item) => sum + item.total_value, 0),
    totalDue: unbilledItems
      .filter(item => selectedItems.includes(item.id))
      .reduce((sum, item) => sum + (item.due_amount || 0), 0)
  }

  const handleToggleItem = (itemId: string) => {
    setSelectedItems(prev => 
      prev.includes(itemId) 
        ? prev.filter(id => id !== itemId)
        : [...prev, itemId]
    )
  }

  const handleToggleAll = () => {
    if (selectedItems.length === unbilledItems.length) {
      setSelectedItems([])
    } else {
      setSelectedItems(unbilledItems.map(item => item.id))
    }
  }

  const handleSubmit = async () => {
    if (selectedItems.length === 0) {
      toast.error("Please select at least one item to settle")
      return
    }

    if (settlementType === "partial_billed") {
      const amount = parseFloat(amountToSettle)
      if (!amount || amount <= 0) {
        toast.error("Please enter a valid settlement amount")
        return
      }
      if (amount > selectedTotals.totalDue) {
        toast.error("Settlement amount cannot exceed total due amount")
        return
      }
    }

    setIsProcessing(true)

    try {
      // Calculate settlement amount
      const settlementAmount = settlementType === "full_billed" 
        ? selectedTotals.totalDue 
        : parseFloat(amountToSettle)

      // Process settlement for each selected item
      for (const item of unbilledItems.filter(i => selectedItems.includes(i.id))) {
        const itemShare = selectedTotals.totalDue > 0 ? (item.due_amount || 0) / selectedTotals.totalDue : 0
        const itemSettlement = Math.round(settlementAmount * itemShare * 100) / 100
        const newDueAmount = Math.max(0, (item.due_amount || 0) - itemSettlement)
        const newAmountPaid = (item.amount_paid || 0) + itemSettlement

        // Determine new status
        const newSettlementStatus = newDueAmount === 0 ? 'fully_settled' : 'partial_settled'
        const newStatus = newDueAmount === 0 ? 'billed' : 'pending'

        // Update unbilled stock record
        const { error: updateError } = await supabase
          .from("unbilled_stock")
          .update({
            due_amount: newDueAmount,
            amount_paid: newAmountPaid,
            settlement_status: newSettlementStatus,
            settlement_date: newDueAmount === 0 ? new Date().toISOString() : null,
            settlement_notes: notes.trim() || null,
            billing_reference: billingReference.trim() || null,
            is_editable: newDueAmount === 0 ? false : true,
            settled_by: newDueAmount === 0 ? userId : null,
            status: newStatus,
            updated_at: new Date().toISOString()
          })
          .eq('id', item.id)

        if (updateError) throw updateError

        // Record settlement history
        const { error: historyError } = await supabase
          .from("unbilled_settlement_history")
          .insert({
            unbilled_stock_id: item.id,
            settlement_type: settlementType,
            amount_settled: itemSettlement,
            payment_mode: paymentMode,
            billing_reference: billingReference.trim() || null,
            notes: notes.trim() || null,
            settled_by: userId
          })

        if (historyError) throw historyError
      }

      toast.success(
        settlementType === "full_billed"
          ? `Successfully settled ${formatINR(settlementAmount)} - All items billed`
          : `Successfully settled ${formatINR(settlementAmount)} - Partial payment recorded`
      )

      setOpen(false)
      router.refresh()

      // Reset form
      setSettlementType("full_billed")
      setAmountToSettle("")
      setBillingReference("")
      setNotes("")
      setSelectedItems(unbilledItems.map(item => item.id))
    } catch (err: any) {
      console.error("Settlement error:", err)
      toast.error(err.message || "Failed to process settlement")
    } finally {
      setIsProcessing(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger || (
          <Button variant="default" size="sm">
            <Receipt className="h-4 w-4 mr-2" />
            Settle / Bill
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Banknote className="h-5 w-5 text-green-600" />
            Settlement / Billing - {customerName}
          </DialogTitle>
          <DialogDescription>
            Record partial or full billing for unbilled stock
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {/* Current Status */}
          <Card className="bg-blue-50 border-blue-200">
            <CardContent className="pt-6">
              <div className="grid grid-cols-3 gap-4 text-center">
                <div>
                  <div className="text-sm text-blue-700">Total Value</div>
                  <div className="text-xl font-bold text-blue-900">{formatINR(totals.totalValue)}</div>
                </div>
                <div>
                  <div className="text-sm text-green-700">Already Paid</div>
                  <div className="text-xl font-bold text-green-900">{formatINR(totals.totalPaid)}</div>
                </div>
                <div>
                  <div className="text-sm text-orange-700">Total Due</div>
                  <div className="text-xl font-bold text-orange-900">{formatINR(totals.totalDue)}</div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Settlement Type */}
          <div>
            <Label>Settlement Type</Label>
            <Select value={settlementType} onValueChange={(value: any) => setSettlementType(value)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="full_billed">
                  <div className="flex flex-col items-start">
                    <span className="font-semibold">Full Billed</span>
                    <span className="text-xs text-slate-500">Customer fully billed - close all entries</span>
                  </div>
                </SelectItem>
                <SelectItem value="partial_billed">
                  <div className="flex flex-col items-start">
                    <span className="font-semibold">Partial Billed</span>
                    <span className="text-xs text-slate-500">Partial payment or partial billing done</span>
                  </div>
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Item Selection for Partial Billing */}
          {settlementType === "partial_billed" && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Select Items to Settle
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleToggleAll}
                    className="ml-4"
                  >
                    {selectedItems.length === unbilledItems.length ? "Deselect All" : "Select All"}
                  </Button>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {unbilledItems.map(item => (
                    <label
                      key={item.id}
                      className="flex items-center gap-3 p-3 border rounded-lg hover:bg-slate-50 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={selectedItems.includes(item.id)}
                        onChange={() => handleToggleItem(item.id)}
                        className="h-4 w-4"
                      />
                      <div className="flex-1">
                        <div className="font-medium">{item.products?.name}</div>
                        <div className="text-sm text-slate-500">
                          Qty: {item.quantity} | Due: {formatINR(item.due_amount || 0)}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-semibold">{formatINR(item.total_value)}</div>
                      </div>
                    </label>
                  ))}
                </div>

                {selectedItems.length > 0 && (
                  <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                    <div className="flex justify-between text-sm">
                      <span>Selected Items: {selectedItems.length}</span>
                      <span className="font-semibold">Due: {formatINR(selectedTotals.totalDue)}</span>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Payment Details */}
          <div className="grid gap-4 md:grid-cols-2">
            {settlementType === "partial_billed" && (
              <div>
                <Label htmlFor="amountToSettle">Amount to Settle *</Label>
                <Input
                  id="amountToSettle"
                  type="number"
                  min="0"
                  max={selectedTotals.totalDue}
                  step="1"
                  value={amountToSettle}
                  onChange={(e) => {
                    const val = e.target.value
                    const parsed = val ? Math.max(0, Math.floor(parseFloat(val))).toString() : ""
                    setAmountToSettle(parsed)
                  }}
                  placeholder={`Max: ${formatINR(selectedTotals.totalDue)}`}
                  required
                />
              </div>
            )}

            <div>
              <Label>Payment Mode</Label>
              <Select value={paymentMode} onValueChange={(value: any) => setPaymentMode(value)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="cash">Cash</SelectItem>
                  <SelectItem value="upi">UPI</SelectItem>
                  <SelectItem value="card">Card</SelectItem>
                  <SelectItem value="cheque">Cheque</SelectItem>
                  <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Billing Reference */}
          <div>
            <Label htmlFor="billingReference">Billing Reference / Invoice Number</Label>
            <Input
              id="billingReference"
              value={billingReference}
              onChange={(e) => setBillingReference(e.target.value)}
              placeholder="Enter invoice or billing reference"
            />
          </div>

          {/* Notes */}
          <div>
            <Label htmlFor="settlementNotes">Settlement Notes</Label>
            <Textarea
              id="settlementNotes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add any notes about this settlement..."
              rows={3}
            />
          </div>

          {/* Summary */}
          {settlementType === "full_billed" && (
            <Card className="bg-green-50 border-green-200">
              <CardContent className="pt-6">
                <div className="flex items-center gap-2 text-green-800">
                  <CheckCircle2 className="h-5 w-5" />
                  <div>
                    <div className="font-semibold">Full Settlement</div>
                    <div className="text-sm">
                      All {selectedItems.length} items will be marked as BILLED. 
                      Total amount: {formatINR(selectedTotals.totalDue)}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {settlementType === "partial_billed" && amountToSettle && (
            <Card className="bg-orange-50 border-orange-200">
              <CardContent className="pt-6">
                <div className="flex items-center gap-2 text-orange-800">
                  <AlertCircle className="h-5 w-5" />
                  <div>
                    <div className="font-semibold">Partial Settlement</div>
                    <div className="text-sm">
                      Settling {formatINR(parseFloat(amountToSettle))} of {formatINR(selectedTotals.totalDue)} due.
                      Remaining due: {formatINR(selectedTotals.totalDue - parseFloat(amountToSettle))}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => setOpen(false)}
            disabled={isProcessing}
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleSubmit}
            disabled={isProcessing || selectedItems.length === 0}
          >
            {isProcessing ? "Processing..." : "Confirm Settlement"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
