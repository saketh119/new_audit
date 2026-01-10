"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { supabase } from "@/lib/supabase/client"
import type { Product } from "@/lib/types"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { toast } from "sonner"

interface Customer {
  id: string
  name: string
  mobile_number: string
  credit_limit: number
}

export function DueStockForm({ products, userId }: { products: Product[]; userId: string }) {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)
  const [customers, setCustomers] = useState<Customer[]>([])
  const [formData, setFormData] = useState({
    customer_id: "",
    product_id: "",
    quantity: "",
    unit_price: "",
    payment_status: "paid",
    paid_amount: "",
    payment_date: new Date().toISOString().split("T")[0],
    due_date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split("T")[0], // 7 days from now
    reason: "out_of_stock",
    delivery_notes: "",
  })

  useEffect(() => {
    const fetchCustomers = async () => {
      const { data } = await supabase
        .from("customers")
        .select("id, name, mobile_number, credit_limit")
        .order("name")

      if (data) {
        setCustomers(data)
      }
    }

    fetchCustomers()
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)

    try {
      const response = await fetch("/api/customers/due-stock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...formData,
          quantity: parseFloat(formData.quantity),
          unit_price: parseFloat(formData.unit_price),
          paid_amount: parseFloat(formData.paid_amount) || 0,
        }),
      })

      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.error)
      }

      toast.success("Due stock record created successfully!")

      // Reset form
      setFormData({
        customer_id: "",
        product_id: "",
        quantity: "",
        unit_price: "",
        payment_status: "paid",
        paid_amount: "",
        payment_date: new Date().toISOString().split("T")[0],
        due_date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
        reason: "out_of_stock",
        delivery_notes: "",
      })

      router.refresh()
    } catch (error: any) {
      toast.error(error.message || "Failed to create due stock record")
    } finally {
      setIsLoading(false)
    }
  }

  const [productSearch, setProductSearch] = useState("")
  const filteredProducts = products.filter((p) => {
    const q = productSearch.trim().toLowerCase()
    if (!q) return true
    return (
      p.name.toLowerCase().includes(q) ||
      (p.product_code ?? "").toLowerCase().includes(q)
    )
  })

  const selectedProduct = products.find((p) => p.id === formData.product_id)
  const selectedCustomer = customers.find((c) => c.id === formData.customer_id)

  return (
    <Card>
      <CardHeader>
        <CardTitle>Record Customer Due Stock</CardTitle>
        <CardDescription>Register a product payment pending delivery</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2">
            {/* Customer Selection */}
            <div className="space-y-2">
              <Label htmlFor="customer">Customer *</Label>
              <Select value={formData.customer_id} onValueChange={(value) => setFormData({ ...formData, customer_id: value })}>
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

            {/* Product Selection + Search */}
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="product">Add products (search by name or code)</Label>
              <Input
                id="product_search"
                placeholder="Search product name or code"
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                className="w-full"
              />
              {productSearch.trim() && (
                <div className="border rounded-md max-h-48 overflow-y-auto">
                  {filteredProducts.length === 0 ? (
                    <div className="p-4 text-sm text-slate-500 text-center">No products found</div>
                  ) : (
                    filteredProducts.map((product) => (
                      <div
                        key={product.id}
                        onClick={() => {
                          setFormData({ ...formData, product_id: product.id, unit_price: product.distributor_price?.toString() || product.selling_price.toString() })
                          setProductSearch("")
                        }}
                        className={`flex items-center justify-between p-3 cursor-pointer hover:bg-slate-50 border-b last:border-b-0 ${
                          formData.product_id === product.id ? "bg-blue-50" : ""
                        }`}
                      >
                        <span className="text-sm font-medium">{product.name}</span>
                        <span className="text-sm text-slate-500">{product.product_code || "-"}</span>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* Quantity */}
            <div className="space-y-2">
              <Label htmlFor="quantity">Quantity *</Label>
              <div className="flex gap-2">
                <Input
                  id="quantity"
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="Enter quantity"
                  value={formData.quantity}
                  onChange={(e) => setFormData({ ...formData, quantity: e.target.value })}
                  required
                />
                <Input type="text" disabled value={selectedProduct?.unit || "unit"} className="w-20 bg-slate-50" />
              </div>
            </div>

            {/* Unit Price */}
            <div className="space-y-2">
              <Label htmlFor="unit_price">Unit Price *</Label>
              <Input
                id="unit_price"
                type="number"
                step="0.01"
                min="0"
                placeholder="Enter unit price"
                value={formData.unit_price}
                onChange={(e) => setFormData({ ...formData, unit_price: e.target.value })}
                required
              />
            </div>

            {/* Payment Status */}
            <div className="space-y-2">
              <Label htmlFor="payment_status">Payment Status</Label>
              <Select
                value={formData.payment_status}
                onValueChange={(value: "paid" | "pending") => setFormData({ ...formData, payment_status: value })}
              >
                <SelectTrigger id="payment_status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="paid">Paid</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Paid Amount */}
            <div className="space-y-2">
              <Label htmlFor="paid_amount">Paid Amount</Label>
              <Input
                id="paid_amount"
                type="number"
                step="0.01"
                min="0"
                placeholder="0.00"
                value={formData.paid_amount}
                onChange={(e) => setFormData({ ...formData, paid_amount: e.target.value })}
              />
            </div>

            {/* Payment Date */}
            <div className="space-y-2">
              <Label htmlFor="payment_date">Payment Date</Label>
              <Input
                id="payment_date"
                type="date"
                value={formData.payment_date}
                onChange={(e) => setFormData({ ...formData, payment_date: e.target.value })}
              />
            </div>

            {/* Due Date */}
            <div className="space-y-2">
              <Label htmlFor="due_date">Expected Delivery Date *</Label>
              <Input
                id="due_date"
                type="date"
                value={formData.due_date}
                onChange={(e) => setFormData({ ...formData, due_date: e.target.value })}
                required
              />
            </div>

            {/* Reason */}
            <div className="space-y-2">
              <Label htmlFor="reason">Reason</Label>
              <Select
                value={formData.reason}
                onValueChange={(value) => setFormData({ ...formData, reason: value })}
              >
                <SelectTrigger id="reason">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="out_of_stock">Out of Stock</SelectItem>
                  <SelectItem value="pre_order">Pre-Order</SelectItem>
                  <SelectItem value="special_order">Special Order</SelectItem>
                  <SelectItem value="damaged_replacement">Damaged Replacement</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Delivery Notes */}
          <div className="space-y-2">
            <Label htmlFor="delivery_notes">Delivery Notes</Label>
            <Textarea
              id="delivery_notes"
              placeholder="Any special instructions or notes for delivery..."
              value={formData.delivery_notes}
              onChange={(e) => setFormData({ ...formData, delivery_notes: e.target.value })}
              rows={3}
            />
          </div>

          {/* Summary */}
          {formData.quantity && formData.unit_price && (
            <div className="rounded-lg bg-slate-50 p-4">
              <div className="grid gap-2 md:grid-cols-2">
                <div>
                  <p className="text-sm text-slate-600">Total Amount</p>
                  <p className="text-xl font-semibold text-slate-900">
                    ₹{(parseFloat(formData.quantity) * parseFloat(formData.unit_price)).toFixed(2)}
                  </p>
                </div>
                {selectedCustomer && (
                  <div>
                    <p className="text-sm text-slate-600">Customer Credit Limit</p>
                    <p className="text-xl font-semibold text-slate-900">₹{selectedCustomer.credit_limit.toLocaleString()}</p>
                  </div>
                )}
              </div>
            </div>
          )}

          <Button type="submit" disabled={isLoading} className="w-full">
            {isLoading ? "Creating..." : "Record Due Stock"}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
