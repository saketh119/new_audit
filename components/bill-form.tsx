"use client"

import type React from "react"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { supabase } from "@/lib/supabase/client"
import type { Product, Bill, BillItem } from "@/lib/types"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Plus, Trash2 } from "lucide-react"

interface BillFormProps {
  products: Product[]
  userId: string
  existingBill?: Bill
  existingItems?: (BillItem & { products?: { id: string; name: string; unit: string } })[]
}

interface BillItemInput {
  product_id: string
  quantity: string
  unit_price: string
}

export function BillForm({ products, userId, existingBill, existingItems }: BillFormProps) {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [formData, setFormData] = useState({
    bill_number: existingBill?.bill_number || "",
    supplier: existingBill?.supplier || "",
    bill_date: existingBill?.bill_date || new Date().toISOString().split("T")[0],
    paid_amount: existingBill?.paid_amount.toString() || "0",
    status: existingBill?.status || "pending",
    notes: existingBill?.notes || "",
  })

  const [items, setItems] = useState<BillItemInput[]>(
    existingItems?.map((item) => ({
      product_id: item.product_id,
      quantity: item.quantity.toString(),
      unit_price: item.unit_price.toString(),
    })) || [{ product_id: "", quantity: "", unit_price: "" }],
  )

  const addItem = () => {
    setItems([...items, { product_id: "", quantity: "", unit_price: "" }])
  }

  const removeItem = (index: number) => {
    setItems(items.filter((_, i) => i !== index))
  }

  const updateItem = (index: number, field: keyof BillItemInput, value: string) => {
    const updated = [...items]
    updated[index][field] = value
    setItems(updated)
  }

  const totalAmount = items.reduce((sum, item) => {
    const quantity = Number.parseFloat(item.quantity) || 0
    const price = Number.parseFloat(item.unit_price) || 0
    return sum + quantity * price
  }, 0)

  const balance = totalAmount - (Number.parseFloat(formData.paid_amount) || 0)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError(null)

    try {
      const billData = {
        bill_number: formData.bill_number,
        supplier: formData.supplier || null,
        bill_date: formData.bill_date,
        total_amount: totalAmount,
        paid_amount: Number.parseFloat(formData.paid_amount),
        status: formData.status as "pending" | "partial" | "paid" | "cancelled",
        notes: formData.notes || null,
        created_by: userId,
      }

      let billId = existingBill?.id

      if (existingBill) {
        // Update existing bill
        const { error: updateError } = await supabase.from("bills").update(billData).eq("id", existingBill.id)

        if (updateError) throw updateError

        // Delete existing items
        const { error: deleteError } = await supabase.from("bill_items").delete().eq("bill_id", existingBill.id)

        if (deleteError) throw deleteError
      } else {
        // Create new bill
        const { data: newBill, error: insertError } = await supabase.from("bills").insert(billData).select().single()

        if (insertError) throw insertError
        billId = newBill.id
      }

      // Insert bill items
      const billItems = items
        .filter((item) => item.product_id && item.quantity && item.unit_price)
        .map((item) => ({
          bill_id: billId!,
          product_id: item.product_id,
          quantity: Number.parseFloat(item.quantity),
          unit_price: Number.parseFloat(item.unit_price),
          total_price: Number.parseFloat(item.quantity) * Number.parseFloat(item.unit_price),
        }))

      if (billItems.length > 0) {
        const { error: itemsError } = await supabase.from("bill_items").insert(billItems)
        if (itemsError) throw itemsError
      }

      router.push("/dashboard/bills")
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred")
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    if (totalAmount > 0) {
      const paidAmount = Number.parseFloat(formData.paid_amount) || 0
      let newStatus: "pending" | "partial" | "paid" | "cancelled" = "pending"

      if (paidAmount === 0) {
        newStatus = "pending"
      } else if (paidAmount >= totalAmount) {
        newStatus = "paid"
      } else {
        newStatus = "partial"
      }

      // Only update if status actually changed
      if (formData.status !== newStatus && formData.status !== "cancelled") {
        setFormData((prev) => ({ ...prev, status: newStatus }))
      }
    }
  }, [formData.paid_amount, totalAmount, formData.status])

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="bill_number">Bill Number *</Label>
          <Input
            id="bill_number"
            type="text"
            required
            value={formData.bill_number}
            onChange={(e) => setFormData({ ...formData, bill_number: e.target.value })}
            placeholder="BILL-001"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="supplier">Supplier</Label>
          <Input
            id="supplier"
            type="text"
            value={formData.supplier}
            onChange={(e) => setFormData({ ...formData, supplier: e.target.value })}
            placeholder="Supplier name"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="bill_date">Bill Date *</Label>
          <Input
            id="bill_date"
            type="date"
            required
            value={formData.bill_date}
            onChange={(e) => setFormData({ ...formData, bill_date: e.target.value })}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="paid_amount">Paid Amount</Label>
          <Input
            id="paid_amount"
            type="number"
            step="0.01"
            value={formData.paid_amount}
            onChange={(e) => setFormData({ ...formData, paid_amount: e.target.value })}
            placeholder="0.00"
          />
        </div>
      </div>

      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <Label>Bill Items</Label>
          <Button type="button" variant="outline" size="sm" onClick={addItem}>
            <Plus className="mr-2 h-4 w-4" />
            Add Item
          </Button>
        </div>

        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Product</TableHead>
                <TableHead>Quantity</TableHead>
                <TableHead>Unit Price</TableHead>
                <TableHead>Total</TableHead>
                <TableHead className="w-12"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((item, index) => {
                const itemTotal = (Number.parseFloat(item.quantity) || 0) * (Number.parseFloat(item.unit_price) || 0)
                return (
                  <TableRow key={index}>
                    <TableCell>
                      <Select value={item.product_id} onValueChange={(value) => updateItem(index, "product_id", value)}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select product" />
                        </SelectTrigger>
                        <SelectContent>
                          {products.map((product) => (
                            <SelectItem key={product.id} value={product.id}>
                              {product.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell>
                      <Input
                        type="number"
                        step="0.01"
                        value={item.quantity}
                        onChange={(e) => updateItem(index, "quantity", e.target.value)}
                        placeholder="0.00"
                      />
                    </TableCell>
                    <TableCell>
                      <Input
                        type="number"
                        step="0.01"
                        value={item.unit_price}
                        onChange={(e) => updateItem(index, "unit_price", e.target.value)}
                        placeholder="0.00"
                      />
                    </TableCell>
                    <TableCell className="font-semibold">${itemTotal.toFixed(2)}</TableCell>
                    <TableCell>
                      {items.length > 1 && (
                        <Button type="button" variant="ghost" size="sm" onClick={() => removeItem(index)}>
                          <Trash2 className="h-4 w-4 text-red-600" />
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                )
              })}
              <TableRow>
                <TableCell colSpan={3} className="text-right font-semibold">
                  Total Amount:
                </TableCell>
                <TableCell className="font-bold text-lg">${totalAmount.toFixed(2)}</TableCell>
                <TableCell></TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="status">Status</Label>
          <Select 
            value={formData.status} 
            onValueChange={(value: "pending" | "cancelled" | "partial" | "paid") => 
              setFormData({ ...formData, status: value })
            }
          >
            <SelectTrigger id="status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="partial">Partial</SelectItem>
              <SelectItem value="paid">Paid</SelectItem>
              <SelectItem value="cancelled">Cancelled</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label>Balance Due</Label>
          <Input type="text" disabled value={`$${balance.toFixed(2)}`} className="bg-slate-50" />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="notes">Notes</Label>
        <Textarea
          id="notes"
          value={formData.notes}
          onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
          placeholder="Additional notes about this bill..."
          rows={3}
        />
      </div>

      {error && <div className="rounded-md bg-red-50 p-4 text-sm text-red-800">{error}</div>}

      <div className="flex gap-4">
        <Button type="submit" disabled={isLoading}>
          {isLoading ? "Saving..." : existingBill ? "Update Bill" : "Create Bill"}
        </Button>
        <Button type="button" variant="outline" onClick={() => router.back()}>
          Cancel
        </Button>
      </div>
    </form>
  )
}
