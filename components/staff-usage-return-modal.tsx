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
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import { Separator } from "@/components/ui/separator"
import { AlertCircle, Loader2 } from "lucide-react"
import { formatINR } from "@/lib/currency"
import { toast } from "sonner"
import { format } from "date-fns"
import type { StaffUsage } from "@/lib/types"

interface StaffUsageReturnModalProps {
  staffUsageId: string
  staffUsageIds?: string[]
  isOpen: boolean
  onClose: () => void
  staffUsageData?: StaffUsage & {
    products?: { id: string; name: string; category: string | null; unit: string }[] | {
      id: string
      name: string
      category: string | null
      unit: string
    }
    total_paid_amount?: number
    final_bill_amount?: number
  }
  onSuccess?: () => void
}

export function StaffUsageReturnModal({
  staffUsageId,
  staffUsageIds,
  isOpen,
  onClose,
  staffUsageData,
  onSuccess,
}: StaffUsageReturnModalProps) {
  const [selectedItems, setSelectedItems] = useState<Record<string, number>>({})
  const [returnNotes, setReturnNotes] = useState("")
  const [isLoading, setIsLoading] = useState(false)

  // Parse items from staffUsageData
  // First check if products is an array with individual quantities/prices per item
  const products = staffUsageData?.products

  const items = Array.isArray(products)
    ? products.map((p: any) => ({
      id: p.id,
      product_id: p.id,
      product_name: p.name,
      // Use quantity from product object if available, else from staffUsageData, else default 1
      quantity: p.quantity ?? staffUsageData?.quantity ?? 1,
      // Use unit_price from product object if available, else from staffUsageData, else 0
      unit_price: p.unit_price ?? staffUsageData?.unit_price ?? 0,
      unit: p.unit || '',
    }))
    : products
      ? [
        {
          id: products.id,
          product_id: products.id,
          product_name: products.name,
          quantity: (products as any).quantity ?? staffUsageData?.quantity ?? 1,
          unit_price: (products as any).unit_price ?? staffUsageData?.unit_price ?? 0,
          unit: products.unit || '',
        },
      ]
      : []

  const returnValue = Object.entries(selectedItems).reduce((sum, [itemId, qty]) => {
    const item = items.find((i) => i.id === itemId)
    if (!item) return sum
    return sum + item.unit_price * qty
  }, 0)

  const originalBill = staffUsageData?.total_value || 0
  const advance = staffUsageData?.advance_amount || 0
  const newBillAmount = Math.max(0, originalBill - returnValue - advance)
  const isFullReturn =
    Object.keys(selectedItems).length === items.length &&
    Object.entries(selectedItems).every(([itemId]) => {
      const item = items.find((i) => i.id === itemId)
      return selectedItems[itemId] === item?.quantity
    })

  const toggleItem = (itemId: string) => {
    const item = items.find((i) => i.id === itemId)
    if (!item) return

    setSelectedItems((prev) => {
      const newState = { ...prev }
      if (newState[itemId]) {
        delete newState[itemId]
      } else {
        newState[itemId] = item.quantity
      }
      return newState
    })
  }

  const updateQuantity = (itemId: string, quantity: number) => {
    const item = items.find((i) => i.id === itemId)
    if (!item || quantity < 0 || quantity > item.quantity) return

    setSelectedItems((prev) => {
      const newState = { ...prev }
      if (quantity === 0) {
        delete newState[itemId]
      } else {
        newState[itemId] = quantity
      }
      return newState
    })
  }

  const handleSubmit = async () => {
    if (Object.keys(selectedItems).length === 0) {
      toast.error("Please select at least one item to return")
      return
    }

    setIsLoading(true)
    try {
      const returnedItems = Object.entries(selectedItems).map(([itemId, qty]) => {
        const item = items.find((i) => i.id === itemId)
        return {
          product_id: item?.product_id,
          product_name: item?.product_name,
          quantity_returned: qty,
          return_value: item ? item.unit_price * qty : 0,
        }
      })

      const requestBody = {
        returned_items: returnedItems,
        total_return_value: returnValue,
        return_status: isFullReturn ? "full_return" : "partial_return",
        return_notes: returnNotes,
        return_date: new Date().toISOString(),
        item_ids: staffUsageIds || [staffUsageId],
      }

      const response = await fetch(`/api/staff-usage/${staffUsageId}/return`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestBody),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.message || "Failed to process return")
      }

      const result = await response.json()
      toast.success("Return processed successfully")
      setSelectedItems({})
      setReturnNotes("")
      onSuccess?.()
      onClose()
    } catch (error: any) {
      console.error("Return error:", error)
      toast.error(error.message || "Failed to process return")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Record Product Return</DialogTitle>
          <DialogDescription>
            Select products to return and the system will recalculate the bill
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 max-h-96 overflow-y-auto">
          {/* Staff Info */}
          <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
            <h4 className="font-medium text-sm">{staffUsageData?.staff_name || "Staff"}</h4>
            <p className="text-xs text-slate-600">
              Date: {format(new Date(staffUsageData?.usage_date || new Date()), "MMM dd, yyyy")}
            </p>
          </div>

          <Separator />

          {/* Products Selection */}
          <div>
            <Label className="text-sm font-semibold">Select Products to Return</Label>
            {items.length === 0 ? (
              <p className="text-sm text-slate-500 mt-2">No products available to return</p>
            ) : (
              <div className="space-y-2 mt-2">
                {items.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-start gap-3 p-2 rounded border border-slate-200 hover:bg-slate-50"
                  >
                    <Checkbox
                      checked={selectedItems.hasOwnProperty(item.id)}
                      onCheckedChange={() => toggleItem(item.id)}
                      className="mt-1"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-sm">{item.product_name}</span>
                        <Badge variant="outline" className="text-xs">
                          {item.unit}
                        </Badge>
                      </div>
                      <p className="text-xs text-slate-600">
                        Unit Price: {formatINR(item.unit_price)} × {item.quantity} = {formatINR(item.quantity * item.unit_price)}
                      </p>
                    </div>
                    {selectedItems.hasOwnProperty(item.id) && (
                      <div className="flex items-center gap-1 whitespace-nowrap">
                        <span className="text-xs">Return:</span>
                        <Input
                          type="number"
                          min="0"
                          max={item.quantity}
                          value={selectedItems[item.id]}
                          onChange={(e) => updateQuantity(item.id, parseInt(e.target.value) || 0)}
                          className="w-12 h-8 text-xs text-center"
                          onWheel={(e) => e.currentTarget.blur()}
                        />
                        <span className="text-xs text-slate-600">{item.unit}</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <Separator />

          {/* Return Reason */}
          <div>
            <Label htmlFor="return-reason" className="text-sm">
              Return Reason/Notes
            </Label>
            <Textarea
              id="return-reason"
              placeholder="Why are these products being returned?"
              value={returnNotes}
              onChange={(e) => setReturnNotes(e.target.value)}
              className="mt-1 h-20 resize-none"
            />
          </div>

          {/* Summary */}
          {Object.keys(selectedItems).length > 0 && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 space-y-2">
              <div className="flex items-start gap-2">
                <AlertCircle className="h-4 w-4 text-blue-600 mt-0.5 shrink-0" />
                <div className="text-sm space-y-1">
                  <p className="font-medium text-blue-900">Bill Calculation</p>
                  <div className="text-xs text-blue-800 space-y-0.5">
                    <div className="flex justify-between">
                      <span>Original Bill:</span>
                      <span className="font-semibold">{formatINR(originalBill)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Returned Value:</span>
                      <span className="font-semibold text-red-600">-{formatINR(returnValue)}</span>
                    </div>
                    {advance > 0 && (
                      <div className="flex justify-between">
                        <span>Advance Paid:</span>
                        <span className="font-semibold text-red-600">-{formatINR(advance)}</span>
                      </div>
                    )}
                    <div className="border-t border-blue-300 pt-1 flex justify-between">
                      <span>Updated Due:</span>
                      <span className={`font-bold ${newBillAmount <= 0 ? "text-green-600" : "text-amber-600"}`}>
                        {formatINR(Math.max(0, newBillAmount))}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isLoading}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={isLoading || Object.keys(selectedItems).length === 0}>
            {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Submit Return
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
