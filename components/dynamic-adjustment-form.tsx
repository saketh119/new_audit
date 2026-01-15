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
import { RefreshCw, Package, Calendar, FileText, CheckCircle2, AlertCircle, TrendingUp, TrendingDown } from "lucide-react"
import { formatINR } from "@/lib/currency"

interface DynamicAdjustmentFormProps {
  products: Product[]
  userId: string
}

export function DynamicAdjustmentForm({ products, userId }: DynamicAdjustmentFormProps) {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null)
  const [formData, setFormData] = useState({
    product_id: "",
    adjustment_type: "", // increase, decrease
    quantity: "",
    adjustment_date: new Date().toISOString().split("T")[0],
    invoice_number: "", // Billing adjustment number / invoice number
    adjustment_reason: "",
    reference_type: "", // billing_correction, return_adjustment, price_correction, warehouse_transfer, inventory_correction
    original_invoice: "",
    customer_name: "",
    warehouse_name: "",
    expected_resolution_date: "",
    description: "",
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
  const adjustmentValue = quantity * dp
  const mrpValue = quantity * mrp

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError(null)
    setSuccess(false)

    // Validation
    if (!formData.product_id || !formData.quantity || !formData.adjustment_type || !formData.invoice_number) {
      setError("Please fill in all required fields (Product, Quantity, Type, Invoice Number)")
      setIsLoading(false)
      return
    }

    try {
      // Insert dynamic/billing adjustment entry
      const { error: insertError } = await supabase.from("dynamic_billing_adjustment").insert({
        product_id: formData.product_id,
        adjustment_type: formData.adjustment_type,
        quantity_adjusted: parseFloat(formData.quantity),
        adjustment_date: formData.adjustment_date,
        invoice_number: formData.invoice_number,
        adjustment_reason: formData.adjustment_reason || null,
        reference_type: formData.reference_type || null,
        original_invoice: formData.original_invoice || null,
        customer_name: formData.customer_name || null,
        warehouse_name: formData.warehouse_name || null,
        expected_resolution_date: formData.expected_resolution_date || null,
        unit_price: dp,
        adjustment_value: adjustmentValue,
        mrp_value: mrpValue,
        description: formData.description || null,
        notes: formData.notes || null,
        created_by: userId,
        status: "pending", // pending, in_progress, resolved
      })

      if (insertError) throw insertError

      setSuccess(true)
      // Reset form
      setFormData({
        product_id: "",
        adjustment_type: "",
        quantity: "",
        adjustment_date: new Date().toISOString().split("T")[0],
        invoice_number: "",
        adjustment_reason: "",
        reference_type: "",
        original_invoice: "",
        customer_name: "",
        warehouse_name: "",
        expected_resolution_date: "",
        description: "",
        notes: "",
      })
      setSelectedProduct(null)

      // Refresh page after 1.5 seconds
      setTimeout(() => {
        router.refresh()
      }, 1500)
    } catch (err: any) {
      setError(err.message || "Failed to add dynamic/billing adjustment entry")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Card className="border-l-4 border-l-blue-400">
      <CardHeader className="bg-gradient-to-r from-slate-50 to-slate-100 pb-4">
        <div className="flex items-start justify-between">
          <div>
            <CardTitle className="text-base font-medium text-slate-800 flex items-center gap-2">
              <RefreshCw className="h-5 w-5 text-slate-600" />
              Dynamic / Billing Adjustment
            </CardTitle>
            <CardDescription className="mt-2 text-sm">
              <strong className="text-blue-700">EVENT TIME ENTRY:</strong> Record immediately
              after dynamic or billing adjustment.
            </CardDescription>
          </div>
          <Badge variant="outline" className="bg-blue-50 text-blue-800 border-blue-300">
            Event Time Entry
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-6 pt-6">
        {/* Adjustment Type & Date Section */}
        <div className="space-y-4 p-4 bg-blue-50 rounded-lg border-2 border-blue-200">
          <Label className="text-base font-semibold flex items-center gap-2 text-blue-900">
            <FileText className="h-4 w-4" />
            Adjustment Details (Required)
          </Label>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="adjustment_type">
                Adjustment Type <span className="text-red-600">*</span>
              </Label>
              <Select
                value={formData.adjustment_type}
                onValueChange={(value) => setFormData({ ...formData, adjustment_type: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="increase">
                    <div className="flex items-center gap-2">
                      <TrendingUp className="h-4 w-4 text-green-600" />
                      Increase (Add Stock)
                    </div>
                  </SelectItem>
                  <SelectItem value="decrease">
                    <div className="flex items-center gap-2">
                      <TrendingDown className="h-4 w-4 text-red-600" />
                      Decrease (Reduce Stock)
                    </div>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="adjustment_date" className="flex items-center gap-2">
                <Calendar className="h-4 w-4" />
                Adjustment Date <span className="text-red-600">*</span>
              </Label>
              <Input
                id="adjustment_date"
                type="date"
                value={formData.adjustment_date}
                onChange={(e) => setFormData({ ...formData, adjustment_date: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="invoice_number">
                Invoice / Adjustment Number <span className="text-red-600">*</span>
              </Label>
              <Input
                id="invoice_number"
                value={formData.invoice_number}
                onChange={(e) => setFormData({ ...formData, invoice_number: e.target.value })}
                placeholder="INV-2026-001"
              />
            </div>
          </div>
        </div>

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
                Adjustment Quantity <span className="text-red-600">*</span>
              </Label>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setFormData({ ...formData, quantity: Math.max(0, parseInt(formData.quantity || "0") - 1).toString() })}
                  className="h-10 w-10 p-0"
                >
                  −
                </Button>
                <Input
                  id="quantity"
                  type="number"
                  step="1"
                  min="0"
                  value={formData.quantity}
                  onChange={(e) => {
                    const val = e.target.value
                    const parsed = val ? Math.max(0, Math.floor(parseFloat(val))).toString() : ""
                    setFormData({ ...formData, quantity: parsed })
                  }}
                  placeholder="0"
                  className="text-center"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setFormData({ ...formData, quantity: (parseInt(formData.quantity || "0") + 1).toString() })}
                  className="h-10 w-10 p-0"
                >
                  +
                </Button>
              </div>
            </div>
          </div>

          {/* Auto-calculated Values */}
          {selectedProduct && quantity > 0 && (
            <div className={`grid grid-cols-3 gap-4 p-4 rounded-lg border-2 ${
              formData.adjustment_type === "increase" 
                ? "bg-green-50 border-green-200" 
                : "bg-red-50 border-red-200"
            }`}>
              <div>
                <p className={`text-xs font-medium ${
                  formData.adjustment_type === "increase" ? "text-green-700" : "text-red-700"
                }`}>
                  {formData.adjustment_type === "increase" ? "↑ Add" : "↓ Reduce"} Value (DP)
                </p>
                <p className={`font-bold text-lg ${
                  formData.adjustment_type === "increase" ? "text-green-900" : "text-red-900"
                }`}>
                  {formData.adjustment_type === "increase" ? "+" : "-"}{formatINR(adjustmentValue)}
                </p>
              </div>
              <div>
                <p className={`text-xs font-medium ${
                  formData.adjustment_type === "increase" ? "text-green-700" : "text-red-700"
                }`}>
                  MRP Value
                </p>
                <p className={`font-bold text-lg ${
                  formData.adjustment_type === "increase" ? "text-green-900" : "text-red-900"
                }`}>
                  {formatINR(mrpValue)}
                </p>
              </div>
              <div>
                <p className={`text-xs font-medium ${
                  formData.adjustment_type === "increase" ? "text-green-700" : "text-red-700"
                }`}>
                  Unit DP
                </p>
                <p className={`font-bold text-lg ${
                  formData.adjustment_type === "increase" ? "text-green-900" : "text-red-900"
                }`}>
                  {formatINR(dp)}
                </p>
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

        {/* Reference Type & Reason */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="reference_type">Reference Type</Label>
            <Select
              value={formData.reference_type}
              onValueChange={(value) => setFormData({ ...formData, reference_type: value })}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select reference type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="billing_correction">Billing Correction</SelectItem>
                <SelectItem value="return_adjustment">Return Adjustment</SelectItem>
                <SelectItem value="price_correction">Price Correction</SelectItem>
                <SelectItem value="warehouse_transfer">Warehouse Transfer</SelectItem>
                <SelectItem value="inventory_correction">Inventory Correction</SelectItem>
                <SelectItem value="system_error">System Error Fix</SelectItem>
                <SelectItem value="other">Other</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="adjustment_reason">Adjustment Reason</Label>
            <Input
              id="adjustment_reason"
              value={formData.adjustment_reason}
              onChange={(e) => setFormData({ ...formData, adjustment_reason: e.target.value })}
              placeholder="Brief reason for adjustment"
            />
          </div>
        </div>

        {/* Additional Reference Fields */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-2">
            <Label htmlFor="original_invoice">Original Invoice Number</Label>
            <Input
              id="original_invoice"
              value={formData.original_invoice}
              onChange={(e) => setFormData({ ...formData, original_invoice: e.target.value })}
              placeholder="Original invoice #"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="customer_name">Customer Name (if applicable)</Label>
            <Input
              id="customer_name"
              value={formData.customer_name}
              onChange={(e) => setFormData({ ...formData, customer_name: e.target.value })}
              placeholder="Customer name"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="warehouse_name">Warehouse Name (if applicable)</Label>
            <Input
              id="warehouse_name"
              value={formData.warehouse_name}
              onChange={(e) => setFormData({ ...formData, warehouse_name: e.target.value })}
              placeholder="Warehouse name"
            />
          </div>
        </div>

        {/* Resolution & Notes */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="expected_resolution_date">Expected Resolution Date</Label>
            <Input
              id="expected_resolution_date"
              type="date"
              value={formData.expected_resolution_date}
              onChange={(e) => setFormData({ ...formData, expected_resolution_date: e.target.value })}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Detailed Description</Label>
            <Textarea
              id="description"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Detailed explanation of adjustment..."
              rows={3}
            />
          </div>
        </div>

        {/* Additional Notes */}
        <div className="space-y-2">
          <Label htmlFor="notes">Additional Notes</Label>
          <Textarea
            id="notes"
            value={formData.notes}
            onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
            placeholder="Any additional information..."
            rows={2}
          />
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
            <p className="text-sm text-green-900">
              Dynamic/billing adjustment entry recorded successfully!
            </p>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex gap-3 pt-4 border-t">
          <Button type="button" variant="outline" onClick={() => router.back()} disabled={isLoading}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={isLoading} className="flex-1 bg-slate-900 hover:bg-slate-800">
            {isLoading ? "Recording..." : "Record Adjustment"}
          </Button>
        </div>

        {/* Info Box */}
        <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
          <p className="text-sm text-slate-700">
            <strong>Auto-Adjusted in Audit:</strong> This entry will be automatically shown as
            "Dynamic/Billing Adjustment" during audit calculations.
          </p>
          <p className="text-sm text-slate-700">
            <strong>Auto-Removal:</strong> Products will be automatically removed from this
            category after receiving products from warehouse (for warehouse transfers).
          </p>
          <p className="text-sm text-slate-700">
            <strong>Impact:</strong> Increase adjustments add to stock, decrease adjustments
            reduce stock in audit calculations.
          </p>
          <p className="text-sm text-slate-700">
            <strong>Audit Trail:</strong> All adjustments are logged with invoice numbers and
            reasons for accountability.
          </p>
        </div>
      </CardContent>
    </Card>
  )
}
