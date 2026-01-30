"use client"

import { useState, useRef, useEffect, useMemo } from "react"
import { useRouter } from "next/navigation"
import { supabase } from "@/lib/supabase/client"
import type { Product } from "@/lib/types"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Search, User, Phone, Package, FileText, Trash2, Plus, Minus, RotateCcw, UserPlus } from "lucide-react"
import { formatINR } from "@/lib/currency"
import { toast } from "sonner"

interface Customer {
  id: string
  name: string
  mobile_number: string
  customer_code?: string
  upline_name?: string
}

interface LineItem {
  id: string
  product: Product
  quantity: number
}

interface CustomerDueStockPOSFormProps {
  products: Product[]
  customers: Customer[]
  userId: string
}

// Entry modes
const ENTRY_MODES = [
  { value: "product_wise", label: "Product-Wise Entry", description: "Use when exact products and quantities are known. Add multiple products in one entry." },
  { value: "invoice_level", label: "Invoice-Level Entry", description: "Use when only invoice details are known without specific products." }
]

// Reason options - must match database constraints
const REASON_OPTIONS = [
  { value: "zero_stock", label: "Zero Stock in Store" },
  { value: "dynamic_order", label: "Dynamic Order" },
  { value: "billing_adjustment", label: "Billing Adjustment" }
]

export function CustomerDueStockPOSForm({ products, customers, userId }: CustomerDueStockPOSFormProps) {
  const router = useRouter()
  const customerSearchRef = useRef<HTMLInputElement>(null)
  const productSearchRef = useRef<HTMLInputElement>(null)

  // State Management
  const [isLoading, setIsLoading] = useState(false)
  const [entryMode, setEntryMode] = useState<'product_wise' | 'invoice_level'>('product_wise')

  // Customer State
  const [customerSearch, setCustomerSearch] = useState("")
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null)
  const [showCustomerDropdown, setShowCustomerDropdown] = useState(false)
  const [showNewCustomerDialog, setShowNewCustomerDialog] = useState(false)

  // New Customer Form
  const [newCustomer, setNewCustomer] = useState({
    name: "",
    mobile: "",
    customerCode: "",
    uplineName: ""
  })

  // Product State
  const [productSearch, setProductSearch] = useState("")
  const [showProductDropdown, setShowProductDropdown] = useState(false)
  const [highlightedIndex, setHighlightedIndex] = useState(0)
  const [lineItems, setLineItems] = useState<LineItem[]>([])

  // Form Data
  const [formData, setFormData] = useState({
    invoiceNumber: "",
    invoiceDate: new Date().toISOString().split("T")[0],
    expectedDeliveryDate: "",
    reason: "zero_stock",
    notes: ""
  })

  // Filtered Customers for Search
  const filteredCustomers = useMemo(() => {
    if (!customerSearch.trim()) return []

    const query = customerSearch.toLowerCase()
    return customers
      .filter(c =>
        c.name.toLowerCase().includes(query) ||
        c.mobile_number?.toLowerCase().includes(query) ||
        c.customer_code?.toLowerCase().includes(query)
      )
      .slice(0, 10)
  }, [customerSearch, customers])

  // Filtered Products for Search
  const filteredProducts = useMemo(() => {
    if (!productSearch.trim()) return []

    const query = productSearch.toLowerCase()
    return products
      .filter(p =>
        p.name.toLowerCase().includes(query) ||
        p.product_code?.toLowerCase().includes(query) ||
        p.category?.toLowerCase().includes(query)
      )
      .slice(0, 10)
  }, [productSearch, products])

  // Reset highlighted index when filtered items change
  useEffect(() => {
    setHighlightedIndex(0)
  }, [filteredProducts])

  // Keyboard navigation for product search
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!showProductDropdown || filteredProducts.length === 0) return

      if (e.key === "ArrowDown") {
        e.preventDefault()
        setHighlightedIndex(prev =>
          prev < filteredProducts.length - 1 ? prev + 1 : prev
        )
      } else if (e.key === "ArrowUp") {
        e.preventDefault()
        setHighlightedIndex(prev => prev > 0 ? prev - 1 : prev)
      } else if (e.key === "Enter") {
        e.preventDefault()
        if (filteredProducts[highlightedIndex]) {
          handleSelectProduct(filteredProducts[highlightedIndex])
        }
      } else if (e.key === "Escape") {
        e.preventDefault()
        setShowProductDropdown(false)
        setProductSearch("")
      }
    }

    if (showProductDropdown) {
      window.addEventListener("keydown", handleKeyDown)
      return () => window.removeEventListener("keydown", handleKeyDown)
    }
  }, [showProductDropdown, filteredProducts, highlightedIndex])

  // Select customer
  const handleSelectCustomer = (customer: Customer) => {
    setSelectedCustomer(customer)
    setCustomerSearch("")
    setShowCustomerDropdown(false)
    toast.success(`Customer selected: ${customer.name}`)
  }

  // Add product to line items with default quantity = 1
  const handleSelectProduct = (product: Product) => {
    if (lineItems.some(item => item.product.id === product.id)) {
      toast.error("Product already added")
      return
    }

    const newItem: LineItem = {
      id: Math.random().toString(36).substr(2, 9),
      product,
      quantity: 1 // Auto set to 1
    }

    setLineItems([...lineItems, newItem])
    setProductSearch("")
    setShowProductDropdown(false)
    setHighlightedIndex(0)
    toast.success(`${product.name} added`)
  }

  // Remove product
  const removeItem = (id: string) => {
    setLineItems(lineItems.filter(item => item.id !== id))
    toast.info("Product removed")
  }

  // Update quantity
  const updateQuantity = (id: string, delta: number) => {
    setLineItems(lineItems.map(item => {
      if (item.id === id) {
        const newQty = Math.max(1, item.quantity + delta)
        return { ...item, quantity: newQty }
      }
      return item
    }))
  }

  // Calculate totals
  const totals = {
    items: lineItems.length,
    quantity: lineItems.reduce((sum, item) => sum + item.quantity, 0),
    pv: lineItems.reduce((sum, item) => sum + (item.quantity * (item.product.pv || 0)), 0),
    value: lineItems.reduce((sum, item) => sum + (item.quantity * (item.product.distributor_price || 0)), 0)
  }

  // Reset form
  const resetForm = () => {
    if (confirm("Are you sure you want to reset the form? All entered data will be cleared.")) {
      setLineItems([])
      setSelectedCustomer(null)
      setFormData({
        invoiceNumber: "",
        invoiceDate: new Date().toISOString().split("T")[0],
        expectedDeliveryDate: "",
        reason: "zero_stock",
        notes: ""
      })
      setProductSearch("")
      setCustomerSearch("")
      toast.success("Form reset successfully")
    }
  }

  // Submit form
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!selectedCustomer) {
      toast.error("Please select a customer")
      return
    }

    if (entryMode === 'product_wise' && lineItems.length === 0) {
      toast.error("Please add at least one product")
      return
    }

    if (!formData.reason) {
      toast.error("Please select a reason")
      return
    }

    await submitForm()
  }

  const submitForm = async () => {
    setIsLoading(true)
    try {
      console.log("Starting customer due stock submission...")
      console.log("Entry mode:", entryMode)
      console.log("Selected customer:", selectedCustomer)
      console.log("Line items:", lineItems)
      console.log("Form data:", formData)

      const { data: dueStockEntry, error: dueStockError } = await supabase
        .from("customer_due_stock")
        .insert({
          customer_id: selectedCustomer!.id,
          customer_name: selectedCustomer!.name,
          customer_mobile: selectedCustomer!.mobile_number,
          entry_mode: entryMode,
          invoice_number: formData.invoiceNumber || null,
          invoice_date: formData.invoiceDate || null,
          expected_delivery_date: formData.expectedDeliveryDate || null,
          reason: formData.reason,
          total_quantity: totals.quantity,
          total_value: totals.value,
          status: "pending",
          notes: formData.notes || null,
          created_by: userId
        })
        .select()
        .single()

      if (dueStockError) {
        console.error("Error creating due stock entry:", JSON.stringify(dueStockError, null, 2))
        console.error("Error details - code:", dueStockError.code, "message:", dueStockError.message, "hint:", dueStockError.hint)
        throw new Error(dueStockError.message || dueStockError.hint || "Failed to create entry")
      }
      console.log("Due stock entry created:", dueStockEntry)

      if (entryMode === 'product_wise' && lineItems.length > 0) {
        const productInserts = lineItems.map(item => ({
          due_stock_id: dueStockEntry.id,
          product_id: item.product.id,
          product_name: item.product.name,
          product_code: item.product.product_code || null,
          quantity_due: item.quantity,
          quantity_fulfilled: 0,
          unit_price: item.product.distributor_price || 0
        }))

        console.log("Inserting products:", productInserts)
        const { data: insertedProducts, error: productsError } = await supabase
          .from("customer_due_products")
          .insert(productInserts)
          .select()

        if (productsError) {
          console.error("Error inserting products:", productsError)
          console.error("Error details:", {
            message: productsError.message,
            details: productsError.details,
            hint: productsError.hint,
            code: productsError.code
          })
          // Rollback the main entry if products fail
          await supabase.from("customer_due_stock").delete().eq("id", dueStockEntry.id)
          throw new Error(productsError.message || productsError.hint || "Failed to insert products")
        }
        console.log("Products inserted successfully:", insertedProducts)
      }

      toast.success("Entry created successfully")

      // Delay navigation to allow the user to see the success toast
      setTimeout(() => {
        router.push("/dashboard/due-stock?tab=customer_records")
        router.refresh()
      }, 1500)
    } catch (err: any) {
      console.error("Submission error:", err)
      const errorMessage = err?.message || err?.hint || "Failed to create entry"
      toast.error(errorMessage)
      setIsLoading(false)
    }
  }

  // Handle product keyboard navigation
  const handleProductKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      setShowProductDropdown(true)
    }
  }

  return (
    <div className="bg-slate-50">
      {/* Header */}
      <div className="bg-white border-b shadow-sm sticky top-0 z-40">
        <div className="max-w-[1600px] mx-auto px-4 py-3">
          <h2 className="text-xl font-bold text-slate-800">Due Stock to Customer - POS Entry</h2>
          <p className="text-sm text-slate-500 mt-1">Record products that the store owes to customers</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="max-w-[1600px] mx-auto p-4">
        <div className="grid grid-cols-12 gap-4">
          {/* LEFT SIDE - Customer & Products */}
          <div className="col-span-8 space-y-4">
            {/* Entry Mode Selection */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <FileText className="h-5 w-5" />
                  Select Entry Mode
                </CardTitle>
              </CardHeader>
              <CardContent>
                <RadioGroup value={entryMode} onValueChange={(value: 'product_wise' | 'invoice_level') => setEntryMode(value)}>
                  <div className="grid grid-cols-2 gap-3">
                    {ENTRY_MODES.map(mode => (
                      <div key={mode.value} className="flex items-start space-x-2 p-3 border rounded-lg hover:bg-slate-50 cursor-pointer">
                        <RadioGroupItem value={mode.value} id={mode.value} />
                        <div className="flex-1">
                          <Label htmlFor={mode.value} className="font-medium cursor-pointer">{mode.label}</Label>
                          <p className="text-xs text-slate-500 mt-1">{mode.description}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </RadioGroup>
              </CardContent>
            </Card>

            {/* Customer Details */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <User className="h-5 w-5" />
                  Customer Details
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {!selectedCustomer ? (
                  <div className="relative">
                    <Label className="text-sm mb-2">Search Customer <span className="text-red-600">*</span></Label>
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                      <Input
                        ref={customerSearchRef}
                        placeholder="Name, mobile, or ID..."
                        value={customerSearch}
                        onChange={(e) => {
                          setCustomerSearch(e.target.value)
                          setShowCustomerDropdown(true)
                        }}
                        onFocus={() => setShowCustomerDropdown(true)}
                        className="pl-10"
                      />
                    </div>

                    {showCustomerDropdown && filteredCustomers.length > 0 && (
                      <div className="absolute z-50 w-full mt-1 bg-white border rounded-lg shadow-xl max-h-80 overflow-y-auto">
                        {filteredCustomers.map(customer => (
                          <button
                            key={customer.id}
                            type="button"
                            onClick={() => handleSelectCustomer(customer)}
                            className="w-full text-left p-3 border-b last:border-b-0 hover:bg-slate-50 transition-colors"
                          >
                            <div className="font-medium">{customer.name}</div>
                            <div className="text-xs text-slate-500 flex gap-3 mt-1">
                              <span>Mobile: {customer.mobile_number}</span>
                              {customer.customer_code && <span>ID: {customer.customer_code}</span>}
                              {customer.upline_name && <span>Upline: {customer.upline_name}</span>}
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="p-3 bg-green-50 border border-green-200 rounded-lg">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="font-semibold text-green-900">{selectedCustomer.name}</div>
                        <div className="text-sm text-green-700 mt-1">
                          <Phone className="inline h-3 w-3 mr-1" />
                          {selectedCustomer.mobile_number}
                          {selectedCustomer.customer_code && <> | ID: {selectedCustomer.customer_code}</>}
                        </div>
                        {selectedCustomer.upline_name && (
                          <div className="text-xs text-green-600 mt-1">Upline: {selectedCustomer.upline_name}</div>
                        )}
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setSelectedCustomer(null)}
                        className="text-red-600"
                      >
                        Change
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Product Search - Only for Product-Wise Mode */}
            {entryMode === 'product_wise' && (
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base flex items-center gap-2">
                      <Package className="h-5 w-5" />
                      Product Search
                    </CardTitle>
                    <Badge variant="outline" className="text-xs">
                      {lineItems.length} item{lineItems.length !== 1 ? 's' : ''}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <Input
                      ref={productSearchRef}
                      placeholder="Search by name, code, or category..."
                      value={productSearch}
                      onChange={(e) => {
                        setProductSearch(e.target.value)
                        setShowProductDropdown(true)
                        setHighlightedIndex(0)
                      }}
                      onFocus={() => setShowProductDropdown(true)}
                      onKeyDown={handleProductKeyDown}
                      className="pl-10"
                    />

                    {showProductDropdown && productSearch && filteredProducts.length > 0 && (
                      <div className="absolute z-[100] w-full mt-1 bg-white border-2 border-blue-300 rounded-lg shadow-xl max-h-80 overflow-y-auto">
                        {filteredProducts.map((product, index) => (
                          <button
                            key={product.id}
                            type="button"
                            onClick={() => handleSelectProduct(product)}
                            className={`w-full text-left p-3 border-b last:border-b-0 transition-colors ${index === highlightedIndex ? "bg-blue-50" : "hover:bg-slate-50"
                              }`}
                          >
                            <div className="font-medium">{product.name}</div>
                            <div className="text-xs text-slate-500 flex gap-3 mt-1">
                              <span>Code: {product.product_code || "N/A"}</span>
                              <span>Category: {product.category || "N/A"}</span>
                              <span>DP: {formatINR(product.distributor_price || 0)}</span>
                              <span>PV: {product.pv || 0}</span>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Product Grid - Only for Product-Wise Mode */}
            {entryMode === 'product_wise' && lineItems.length > 0 && (
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">Selected Products ({lineItems.length})</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2 max-h-[400px] overflow-y-auto pr-1">
                    {lineItems.map(item => (
                      <div
                        key={item.id}
                        className="p-2 bg-white border border-slate-200 rounded-lg hover:border-blue-300 hover:shadow-sm transition-all relative"
                      >
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="absolute top-1 right-1 h-5 w-5 p-0 rounded-full hover:bg-red-100 text-slate-400 hover:text-red-600"
                          onClick={() => removeItem(item.id)}
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>

                        <div className="mb-1.5 pr-6">
                          <p className="text-[9px] font-mono text-slate-500 bg-slate-50 px-1.5 py-0.5 rounded inline-block mb-0.5">
                            [{item.product.product_code || "N/A"}]
                          </p>
                          <h3 className="text-xs font-semibold text-slate-900 leading-tight line-clamp-3 min-h-[2.5rem]">
                            {item.product.name}
                          </h3>
                        </div>

                        <div className="space-y-0.5 mb-1.5 pb-1.5 border-b border-slate-100">
                          <div className="flex justify-between items-center">
                            <span className="text-[10px] text-slate-600">DP:</span>
                            <span className="text-sm font-bold text-blue-600">
                              {formatINR(item.product.distributor_price || 0)}
                            </span>
                          </div>
                          <div className="flex justify-between items-center">
                            <span className="text-[10px] text-slate-600">PV:</span>
                            <span className="text-sm font-bold text-purple-600">
                              {item.product.pv || 0}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center justify-center gap-1 mb-1.5">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-6 w-6 p-0 rounded"
                            onClick={() => updateQuantity(item.id, -1)}
                            disabled={item.quantity <= 1}
                          >
                            <Minus className="h-2.5 w-2.5" />
                          </Button>
                          <div className="w-12 text-center">
                            <span className="text-sm font-bold">{item.quantity}</span>
                          </div>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-6 w-6 p-0 rounded"
                            onClick={() => updateQuantity(item.id, 1)}
                          >
                            <Plus className="h-2.5 w-2.5" />
                          </Button>
                        </div>

                        <div className="bg-blue-50 border border-blue-200 rounded px-2 py-1 text-center">
                          <p className="text-xs font-bold text-blue-800">
                            {formatINR(item.quantity * (item.product.distributor_price || 0))}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>

          {/* RIGHT SIDE - Invoice & Summary */}
          <div className="col-span-4 lg:col-span-4">
            <div className="sticky top-24 space-y-4">
              {/* Summary Card */}
              {entryMode === 'product_wise' && (
                <Card>
                  <CardHeader className="bg-gradient-to-r from-blue-50 to-purple-50 pb-3">
                    <CardTitle className="text-base">Order Summary</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 pt-4">
                    <div className="space-y-2">
                      <div className="flex justify-between text-sm">
                        <span className="text-slate-600">Total Items</span>
                        <span className="font-semibold">{totals.items}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-slate-600">Total Quantity</span>
                        <span className="font-semibold">{totals.quantity}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-slate-600">Total PV</span>
                        <span className="font-semibold text-purple-600">{totals.pv.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between text-base font-bold text-blue-600 pt-2 border-t">
                        <span>Total Value</span>
                        <span>{formatINR(totals.value)}</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Invoice & Delivery Details */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">Invoice & Delivery Details</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div>
                    <Label className="text-sm mb-2">Invoice Number</Label>
                    <Input
                      value={formData.invoiceNumber}
                      onChange={(e) => setFormData({ ...formData, invoiceNumber: e.target.value })}
                      placeholder="Invoice number"
                      className="text-sm"
                    />
                  </div>

                  <div>
                    <Label className="text-sm mb-2">Invoice Date</Label>
                    <Input
                      type="date"
                      value={formData.invoiceDate}
                      onChange={(e) => setFormData({ ...formData, invoiceDate: e.target.value })}
                      className="text-sm"
                    />
                  </div>

                  <div>
                    <Label className="text-sm mb-2">Expected Delivery Date</Label>
                    <Input
                      type="date"
                      value={formData.expectedDeliveryDate}
                      onChange={(e) => setFormData({ ...formData, expectedDeliveryDate: e.target.value })}
                      className="text-sm"
                    />
                  </div>

                  <div>
                    <Label className="text-sm mb-2">Reason <span className="text-red-600">*</span></Label>
                    <Select value={formData.reason} onValueChange={(value) => setFormData({ ...formData, reason: value })}>
                      <SelectTrigger className="text-sm">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {REASON_OPTIONS.map(option => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label className="text-sm mb-2">Notes (Optional)</Label>
                    <Textarea
                      value={formData.notes}
                      onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                      placeholder="Additional notes..."
                      rows={3}
                      className="text-sm"
                    />
                  </div>
                </CardContent>
              </Card>

              {/* Action Buttons */}
              <div className="space-y-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={resetForm}
                  disabled={isLoading}
                  className="w-full gap-2"
                >
                  <RotateCcw className="h-4 w-4" />
                  Reset Form
                </Button>

                <Button
                  type="submit"
                  disabled={isLoading || !selectedCustomer || (entryMode === 'product_wise' && lineItems.length === 0)}
                  className="w-full h-12 text-base font-semibold bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700"
                >
                  {isLoading ? "Creating Entry..." : "Create Due Stock Entry"}
                </Button>
              </div>

              {/* Audit Notice */}
              <div className="bg-blue-50 border-2 border-blue-200 rounded-md p-3 text-xs text-blue-800">
                <strong>Audit Integration:</strong> All entries are automatically included in audit calculations as customer due stock.
              </div>
            </div>
          </div>
        </div>
      </form>
    </div>
  )
}
