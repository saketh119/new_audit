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
import { Badge } from "@/components/ui/badge"
import { toast } from "sonner"
import { Trash2, Package, Plus, Minus } from "lucide-react"

interface Customer {
  id: string
  name: string
  mobile_number: string
  credit_limit: number
}

interface LineItem {
  id: string
  product: Product
  quantity: string
  unit_price: string
}

export function DueStockForm({ products, userId }: { products: Product[]; userId: string }) {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)
  const [customers, setCustomers] = useState<Customer[]>([])
  const [lineItems, setLineItems] = useState<LineItem[]>([])
  const [formData, setFormData] = useState({
    customer_id: "",
    upline_name: "",
    upline_id: "",
    recipient_name: "",
    payment_status: "partial",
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
    
    if (!formData.customer_id) {
      toast.error("Please select a customer")
      return
    }
    
    if (lineItems.length === 0) {
      toast.error("Please add at least one product")
      return
    }
    
    setIsLoading(true)

    try {
      const totalValue = getTotalValue()
      if (totalValue <= 0) {
        toast.error("Add at least one product with quantity and price")
        return
      }

      const invalidItems = lineItems.filter((i) => (parseFloat(i.quantity) || 0) <= 0 || (parseFloat(i.unit_price) || 0) <= 0)
      if (invalidItems.length > 0) {
        toast.error("Enter quantity and price for all products")
        return
      }

      const paidAmount = Math.max(parseFloat(formData.paid_amount) || 0, 0)
      const normalizedStatus = (() => {
        if (paidAmount === 0) return "pending"
        if (paidAmount >= totalValue) return "paid"
        return "partial"
      })()

      // Generate unique batch reference for this submission
      const batchReference = `DS-${Date.now()}-${Math.random().toString(36).substring(2, 9).toUpperCase()}`
      
      // Create multiple due stock records, one for each line item
      const promises = lineItems.map(item => 
        fetch("/api/customers/due-stock", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            customer_id: formData.customer_id,
            product_id: item.product.id,
            quantity: parseFloat(item.quantity),
            unit_price: parseFloat(item.unit_price),
            paid_amount: paidAmount,
            total_amount: parseFloat(item.quantity) * parseFloat(item.unit_price),
            payment_status: normalizedStatus,
            payment_date: formData.payment_date,
            due_date: formData.due_date,
            reason: formData.reason,
            delivery_notes: formData.delivery_notes,
            batch_reference: batchReference,
            upline_name: formData.upline_name,
            upline_id: formData.upline_id,
            recipient_name: formData.recipient_name,
          }),
        })
      )
      
      const results = await Promise.all(promises)
      
      // Check if all succeeded
      const failedResults = []
      for (let i = 0; i < results.length; i++) {
        if (!results[i].ok) {
          const errorData = await results[i].json()
          failedResults.push({ index: i, error: errorData.error || 'Unknown error' })
        }
      }
      
      if (failedResults.length > 0) {
        const errorMsg = failedResults.map(f => `Product ${f.index + 1}: ${f.error}`).join('; ')
        throw new Error(errorMsg)
      }

      toast.success(`${lineItems.length} due stock record(s) created successfully!`)

      // Reset form
      setLineItems([])
      setFormData({
        customer_id: "",
        upline_name: "",
        upline_id: "",
        recipient_name: "",
        payment_status: "partial",
        paid_amount: "",
        payment_date: new Date().toISOString().split("T")[0],
        due_date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
        reason: "out_of_stock",
        delivery_notes: "",
      })

      router.refresh()
    } catch (error: any) {
      toast.error(error.message || "Failed to create due stock records")
    } finally {
      setIsLoading(false)
    }
  }

  const [productSearch, setProductSearch] = useState("")
  const filteredProducts = products.filter((p) => {
    const q = productSearch.trim().toLowerCase()
    if (!q) return true
    // Exclude already added products
    if (lineItems.some(item => item.product.id === p.id)) return false
    return (
      p.name.toLowerCase().includes(q) ||
      (p.product_code ?? "").toLowerCase().includes(q)
    )
  })

  const selectedCustomer = customers.find((c) => c.id === formData.customer_id)
  
  const handleProductSelect = (product: Product) => {
    if (lineItems.some(item => item.product.id === product.id)) {
      toast.error("Product already added")
      return
    }
    
    const newItem: LineItem = {
      id: Math.random().toString(),
      product,
      quantity: "1",
      unit_price: (product.distributor_price || product.selling_price).toString()
    }
    
    setLineItems([...lineItems, newItem])
    setProductSearch("")
  }
  
  const handleRemoveItem = (id: string) => {
    setLineItems(lineItems.filter(item => item.id !== id))
  }
  
  const handleUpdateItem = (id: string, field: keyof LineItem, value: any) => {
    setLineItems(lineItems.map(item => 
      item.id === id ? { ...item, [field]: value } : item
    ))
  }
  
  const getTotalValue = () => {
    return lineItems.reduce((sum, item) => {
      const qty = parseFloat(item.quantity) || 0
      const price = parseFloat(item.unit_price) || 0
      return sum + (qty * price)
    }, 0)
  }

  const totalValue = getTotalValue()
  const paidAmount = Math.max(parseFloat(formData.paid_amount) || 0, 0)
  const dueAmount = Math.max(totalValue - paidAmount, 0)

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

            {/* Upline Name */}
            <div className="space-y-2">
              <Label htmlFor="upline_name">Upline Name</Label>
              <Input
                id="upline_name"
                placeholder="Enter upline name"
                value={formData.upline_name}
                onChange={(e) => setFormData({ ...formData, upline_name: e.target.value })}
              />
            </div>

            {/* Upline ID */}
            <div className="space-y-2">
              <Label htmlFor="upline_id">Upline ID</Label>
              <Input
                id="upline_id"
                placeholder="Enter upline ID"
                value={formData.upline_id}
                onChange={(e) => setFormData({ ...formData, upline_id: e.target.value })}
              />
            </div>

            {/* Recipient Name */}
            <div className="space-y-2">
              <Label htmlFor="recipient_name">Recipient Name</Label>
              <Input
                id="recipient_name"
                placeholder="Person who will receive (if different)"
                value={formData.recipient_name}
                onChange={(e) => setFormData({ ...formData, recipient_name: e.target.value })}
              />
              <p className="text-xs text-slate-500">Person who will pick up the delivery (e.g., relative)</p>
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
                        onClick={() => handleProductSelect(product)}
                        className="flex items-center justify-between p-3 cursor-pointer hover:bg-slate-50 border-b last:border-b-0"
                      >
                        <div className="flex-1">
                          <span className="text-sm font-medium">{product.name}</span>
                          <div className="flex gap-4 mt-1 text-xs text-slate-500">
                            <span>Code: {product.product_code || "-"}</span>
                            <span>DP: ₹{product.distributor_price || product.selling_price}</span>
                            <span>PV: {product.pv || 0}</span>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* Added Products List */}
            {lineItems.length > 0 && (
              <div className="md:col-span-2 space-y-3">
                <Label>Added Products ({lineItems.length})</Label>
                <div className="space-y-2">
                  {lineItems.map((item) => (
                    <div key={item.id} className="p-4 border rounded-md bg-slate-50 space-y-3">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <Package className="h-4 w-4 text-slate-400" />
                            <span className="font-medium">{item.product.name}</span>
                          </div>
                          <div className="flex gap-4 mt-1 text-xs text-slate-500">
                            <span>Code: {item.product.product_code || "-"}</span>
                            <span>DP: ₹{item.product.distributor_price || item.product.selling_price}</span>
                            <span>PV: {item.product.pv || 0}</span>
                            <span>Unit: {item.product.unit}</span>
                          </div>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => handleRemoveItem(item.id)}
                          className="text-red-600 hover:text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                      
                      <div className="grid gap-3 md:grid-cols-2">
                        <div>
                          <Label className="text-xs">Quantity *</Label>
                          <div className="flex items-center gap-1">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                const currentQty = parseFloat(item.quantity) || 0
                                if (currentQty > 0) {
                                  handleUpdateItem(item.id, 'quantity', (currentQty - 1).toString())
                                }
                              }}
                              className="h-9 w-9 p-0"
                            >
                              <Minus className="h-3 w-3" />
                            </Button>
                            <Input
                              type="number"
                              step="0.01"
                              min="0"
                              placeholder="Qty"
                              value={item.quantity}
                              onChange={(e) => handleUpdateItem(item.id, 'quantity', e.target.value)}
                              className="flex-1 text-center"
                              required
                            />
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                const currentQty = parseFloat(item.quantity) || 0
                                handleUpdateItem(item.id, 'quantity', (currentQty + 1).toString())
                              }}
                              className="h-9 w-9 p-0"
                            >
                              <Plus className="h-3 w-3" />
                            </Button>
                            <Input 
                              type="text" 
                              disabled 
                              value={item.product.unit} 
                              className="w-16 bg-slate-100 text-xs" 
                            />
                          </div>
                        </div>
                        <div>
                          <Label className="text-xs">Unit Price (DP) *</Label>
                          <Input
                            type="number"
                            step="0.01"
                            min="0"
                            placeholder="Enter unit price"
                            value={item.unit_price}
                            onChange={(e) => handleUpdateItem(item.id, 'unit_price', e.target.value)}
                            required
                          />
                        </div>
                      </div>
                      
                      {item.quantity && item.unit_price && (
                        <div className="pt-2 border-t">
                          <p className="text-sm text-slate-600">
                            Total: <span className="font-semibold text-green-700">₹{(parseFloat(item.quantity) * parseFloat(item.unit_price)).toFixed(2)}</span>
                          </p>
                        </div>
                      )}
                    </div>
                  ))}
                  
                  <div className="p-3 bg-green-50 rounded-md border border-green-200">
                    <p className="text-sm font-semibold text-green-900">
                      Grand Total: ₹{getTotalValue().toFixed(2)}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Unit Price - Hidden */}
            <div className="space-y-2" style={{display: 'none'}}>
              <Label htmlFor="unit_price">Unit Price *</Label>
              <Input
                id="unit_price"
                type="number"
                step="0.01"
                min="0"
                placeholder="Enter unit price"
                value=""
                disabled
              />
            </div>

            {/* Payment Status */}
            <div className="space-y-2">
              <Label htmlFor="payment_status">Payment Status</Label>
              <Select
                value={formData.payment_status}
                onValueChange={(value: "paid" | "pending" | "partial") => setFormData({ ...formData, payment_status: value })}
              >
                <SelectTrigger id="payment_status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="partial">Partial Paid</SelectItem>
                  <SelectItem value="paid">Paid in Full</SelectItem>
                  <SelectItem value="pending">Unpaid / Pending</SelectItem>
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
                onWheel={(e) => e.currentTarget.blur()}
              />
              <p className="text-xs text-slate-500">Due amount updates automatically from total.</p>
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
          {selectedCustomer && (
            <div className="rounded-lg bg-slate-50 p-4">
              <div className="grid gap-2 md:grid-cols-2">
                <div>
                  <p className="text-sm text-slate-600">Customer Credit Limit</p>
                  <p className="text-xl font-semibold text-slate-900">₹{selectedCustomer.credit_limit.toLocaleString()}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-sm text-slate-600">Payment Summary</p>
                  <p className="text-sm text-slate-700">Total: ₹{totalValue.toFixed(2)}</p>
                  <p className="text-sm text-slate-700">Paid: ₹{paidAmount.toFixed(2)}</p>
                  <p className="text-sm font-semibold text-amber-700">Due: ₹{dueAmount.toFixed(2)}</p>
                </div>
              </div>
            </div>
          )}

          <Button type="submit" disabled={isLoading || lineItems.length === 0} className="w-full">
            {isLoading ? "Creating..." : "Record Due Stock"}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
