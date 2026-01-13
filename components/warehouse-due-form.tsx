"use client"

import type React from "react"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { supabase } from "@/lib/supabase/client"
import type { Product, Customer } from "@/lib/types"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"

const dueTypeOptions = [
  { value: "shortage_after_receive", label: "Shortage after stock received" },
  { value: "full_box_shortage", label: "Full box shortage (courier)" },
  { value: "damage_in_transit", label: "Damage in transit (courier)" },
]

const packagingOptions = [
  { value: "loose_stock", label: "Loose Stock" },
  { value: "full_box", label: "Full Box" },
]

interface WarehouseDueFormProps {
  products: Product[]
  userId: string
}

export function WarehouseDueForm({ products, userId }: WarehouseDueFormProps) {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [customers, setCustomers] = useState<{ id: string; name: string }[]>([])
  const [warehouses, setWarehouses] = useState<{ id: string; name: string }[]>([])
  const [formData, setFormData] = useState({
    customer_id: "",
    warehouse_id: "",
    product_id: "",
    quantity: "",
    unit_price: "",
    expected_date: "",
    dispatch_date: "",
    stock_received_date: "",
    stock_checked_date: "",
    due_type: "",
    packaging_type: "",
    toi_number: "",
    courier_name: "",
    mailed_date: "",
    proof_url: "",
    recovery_action: "",
    supplier: "",
    order_reference: "",
    notes: "",
  })

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [customersRes, warehousesRes] = await Promise.all([
          supabase.from("customers").select("id, name"),
          supabase.from("warehouses").select("id, name"),
        ])
        if (customersRes.data) setCustomers(customersRes.data)
        if (warehousesRes.data) setWarehouses(warehousesRes.data)
      } catch (err) {
        console.error("Error fetching data:", err)
      }
    }
    fetchData()
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError(null)

    if (!formData.warehouse_id) {
      setError("Warehouse is required")
      setIsLoading(false)
      return
    }

    try {
      const selectedProduct = products.find((p) => p.id === formData.product_id)
      const unitPrice = formData.unit_price || selectedProduct?.distributor_price || selectedProduct?.selling_price || 0

      const { error: insertError } = await supabase.from("warehouse_due").insert({
        customer_id: formData.customer_id || null,
        warehouse_id: formData.warehouse_id,
        product_id: formData.product_id,
        quantity: Number.parseFloat(formData.quantity),
        unit_price: Number.parseFloat(unitPrice.toString()),
        expected_date: formData.expected_date,
        dispatch_date: formData.dispatch_date || null,
        stock_received_date: formData.stock_received_date || null,
        stock_checked_date: formData.stock_checked_date || null,
        due_type: formData.due_type || null,
        packaging_type: formData.packaging_type || null,
        toi_number: formData.toi_number || null,
        courier_name: formData.courier_name || null,
        mailed_date: formData.mailed_date || null,
        proof_url: formData.proof_url || null,
        stock_value: Number.parseFloat(unitPrice.toString()) * Number.parseFloat(formData.quantity || "0"),
        recovery_action: formData.recovery_action || null,
        supplier: formData.supplier || null,
        order_reference: formData.order_reference || null,
        notes: formData.notes || null,
        status: "pending",
        order_type: "standard",
        created_by: userId,
      })

      if (insertError) throw insertError

      router.push("/dashboard/warehouse-due")
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Create Dynamic Warehouse Order</CardTitle>
          <CardDescription>Add expected deliveries and manage them as dynamic orders</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="due_type">Type of Warehouse Due *</Label>
              <Select
                value={formData.due_type}
                onValueChange={(value) => setFormData({ ...formData, due_type: value })}
                required
              >
                <SelectTrigger id="due_type">
                  <SelectValue placeholder="Select due type" />
                </SelectTrigger>
                <SelectContent>
                  {dueTypeOptions.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="packaging_type">Packaging</Label>
              <Select
                value={formData.packaging_type}
                onValueChange={(value) => setFormData({ ...formData, packaging_type: value })}
              >
                <SelectTrigger id="packaging_type">
                  <SelectValue placeholder="Loose stock or full box" />
                </SelectTrigger>
                <SelectContent>
                  {packagingOptions.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="customer">Customer (Optional)</Label>
              <Select
                value={formData.customer_id}
                onValueChange={(value) => setFormData({ ...formData, customer_id: value })}
              >
                <SelectTrigger id="customer">
                  <SelectValue placeholder="Select customer" />
                </SelectTrigger>
                <SelectContent>
                  {customers.map((customer) => (
                    <SelectItem key={customer.id} value={customer.id}>
                      {customer.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="warehouse">Warehouse *</Label>
              <Select
                value={formData.warehouse_id}
                onValueChange={(value) => setFormData({ ...formData, warehouse_id: value })}
                required
              >
                <SelectTrigger id="warehouse">
                  <SelectValue placeholder="Select warehouse (required)" />
                </SelectTrigger>
                <SelectContent>
                  {warehouses.map((warehouse) => (
                    <SelectItem key={warehouse.id} value={warehouse.id}>
                      {warehouse.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="product">Product *</Label>
              <Select
                value={formData.product_id}
                onValueChange={(value) => setFormData({ ...formData, product_id: value })}
              >
                <SelectTrigger id="product">
                  <SelectValue placeholder="Select product" />
                </SelectTrigger>
                <SelectContent>
                  {products.map((product) => (
                    <SelectItem key={product.id} value={product.id}>
                      {product.name} ({product.unit})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="quantity">Quantity *</Label>
              <Input
                id="quantity"
                type="number"
                step="0.01"
                min="0"
                required
                value={formData.quantity}
                onChange={(e) => setFormData({ ...formData, quantity: e.target.value })}
                placeholder="0.00"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="unit_price">Unit Price (optional)</Label>
              <Input
                id="unit_price"
                type="number"
                step="0.01"
                min="0"
                value={formData.unit_price}
                onChange={(e) => setFormData({ ...formData, unit_price: e.target.value })}
                placeholder="Auto-filled from product"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="expected_date">Expected Date *</Label>
              <Input
                id="expected_date"
                type="date"
                required
                value={formData.expected_date}
                onChange={(e) => setFormData({ ...formData, expected_date: e.target.value })}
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
              <Label htmlFor="order_reference">Order Reference</Label>
              <Input
                id="order_reference"
                type="text"
                value={formData.order_reference}
                onChange={(e) => setFormData({ ...formData, order_reference: e.target.value })}
                placeholder="PO number or order ID"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="dispatch_date">Dispatch Date</Label>
              <Input
                id="dispatch_date"
                type="date"
                value={formData.dispatch_date}
                onChange={(e) => setFormData({ ...formData, dispatch_date: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="stock_received_date">Stock Received Date</Label>
              <Input
                id="stock_received_date"
                type="date"
                value={formData.stock_received_date}
                onChange={(e) => setFormData({ ...formData, stock_received_date: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="stock_checked_date">Stock Checked Date</Label>
              <Input
                id="stock_checked_date"
                type="date"
                value={formData.stock_checked_date}
                onChange={(e) => setFormData({ ...formData, stock_checked_date: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="toi_number">TOI Number</Label>
              <Input
                id="toi_number"
                type="text"
                value={formData.toi_number}
                onChange={(e) => setFormData({ ...formData, toi_number: e.target.value })}
                placeholder="Enter TOI number"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="courier_name">Courier Name</Label>
              <Input
                id="courier_name"
                type="text"
                value={formData.courier_name}
                onChange={(e) => setFormData({ ...formData, courier_name: e.target.value })}
                placeholder="Courier / Transport"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="mailed_date">Mailed Date</Label>
              <Input
                id="mailed_date"
                type="date"
                value={formData.mailed_date}
                onChange={(e) => setFormData({ ...formData, mailed_date: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="proof_url">Proof (Image/PDF URL)</Label>
              <Input
                id="proof_url"
                type="url"
                value={formData.proof_url}
                onChange={(e) => setFormData({ ...formData, proof_url: e.target.value })}
                placeholder="https://..."
              />
            </div>

            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="recovery_action">Recovery Option / Action</Label>
              <Textarea
                id="recovery_action"
                value={formData.recovery_action}
                onChange={(e) => setFormData({ ...formData, recovery_action: e.target.value })}
                placeholder="Recovery steps or claims filed"
                rows={2}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes">Notes</Label>
            <Textarea
              id="notes"
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              placeholder="Additional notes about this order..."
              rows={3}
            />
          </div>

          {error && <div className="rounded-md bg-red-50 p-4 text-sm text-red-800">{error}</div>}

          <div className="flex gap-4">
            <Button type="submit" disabled={isLoading}>
              {isLoading ? "Creating Order..." : "Create Order"}
            </Button>
            <Button type="button" variant="outline" onClick={() => router.back()}>
              Cancel
            </Button>
          </div>
        </CardContent>
      </Card>
    </form>
  )
}
