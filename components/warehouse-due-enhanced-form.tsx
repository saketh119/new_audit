"use client"

import { useState } from "react"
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
import { AlertTriangle, Package, Calendar, Clock, FileText, CheckCircle2, AlertCircle, Warehouse } from "lucide-react"
import { formatINR } from "@/lib/currency"

interface WarehouseDueEnhancedFormProps {
  products: Product[]
  userId: string
}

export function WarehouseDueEnhancedForm({ products, userId }: WarehouseDueEnhancedFormProps) {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null)
  const [formData, setFormData] = useState({
    product_id: "",
    quantity: "",
    shortage_date: new Date().toISOString().split("T")[0],
    shortage_time: new Date().toTimeString().slice(0, 5), // HH:MM format
    stn_number: "", // Stock Transfer Note number
    expected_delivery_date: "",
    warehouse_name: "",
    contact_person: "",
    contact_mobile: "",
    reason: "",
    notes: "",
  })

  // Handle product selection
  const handleProductChange = (productId: string) => {
    const product = products.find((p) => p.id === productId)
    setSelectedProduct(product || null)
    setFormData({ ...formData, product_id: productId })
  }

  // Calculate values
  const quantity = parseFloat(formData.quantity) || 0
  const dp = selectedProduct?.distributor_price || 0
  const mrp = selectedProduct?.selling_price || 0
  const shortageValue = quantity * dp
  const mrpValue = quantity * mrp

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError(null)
    setSuccess(false)

    // Validation
    if (!formData.product_id || !formData.quantity || !formData.stn_number) {
      setError("Please fill in all required fields (Product, Quantity, STN Number)")
      setIsLoading(false)
      return
    }

    try {
      // Insert warehouse due/shortage entry
      const { error: insertError } = await supabase.from("warehouse_due_shortage").insert({
        product_id: formData.product_id,
        quantity_due: parseFloat(formData.quantity),
        shortage_date: formData.shortage_date,
        shortage_time: formData.shortage_time,
        stn_number: formData.stn_number,
        expected_delivery_date: formData.expected_delivery_date || null,
        warehouse_name: formData.warehouse_name || null,
        contact_person: formData.contact_person || null,
        contact_mobile: formData.contact_mobile || null,
        unit_price: dp,
        total_value: shortageValue,
        mrp_value: mrpValue,
        reason: formData.reason || null,
        notes: formData.notes || null,
        created_by: userId,
        status: "pending", // pending, partially_received, received
      })

      if (insertError) throw insertError

      setSuccess(true)
      // Reset form
      setFormData({
        product_id: "",
        quantity: "",
        shortage_date: new Date().toISOString().split("T")[0],
        shortage_time: new Date().toTimeString().slice(0, 5),
        stn_number: "",
        expected_delivery_date: "",
        warehouse_name: "",
        contact_person: "",
        contact_mobile: "",
        reason: "",
        notes: "",
      })
      setSelectedProduct(null)

      // Refresh page after 1.5 seconds
      setTimeout(() => {
        router.refresh()
      }, 1500)
    } catch (err: any) {
      setError(err.message || "Failed to add warehouse due/shortage entry")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Card className="border-l-4 border-l-amber-400">
      <CardHeader className="bg-gradient-to-r from-slate-50 to-slate-100 pb-4">
        <div className="flex items-start justify-between">
          <div>
            <CardTitle className="text-base font-medium text-slate-800 flex items-center gap-2">
              <Warehouse className="h-5 w-5 text-slate-600" />
              Warehouse Due / Shortage Entry
            </CardTitle>
            <CardDescription className="mt-2 text-sm">
              <strong className="text-amber-700">EVENT TIME ENTRY:</strong> Record immediately
              when stock shortage is detected after receiving stock.
            </CardDescription>
          </div>
          <Badge variant="outline" className="bg-amber-50 text-amber-800 border-amber-300">
            Event Time Entry
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-6 pt-6">
        {/* Product & Quantity Section */}
        <div className="space-y-4 p-4 bg-slate-50 rounded-lg border border-slate-200">
          <Label className="text-base font-semibold flex items-center gap-2">
            <Package className="h-4 w-4" />
            Product Details
          </Label>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="product">
                Product <span className="text-red-600">*</span>
              </Label>
              <Select value={formData.product_id} onValueChange={handleProductChange}>
                <SelectTrigger>
                  <SelectValue placeholder="Select product" />
                </SelectTrigger>
                <SelectContent>
                  {products.map((product) => (
                    <SelectItem key={product.id} value={product.id}>
                      {product.name} - {product.product_code || "N/A"}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="quantity">
                Shortage Quantity <span className="text-red-600">*</span>
              </Label>
              <Input
                id="quantity"
                type="number"
                step="0.01"
                value={formData.quantity}
                onChange={(e) => setFormData({ ...formData, quantity: e.target.value })}
                placeholder="0.00"
              />
            </div>
          </div>

          {/* Auto-calculated Values */}
          {selectedProduct && quantity > 0 && (
            <div className="grid grid-cols-3 gap-4 p-4 bg-orange-50 rounded-lg border-2 border-orange-200">
              <div>
                <p className="text-xs text-orange-700 font-medium">Shortage Value (DP)</p>
                <p className="font-bold text-lg text-orange-900">{formatINR(shortageValue)}</p>
              </div>
              <div>
                <p className="text-xs text-orange-700 font-medium">MRP Value</p>
                <p className="font-bold text-lg text-orange-900">{formatINR(mrpValue)}</p>
              </div>
              <div>
                <p className="text-xs text-orange-700 font-medium">Unit DP</p>
                <p className="font-bold text-lg text-orange-900">{formatINR(dp)}</p>
              </div>
            </div>
          )}

          {/* Product Info Display */}
          {selectedProduct && (
            <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
              <p className="text-sm text-blue-900">
                <strong>Product Code:</strong> {selectedProduct.product_code || "N/A"} • 
                <strong className="ml-2">Category:</strong> {selectedProduct.category || "N/A"} • 
                <strong className="ml-2">Unit:</strong> {selectedProduct.unit || "N/A"}
              </p>
            </div>
          )}
        </div>

        {/* Date, Time & STN Number */}
        <div className="space-y-4 p-4 bg-amber-50 rounded-lg border-2 border-amber-200">
          <Label className="text-base font-semibold flex items-center gap-2 text-amber-900">
            <FileText className="h-4 w-4" />
            Shortage Details (Required)
          </Label>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="shortage_date" className="flex items-center gap-2">
                <Calendar className="h-4 w-4" />
                Shortage Date <span className="text-red-600">*</span>
              </Label>
              <Input
                id="shortage_date"
                type="date"
                value={formData.shortage_date}
                onChange={(e) => setFormData({ ...formData, shortage_date: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="shortage_time" className="flex items-center gap-2">
                <Clock className="h-4 w-4" />
                Shortage Time <span className="text-red-600">*</span>
              </Label>
              <Input
                id="shortage_time"
                type="time"
                value={formData.shortage_time}
                onChange={(e) => setFormData({ ...formData, shortage_time: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="stn_number">
                STN Number <span className="text-red-600">*</span>
              </Label>
              <Input
                id="stn_number"
                value={formData.stn_number}
                onChange={(e) => setFormData({ ...formData, stn_number: e.target.value })}
                placeholder="Stock Transfer Note #"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="expected_delivery_date">Expected Delivery Date</Label>
            <Input
              id="expected_delivery_date"
              type="date"
              value={formData.expected_delivery_date}
              onChange={(e) => setFormData({ ...formData, expected_delivery_date: e.target.value })}
            />
          </div>
        </div>

        {/* Warehouse Contact Details */}
        <div className="space-y-4 p-4 bg-slate-50 rounded-lg border border-slate-200">
          <Label className="text-base font-semibold">Warehouse Contact Information</Label>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="warehouse_name">Warehouse Name</Label>
              <Input
                id="warehouse_name"
                value={formData.warehouse_name}
                onChange={(e) => setFormData({ ...formData, warehouse_name: e.target.value })}
                placeholder="Warehouse name"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="contact_person">Contact Person</Label>
              <Input
                id="contact_person"
                value={formData.contact_person}
                onChange={(e) => setFormData({ ...formData, contact_person: e.target.value })}
                placeholder="Person name"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="contact_mobile">Contact Mobile</Label>
              <Input
                id="contact_mobile"
                type="tel"
                value={formData.contact_mobile}
                onChange={(e) => setFormData({ ...formData, contact_mobile: e.target.value })}
                placeholder="Mobile number"
              />
            </div>
          </div>
        </div>

        {/* Reason & Notes */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="reason">Shortage Reason</Label>
            <Select value={formData.reason} onValueChange={(value) => setFormData({ ...formData, reason: value })}>
              <SelectTrigger>
                <SelectValue placeholder="Select reason (optional)" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="delayed_delivery">Delayed Delivery</SelectItem>
                <SelectItem value="partial_shipment">Partial Shipment</SelectItem>
                <SelectItem value="stock_unavailable">Stock Unavailable</SelectItem>
                <SelectItem value="transport_issue">Transport Issue</SelectItem>
                <SelectItem value="order_pending">Order Pending</SelectItem>
                <SelectItem value="quality_issue">Quality Issue (Rejected)</SelectItem>
                <SelectItem value="other">Other</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes">Additional Notes</Label>
            <Textarea
              id="notes"
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              placeholder="Any additional information..."
              rows={3}
            />
          </div>
        </div>

        {/* Error/Success Messages */}
        {error && (
          <div className="p-4 bg-red-50 border border-red-200 rounded-lg flex items-start gap-3">
            <AlertCircle className="h-5 w-5 text-red-600 mt-0.5" />
            <p className="text-sm text-red-900">{error}</p>
          </div>
        )}

        {success && (
          <div className="p-4 bg-green-50 border border-green-200 rounded-lg flex items-start gap-3">
            <CheckCircle2 className="h-5 w-5 text-green-600 mt-0.5" />
            <p className="text-sm text-green-900">Warehouse due/shortage entry recorded successfully!</p>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex gap-3 pt-4 border-t">
          <Button type="button" variant="outline" onClick={() => router.back()} disabled={isLoading}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={isLoading} className="flex-1 bg-slate-900 hover:bg-slate-800">
            {isLoading ? "Recording..." : "Record Warehouse Due/Shortage"}
          </Button>
        </div>

        {/* Info Box */}
        <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
          <p className="text-sm text-slate-700">
            <strong>Auto-Adjusted in Audit:</strong> This entry will be automatically shown as
            "Warehouse Due/Shortage" during audit calculations.
          </p>
          <p className="text-sm text-slate-700">
            <strong>Auto-Removal:</strong> Products will be automatically removed from this list
            after receiving the stock from warehouse.
          </p>
          <p className="text-sm text-slate-700">
            <strong>SMS Notification:</strong> Automated SMS will be sent to warehouse contact
            number as reminder.
          </p>
          <p className="text-sm text-slate-700">
            <strong>Status Tracking:</strong> Status changes from Pending to Partially Received to
            Received based on deliveries.
          </p>
        </div>
      </CardContent>
    </Card>
  )
}
