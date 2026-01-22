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
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Search, Plus, Trash2, Upload, Package, AlertTriangle, Minus, X } from "lucide-react"
import { toast } from "sonner"
import { formatINR } from "@/lib/currency"

// Due Type Options with descriptions
const dueTypeOptions = [
  { 
    value: "shortage_after_receive_loose", 
    label: "Shortage After Stock Received - Loose Stock",
    description: "Individual items missing after receiving stock"
  },
  { 
    value: "shortage_after_receive_box", 
    label: "Shortage After Stock Received - Full Box",
    description: "Complete box/carton missing after receiving stock"
  },
  { 
    value: "full_box_shortage", 
    label: "Full Box Shortage (Courier)",
    description: "Entire box missing when courier arrives"
  },
  { 
    value: "damage_in_transit", 
    label: "Damage in Transit (Courier)",
    description: "Items damaged during courier transport"
  },
]

// Warehouse name options
const warehouseOptions = [
  { value: "vestige_main", label: "Vestige Main Warehouse" },
  { value: "vestige_regional", label: "Vestige Regional Warehouse" },
  { value: "other", label: "Other (Enter Manually)" },
]

interface ProductLineItem {
  id: string
  product: Product
  quantity: string
  unit_price: string
  notes: string
}

interface WarehouseDueComprehensiveFormProps {
  products: Product[]
  userId: string
}

export function WarehouseDueComprehensiveForm({ products, userId }: WarehouseDueComprehensiveFormProps) {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  
  // Product search
  const [productSearch, setProductSearch] = useState("")
  const [searchOpen, setSearchOpen] = useState(false)
  const [highlightedIndex, setHighlightedIndex] = useState(0)
  
  // Product line items
  const [lineItems, setLineItems] = useState<ProductLineItem[]>([])
  
  // Form data
  const [formData, setFormData] = useState({
    due_type: "",
    supplier: "Vestige",
    warehouse_option: "",
    warehouse_name: "",
    dispatch_date: "",
    stock_received_date: "",
    stock_checked_date: new Date().toISOString().split("T")[0],
    toi_number: "",
    courier_name: "",
    received_with_other_stock: "no",
    stock_received_invoice: "",
    mailed_date: "",
    proof_url: "",
    notes: "",
  })

  // Filter products based on search
  const filteredProducts = products.filter(
    (product) =>
      productSearch &&
      (product.name.toLowerCase().includes(productSearch.toLowerCase()) ||
        product.product_code?.toLowerCase().includes(productSearch.toLowerCase()))
  )

  // Add product to line items
  const handleAddProduct = (product: Product) => {
    if (lineItems.some((item) => item.product.id === product.id)) {
      toast.error("Product already added")
      return
    }
    
    const newItem: ProductLineItem = {
      id: Math.random().toString(36).substr(2, 9),
      product,
      quantity: "",
      unit_price: (product.distributor_price || 0).toString(),
      notes: "",
    }
    setLineItems([...lineItems, newItem])
    setProductSearch("")
    setSearchOpen(false)
  }

  // Remove product from line items
  const handleRemoveProduct = (id: string) => {
    setLineItems(lineItems.filter((item) => item.id !== id))
  }

  // Update line item
  const handleUpdateLineItem = (id: string, field: keyof ProductLineItem, value: string) => {
    setLineItems(
      lineItems.map((item) =>
        item.id === id ? { ...item, [field]: value } : item
      )
    )
  }

  // Calculate totals
  const calculateTotals = () => {
    const totalQuantity = lineItems.reduce((sum, item) => sum + (parseFloat(item.quantity) || 0), 0)
    const totalValue = lineItems.reduce(
      (sum, item) => sum + (parseFloat(item.quantity) || 0) * (parseFloat(item.unit_price) || 0),
      0
    )
    return { totalQuantity, totalValue }
  }

  // Handle form submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError(null)
    setSuccess(false)

    // Validation
    if (!formData.due_type) {
      setError("Please select a type of warehouse due")
      setIsLoading(false)
      return
    }

    if (!formData.warehouse_option) {
      setError("Please select a warehouse")
      setIsLoading(false)
      return
    }

    if (formData.warehouse_option === "other" && !formData.warehouse_name) {
      setError("Please enter warehouse name")
      setIsLoading(false)
      return
    }

    if (!formData.dispatch_date) {
      setError("Dispatch date is required")
      setIsLoading(false)
      return
    }

    if (lineItems.length === 0) {
      setError("Please add at least one product")
      setIsLoading(false)
      return
    }

    const invalidItems = lineItems.filter(
      (item) => !item.quantity || parseFloat(item.quantity) <= 0
    )
    if (invalidItems.length > 0) {
      setError("Please enter valid quantities for all products")
      setIsLoading(false)
      return
    }

    try {
      const { totalQuantity, totalValue } = calculateTotals()

      // Insert main warehouse due entry
      const { data: dueEntry, error: dueError } = await supabase
        .from("warehouse_due")
        .insert({
          due_type: formData.due_type,
          warehouse_id: null,
          warehouse_name: formData.warehouse_name || null,
          dispatch_date: formData.dispatch_date,
          stock_received_date: formData.stock_received_date || null,
          courier_name: formData.courier_name || null,
          received_with_other_stock: formData.received_with_other_stock,
          stock_received_invoice: formData.stock_received_invoice || null,
          stock_checked_date: formData.stock_checked_date || null,
          toi_number: formData.toi_number || null,
          mailed_date: formData.mailed_date || null,
          proof_url: formData.proof_url || null,
          total_quantity: totalQuantity,
          total_value: totalValue,
          recovery_status: "pending",
          audit_classification: "due",
          notes: formData.notes || null,
          created_by: userId,
        })
        .select()
        .single()

      if (dueError) throw dueError

      // Insert product line items
      const productInserts = lineItems.map((item) => ({
        warehouse_due_id: dueEntry.id,
        product_id: item.product.id,
        product_name: item.product.name,
        product_code: item.product.product_code,
        quantity: parseFloat(item.quantity),
        unit_price: parseFloat(item.unit_price),
        notes: item.notes || null,
      }))

      const { error: productsError } = await supabase
        .from("warehouse_due_products")
        .insert(productInserts)

      if (productsError) {
        // Rollback main entry
        await supabase.from("warehouse_due").delete().eq("id", dueEntry.id)
        throw productsError
      }

      setSuccess(true)
      toast.success("Warehouse due entry created successfully")

      // Reset form
      setFormData({
        due_type: "",
        supplier: "Vestige",
        warehouse_option: "",
        warehouse_name: "",
        dispatch_date: "",
        stock_received_date: "",
        stock_checked_date: new Date().toISOString().split("T")[0],
        toi_number: "",
        courier_name: "",
        received_with_other_stock: "no",
        stock_received_invoice: "",
        mailed_date: "",
        proof_url: "",
        notes: "",
      })
      setLineItems([])

      router.refresh()
    } catch (err: any) {
      setError(err.message || "Failed to create warehouse due entry")
      toast.error(err.message || "Failed to create entry")
    } finally {
      setIsLoading(false)
    }
  }

  const { totalQuantity, totalValue } = calculateTotals()

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Type of Warehouse Due */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-amber-600" />
            Type of Warehouse Due
          </CardTitle>
          <CardDescription>
            Select the type of shortage or damage being reported
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-2">
            {dueTypeOptions.map((option) => (
              <div
                key={option.value}
                onClick={() => setFormData({ ...formData, due_type: option.value })}
                className={`cursor-pointer rounded-lg border-2 p-4 transition-all ${
                  formData.due_type === option.value
                    ? "border-blue-500 bg-blue-50"
                    : "border-slate-200 hover:border-slate-300"
                }`}
              >
                <div className="font-medium text-sm">{option.label}</div>
                <div className="text-xs text-slate-500 mt-1">{option.description}</div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Warehouse & Logistics Details */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Supplier & Warehouse Details</CardTitle>
          <CardDescription>
            Enter supplier and warehouse information for traceability
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2">
            {/* Supplier - Fixed as Vestige */}
            <div className="space-y-2">
              <Label htmlFor="supplier">Supplier</Label>
              <Input
                id="supplier"
                value={formData.supplier}
                readOnly
                disabled
                className="bg-slate-100 font-medium"
              />
              <p className="text-xs text-slate-500">Supplier is fixed as Vestige</p>
            </div>

            {/* Warehouse Selection */}
            <div className="space-y-2">
              <Label htmlFor="warehouse_option">Warehouse *</Label>
              <Select
                value={formData.warehouse_option}
                onValueChange={(value) => {
                  const selectedOption = warehouseOptions.find(w => w.value === value)
                  setFormData({ 
                    ...formData, 
                    warehouse_option: value,
                    warehouse_name: value !== "other" ? (selectedOption?.label || "") : ""
                  })
                }}
              >
                <SelectTrigger id="warehouse_option">
                  <SelectValue placeholder="Select warehouse" />
                </SelectTrigger>
                <SelectContent>
                  {warehouseOptions.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Manual warehouse name - only shown when 'Other' is selected */}
            {formData.warehouse_option === "other" && (
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="warehouse_name">Enter Warehouse Name *</Label>
                <Input
                  id="warehouse_name"
                  value={formData.warehouse_name}
                  onChange={(e) => setFormData({ ...formData, warehouse_name: e.target.value })}
                  placeholder="Enter warehouse name manually"
                  required
                />
              </div>
            )}

            {/* Dispatch Date */}
            <div className="space-y-2">
              <Label htmlFor="dispatch_date">Dispatch Date *</Label>
              <Input
                id="dispatch_date"
                type="date"
                value={formData.dispatch_date}
                onChange={(e) => setFormData({ ...formData, dispatch_date: e.target.value })}
                required
              />
            </div>

            {/* Stock Received Date */}
            <div className="space-y-2">
              <Label htmlFor="stock_received_date">Stock Received Date</Label>
              <Input
                id="stock_received_date"
                type="date"
                value={formData.stock_received_date}
                onChange={(e) => setFormData({ ...formData, stock_received_date: e.target.value })}
              />
            </div>

            {/* Stock Checked Date */}
            <div className="space-y-2">
              <Label htmlFor="stock_checked_date">Stock Checked Date</Label>
              <Input
                id="stock_checked_date"
                type="date"
                value={formData.stock_checked_date}
                onChange={(e) => setFormData({ ...formData, stock_checked_date: e.target.value })}
              />
            </div>

            {/* TOI Number */}
            <div className="space-y-2">
              <Label htmlFor="toi_number">TOI Number</Label>
              <Input
                id="toi_number"
                value={formData.toi_number}
                onChange={(e) => setFormData({ ...formData, toi_number: e.target.value })}
                placeholder="Transport/Order Invoice number"
              />
            </div>

            {/* Courier Name */}
            <div className="space-y-2">
              <Label htmlFor="courier_name">Courier Name</Label>
              <Input
                id="courier_name"
                value={formData.courier_name}
                onChange={(e) => setFormData({ ...formData, courier_name: e.target.value })}
                placeholder="e.g., Blue Dart, DTDC"
              />
            </div>

            {/* Received With Other Stock */}
            <div className="space-y-2">
              <Label htmlFor="received_with_other_stock">Received Separately or With Other Stock</Label>
              <Select
                value={formData.received_with_other_stock}
                onValueChange={(value) => setFormData({ ...formData, received_with_other_stock: value })}
              >
                <SelectTrigger id="received_with_other_stock">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="no">Received Separately</SelectItem>
                  <SelectItem value="yes">Received With Other Stock</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Stock Received Invoice Number */}
            <div className="space-y-2">
              <Label htmlFor="stock_received_invoice">Stock Received Invoice Number</Label>
              <Input
                id="stock_received_invoice"
                value={formData.stock_received_invoice}
                onChange={(e) => setFormData({ ...formData, stock_received_invoice: e.target.value })}
                placeholder="Invoice number of received stock"
              />
            </div>

            {/* Mailed Date */}
            <div className="space-y-2">
              <Label htmlFor="mailed_date">Issue Communicated Date</Label>
              <Input
                id="mailed_date"
                type="date"
                value={formData.mailed_date}
                onChange={(e) => setFormData({ ...formData, mailed_date: e.target.value })}
              />
              <p className="text-xs text-slate-500">Date issue was communicated to warehouse</p>
            </div>
          </div>

          {/* Proof Upload */}
          <div className="space-y-2">
            <Label htmlFor="proof_url">Proof Upload (Optional)</Label>
            <div className="flex gap-2">
              <Input
                id="proof_url"
                value={formData.proof_url}
                onChange={(e) => setFormData({ ...formData, proof_url: e.target.value })}
                placeholder="Enter proof URL or upload"
                className="flex-1"
              />
              <Button type="button" variant="outline" size="icon" disabled>
                <Upload className="h-4 w-4" />
              </Button>
            </div>
            <p className="text-xs text-slate-500">Image, PDF, delivery challan, or courier proof</p>
          </div>
        </CardContent>
      </Card>

      {/* Product Selection */}
      <Card>
        <CardHeader>
          <div className="flex items-start justify-between">
            <div>
              <CardTitle className="text-lg flex items-center gap-2">
                <Package className="h-5 w-5 text-blue-600" />
                Products Affected
              </CardTitle>
              <CardDescription>
                Search and add products that are short or damaged
              </CardDescription>
            </div>
            {lineItems.length > 0 && (
              <div className="flex items-center gap-4">
                <div className="text-center px-5 py-2 bg-blue-100 rounded-xl border-2 border-blue-300 shadow-sm">
                  <p className="text-xs text-blue-700 font-semibold mb-0.5">Qty</p>
                  <p className="text-2xl font-bold text-blue-900">{totalQuantity.toFixed(2)}</p>
                </div>
                <div className="text-center px-5 py-2 bg-green-100 rounded-xl border-2 border-green-300 shadow-sm">
                  <p className="text-xs text-green-700 font-semibold mb-0.5">Total</p>
                  <p className="text-2xl font-bold text-green-900">{formatINR(totalValue)}</p>
                </div>
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Product Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              placeholder="Search by product name or code..."
              value={productSearch}
              onChange={(e) => {
                setProductSearch(e.target.value)
                setSearchOpen(true)
                setHighlightedIndex(0)
              }}
              onFocus={() => setSearchOpen(true)}
              onKeyDown={(e) => {
                if (!filteredProducts.length) return

                switch (e.key) {
                  case "ArrowDown":
                    e.preventDefault()
                    setHighlightedIndex((prev) =>
                      prev < filteredProducts.length - 1 ? prev + 1 : prev
                    )
                    break
                  case "ArrowUp":
                    e.preventDefault()
                    setHighlightedIndex((prev) => (prev > 0 ? prev - 1 : 0))
                    break
                  case "Enter":
                    e.preventDefault()
                    if (filteredProducts[highlightedIndex]) {
                      handleAddProduct(filteredProducts[highlightedIndex])
                    }
                    break
                  case "Escape":
                    setSearchOpen(false)
                    setProductSearch("")
                    setHighlightedIndex(0)
                    break
                }
              }}
              className="pl-10"
            />
            
            {/* Search Results Dropdown */}
            {searchOpen && filteredProducts.length > 0 && (
              <div className="absolute z-10 w-full mt-1 bg-white border rounded-lg shadow-lg max-h-60 overflow-auto">
                {filteredProducts.slice(0, 10).map((product, index) => (
                  <div
                    key={product.id}
                    onClick={() => handleAddProduct(product)}
                    className={`px-4 py-2 cursor-pointer flex justify-between items-center border-b last:border-b-0 ${
                      index === highlightedIndex
                        ? "bg-blue-100 hover:bg-blue-100"
                        : "hover:bg-slate-50"
                    }`}
                  >
                    <div>
                      <div className="font-medium text-sm">{product.name}</div>
                      <div className="text-xs text-slate-500">
                        {product.product_code} | DP: {formatINR(product.distributor_price || 0)}
                      </div>
                    </div>
                    <Plus className="h-4 w-4 text-blue-600" />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Product Line Items - Card Grid Layout */}
          {lineItems.length > 0 ? (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2 max-h-[350px] overflow-y-auto pr-1 scroll-smooth">
              {lineItems.map((item) => {
                const itemValue = (parseFloat(item.quantity) || 0) * (parseFloat(item.unit_price) || 0)
                return (
                  <div
                    key={item.id}
                    className="p-2 bg-white border border-slate-200 rounded-lg hover:border-blue-300 hover:shadow-sm transition-all relative"
                  >
                    {/* Delete Button - Top Right */}
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="absolute top-1 right-1 h-5 w-5 p-0 rounded-full hover:bg-red-100 text-slate-400 hover:text-red-600"
                      onClick={() => handleRemoveProduct(item.id)}
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>

                    {/* Product Code & Name */}
                    <div className="mb-1.5 pr-6">
                      <p className="text-[9px] font-mono text-slate-500 bg-slate-50 px-1.5 py-0.5 rounded inline-block mb-0.5">
                        [{item.product.product_code}]
                      </p>
                      <h3 className="text-xs font-semibold text-slate-900 leading-tight line-clamp-3 min-h-[2.5rem]">
                        {item.product.name}
                      </h3>
                    </div>

                    {/* Product Info */}
                    <div className="space-y-0.5 mb-1.5 pb-1.5 border-b border-slate-100">
                      <div className="flex justify-between items-center">
                        <span className="text-[10px] text-slate-600">DP:</span>
                        <span className="text-base font-bold text-blue-600">
                          ₹{item.product.distributor_price || 0}
                        </span>
                      </div>
                    </div>

                    {/* Quantity Controls */}
                    <div className="flex items-center justify-center gap-1 mb-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-6 w-6 p-0 rounded"
                        onClick={() => {
                          const currentQty = parseFloat(item.quantity) || 0
                          const newQty = Math.max(0.01, currentQty - 1)
                          handleUpdateLineItem(item.id, "quantity", newQty.toString())
                        }}
                      >
                        <Plus className="h-2.5 w-2.5 rotate-180" />
                      </Button>
                      <Input
                        type="number"
                        step="0.01"
                        value={item.quantity}
                        onChange={(e) => handleUpdateLineItem(item.id, "quantity", e.target.value)}
                        className="w-12 text-center h-6 text-xs font-bold rounded border focus:border-blue-400 focus:ring-1 focus:ring-blue-200"
                        min="0.01"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-6 w-6 p-0 rounded"
                        onClick={() => {
                          const currentQty = parseFloat(item.quantity) || 0
                          const newQty = currentQty + 1
                          handleUpdateLineItem(item.id, "quantity", newQty.toString())
                        }}
                      >
                        <Plus className="h-2.5 w-2.5" />
                      </Button>
                    </div>

                    {/* Unit Price Input */}
                    <div className="mb-1.5">
                      <label className="text-[10px] text-slate-600 block mb-0.5">Unit Price (DP):</label>
                      <Input
                        type="number"
                        step="0.01"
                        value={item.unit_price}
                        onChange={(e) => handleUpdateLineItem(item.id, "unit_price", e.target.value)}
                        className="w-full text-center h-6 text-xs font-bold rounded border focus:border-blue-400 focus:ring-1 focus:ring-blue-200"
                        min="0"
                      />
                    </div>

                    {/* Total Price - Compact */}
                    <div className="bg-blue-50 border border-blue-200 rounded px-2 py-1 text-center">
                      <p className="text-xs font-bold text-blue-800">
                        {formatINR(itemValue)}
                      </p>
                      <p className="text-[9px] text-slate-600">Total</p>
                    </div>

                    {/* Notes Input (if needed) */}
                    {item.notes !== undefined && (
                      <div className="mt-1.5">
                        <Input
                          type="text"
                          placeholder="Notes..."
                          value={item.notes}
                          onChange={(e) => handleUpdateLineItem(item.id, "notes", e.target.value)}
                          className="w-full h-6 text-[10px] rounded"
                        />
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          ) : (
            <div className="text-center py-8 text-slate-500">
              <Package className="h-12 w-12 mx-auto mb-3 text-slate-300" />
              <p>No products added yet</p>
              <p className="text-sm">Search and add products above</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Notes */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Additional Notes</CardTitle>
        </CardHeader>
        <CardContent>
          <Textarea
            value={formData.notes}
            onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
            placeholder="Any additional details about the shortage/damage..."
            rows={3}
          />
        </CardContent>
      </Card>

      {/* Error/Success Messages */}
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
          {error}
        </div>
      )}
      {success && (
        <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-lg">
          Warehouse due entry created successfully!
        </div>
      )}

      {/* Submit Button */}
      <div className="flex justify-end gap-4">
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            setFormData({
              due_type: "",
              supplier: "Vestige",
              warehouse_option: "",
              warehouse_name: "",
              dispatch_date: "",
              stock_received_date: "",
              received_with_other_stock: "no",
              stock_received_invoice: "",
              stock_checked_date: new Date().toISOString().split("T")[0],
              toi_number: "",
              courier_name: "",
              mailed_date: "",
              proof_url: "",
              notes: "",
            })
            setLineItems([])
          }}
        >
          Clear Form
        </Button>
        <Button
          type="submit"
          disabled={isLoading || lineItems.length === 0}
          className="min-w-32"
        >
          {isLoading ? "Saving..." : "Create Entry"}
        </Button>
      </div>
    </form>
  )
}
