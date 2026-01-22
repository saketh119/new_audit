"use client"

import React, { useState } from "react"
import { useRouter } from "next/navigation"
import type { UnbilledStock } from "@/lib/types"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Trash2, AlertTriangle } from "lucide-react"
import { supabase } from "@/lib/supabase/client"
import { formatINR } from "@/lib/currency"

interface LineItem {
  id: string
  productName: string
  quantity: number
  costPrice: number
  totalValue: number
  selected: boolean
  cancelQty: number
}

interface EditBillingDialogProps {
  isOpen: boolean
  onClose: () => void
  data: (UnbilledStock & { products?: { id: string; name: string; category: string | null; unit: string } })[]
  groupLabel: string
}

export function EditBillingDialog({ isOpen, onClose, data, groupLabel }: EditBillingDialogProps) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [lineItems, setLineItems] = useState<LineItem[]>([])
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [amountPaid, setAmountPaid] = useState<string>("")
  const [billingMode, setBillingMode] = useState<"partial" | "full">("full")

  React.useEffect(() => {
    if (isOpen) {
      const items: LineItem[] = data.map((item: any) => ({
        id: item.id,
        productName: item.products?.name || "Unknown",
        quantity: item.quantity,
        costPrice: item.cost_price,
        totalValue: item.total_value,
        selected: false,
        cancelQty: 0,
      }))
      setLineItems(items)
      // Initialize amountPaid from data, default to "0" if not set or zero
      const initialAmount = (data[0] as any)?.amount_paid || 0
      setAmountPaid(String(initialAmount))
      setBillingMode("full")
    }
  }, [isOpen, data])

  const handleSelectItem = (id: string) => {
    setLineItems(
      lineItems.map((item) =>
        item.id === id ? { ...item, selected: !item.selected } : item
      )
    )
  }

  const handleCancelQtyChange = (id: string, qty: string) => {
    const cancelQty = Math.min(parseFloat(qty) || 0, lineItems.find((i) => i.id === id)?.quantity || 0)
    setLineItems(
      lineItems.map((item) =>
        item.id === id ? { ...item, cancelQty } : item
      )
    )
  }

  const handleWheelOnNumberInput = (e: React.WheelEvent<HTMLInputElement>) => {
    e.preventDefault()
    e.currentTarget.blur()
  }

  const calculateTotalValue = () => {
    return data.reduce((sum, item: any) => sum + (item.total_value || 0), 0)
  }

  const totalValue = calculateTotalValue()
  const dueAmount = Math.max(0, totalValue - parseFloat(amountPaid || "0"))

  const handlePartialBilling = async () => {
    if (!confirm("This will mark selected items as billed and cancel others. Continue?")) return

    setLoading(true)
    try {
      const updates = []

      // Bill selected items or cancel selected quantity
      for (const item of lineItems) {
        if (billingMode === "partial" && item.selected && item.cancelQty > 0) {
          // Partial cancellation: update quantity and amounts
          const remainingQty = item.quantity - item.cancelQty
          const remainingValue = remainingQty * item.costPrice

          updates.push(
            supabase
              .from("unbilled_stock")
              .update({
                quantity: remainingQty,
                total_value: remainingValue,
                amount_paid: parseFloat(amountPaid || "0"),
                due_amount: Math.max(0, remainingValue - parseFloat(amountPaid || "0")),
              })
              .eq("id", item.id)
          )
        } else if (billingMode === "full") {
          // Full billing
          updates.push(
            supabase
              .from("unbilled_stock")
              .update({
                status: "billed",
                amount_paid: parseFloat(amountPaid || "0"),
                due_amount: dueAmount,
              })
              .eq("id", item.id)
          )
        }
      }

      await Promise.all(updates)
      router.refresh()
      onClose()
    } catch (error) {
      console.error("Error updating billing:", error)
      alert("Error updating billing. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  const handleDeleteAll = async () => {
    setLoading(true)
    try {
      const { error } = await supabase.from("unbilled_stock").delete().in(
        "id",
        data.map((d: any) => d.id)
      )

      if (error) throw error
      setShowDeleteConfirm(false)
      router.refresh()
      onClose()
    } catch (error) {
      console.error("Error deleting:", error)
      alert("Error deleting records. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <Dialog open={isOpen} onOpenChange={onClose}>
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Billing - {groupLabel}</DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div className="p-4 rounded-lg border-2 border-amber-300 bg-amber-50 text-amber-900 text-sm leading-relaxed">
              <strong>Partial Billing Guide:</strong> Select the products being <span className="underline">returned</span> only. All unselected items will be treated as <strong>billed</strong>. Adjust "Cancel Qty" for partial returns of a product.
            </div>
            {/* Billing Mode Selection */}
            <Card>
              <CardContent className="pt-6">
                <div className="flex gap-4">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      value="full"
                      checked={billingMode === "full"}
                      onChange={(e) => setBillingMode(e.target.value as "full" | "partial")}
                      className="cursor-pointer"
                    />
                    <span className="text-sm font-medium">Full Billing</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      value="partial"
                      checked={billingMode === "partial"}
                      onChange={(e) => setBillingMode(e.target.value as "full" | "partial")}
                      className="cursor-pointer"
                    />
                    <span className="text-sm font-medium">Partial (Cancel Selected Items)</span>
                  </label>
                </div>
              </CardContent>
            </Card>

            {/* Line Items */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Line Items ({lineItems.length})</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-slate-50 border-b">
                      <tr>
                        {billingMode === "partial" && (
                          <th className="text-left p-3 text-sm font-semibold text-slate-700">Cancel</th>
                        )}
                        <th className="text-left p-3 text-sm font-semibold text-slate-700">Product</th>
                        <th className="text-left p-3 text-sm font-semibold text-slate-700">Qty</th>
                        <th className="text-left p-3 text-sm font-semibold text-slate-700">Price</th>
                        <th className="text-left p-3 text-sm font-semibold text-slate-700">Total</th>
                        {billingMode === "partial" && (
                          <th className="text-left p-3 text-sm font-semibold text-slate-700">Qty to Cancel</th>
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {lineItems.map((item) => (
                        <tr key={item.id} className="border-b hover:bg-slate-50">
                          {billingMode === "partial" && (
                            <td className="p-3">
                              <input
                                type="checkbox"
                                checked={item.selected}
                                onChange={() => handleSelectItem(item.id)}
                                className="cursor-pointer"
                              />
                            </td>
                          )}
                          <td className="p-3">
                            <div className="font-medium text-sm">{item.productName}</div>
                          </td>
                          <td className="p-3 text-sm font-medium">{item.quantity.toFixed(2)}</td>
                          <td className="p-3 text-sm">{formatINR(item.costPrice)}</td>
                          <td className="p-3 text-sm font-semibold text-blue-600">
                            {formatINR(item.totalValue)}
                          </td>
                          {billingMode === "partial" && (
                            <td className="p-3">
                              <Input
                                type="number"
                                step="0.01"
                                min="0"
                                max={item.quantity}
                                value={item.cancelQty}
                                onChange={(e) => handleCancelQtyChange(item.id, e.target.value)}
                                onWheel={handleWheelOnNumberInput}
                                disabled={!item.selected}
                                placeholder="0"
                                className="w-24 h-8"
                              />
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>

            {/* Amount Details */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Payment Details</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="total">Total Value</Label>
                    <Input
                      id="total"
                      type="text"
                      value={formatINR(totalValue)}
                      disabled
                      className="bg-slate-50"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="amountPaid">Amount Paid</Label>
                    <Input
                      id="amountPaid"
                      type="number"
                      step="1"
                      min="0"
                      max={totalValue}
                      value={amountPaid}
                      onChange={(e) => {
                        const val = e.target.value
                        const parsed = val ? Math.max(0, Math.floor(parseFloat(val))).toString() : ""
                        setAmountPaid(parsed)
                      }}
                      onWheel={(e) => e.currentTarget.blur()}
                      placeholder="0"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="dueAmount">Due Amount</Label>
                  <Input
                    id="dueAmount"
                    type="text"
                    value={formatINR(dueAmount)}
                    disabled
                    className="bg-green-50 font-semibold"
                  />
                </div>
              </CardContent>
            </Card>
          </div>

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="destructive"
              onClick={() => setShowDeleteConfirm(true)}
              className="mr-auto gap-2"
            >
              <Trash2 className="h-4 w-4" />
              Delete All
            </Button>
            <Button type="button" variant="outline" onClick={onClose} disabled={loading}>
              Cancel
            </Button>
            <Button type="button" onClick={handlePartialBilling} disabled={loading}>
              {loading ? "Updating..." : "Update Billing"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      {showDeleteConfirm && (
        <Dialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-red-600" />
                Delete All Records
              </DialogTitle>
            </DialogHeader>
            <p className="text-sm text-slate-600">
              This will permanently delete all {data.length} records for this store/customer combination. This action cannot be undone.
            </p>
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => setShowDeleteConfirm(false)} disabled={loading}>
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                onClick={handleDeleteAll}
                disabled={loading}
              >
                {loading ? "Deleting..." : "Delete All Records"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </>
  )
}
