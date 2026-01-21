"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { supabase } from "@/lib/supabase/client"
import type { Product, Customer } from "@/lib/types"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Search, Plus, Trash2, Package, FileText, User, Minus } from "lucide-react"
import { formatINR } from "@/lib/currency"

interface ProductLineItem {
  id: string
  product: Product
  quantity_due: string
}

interface CustomerDueStockFormProps {
  products: Product[]
  customers: Customer[]
  userId: string
}

export function CustomerDueStockForm({ products, customers, userId }: CustomerDueStockFormProps) {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [entryMode, setEntryMode] = useState<'product_wise' | 'invoice_level'>('product_wise')
  
  // Customer search
  const [searchCustomer, setSearchCustomer] = useState("")
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null)
  const [filteredCustomers, setFilteredCustomers] = useState<Customer[]>([])
  
  // Product line items
  const [lineItems, setLineItems] = useState<ProductLineItem[]>([])
  const [productSearchValue, setProductSearchValue] = useState("")
  const [productSearchOpen, setProductSearchOpen] = useState(false)
  
  // Form data
  const [formData, setFormData] = useState({
    customer_name: "",
    customer_mobile: "",
    invoice_number: "",
    invoice_date: new Date().toISOString().split("T")[0],
    invoice_amount: "",
    total_quantity_invoice: "", // For invoice-level mode only
    reason: "zero_stock",
    expected_delivery_date: "",
    notes: "",
  })

  // Search customers
  useEffect(() => {
    if (searchCustomer.trim()) {
      const filtered = customers.filter(
        (c) =>
          c.name.toLowerCase().includes(searchCustomer.toLowerCase()) ||
          c.mobile_number?.toLowerCase().includes(searchCustomer.toLowerCase()) ||
          (c as any).customer_code?.toLowerCase().includes(searchCustomer.toLowerCase())
      )
      setFilteredCustomers(filtered.slice(0, 5))
    } else {
      setFilteredCustomers([])
    }
  }, [searchCustomer, customers])

  const handleSelectCustomer = (customer: Customer) => {
    setSelectedCustomer(customer)
    setFormData({
      ...formData,
      customer_name: customer.name,
      customer_mobile: customer.mobile_number || "",
    })
    setFilteredCustomers([])
    setSearchCustomer("")
  }

  // Product management
  const handleProductSelect = (product: Product) => {
    if (lineItems.some((item) => item.product.id === product.id)) {
      setError("Product already added")
      setTimeout(() => setError(null), 3000)
      return
    }
    const newItem: ProductLineItem = {
      id: Math.random().toString(36).substr(2, 9),
      product,
      quantity_due: "1",
    }
    setLineItems([...lineItems, newItem])
    setProductSearchValue("")
    setProductSearchOpen(false)
  }

  const handleRemoveItem = (id: string) => {
    setLineItems(lineItems.filter((item) => item.id !== id))
  }

  const handleUpdateQuantity = (id: string, quantity: string) => {
    setLineItems(
      lineItems.map((item) => (item.id === id ? { ...item, quantity_due: quantity } : item))
    )
  }

  const calculateTotals = () => {
    const totalQuantity = lineItems.reduce((sum, item) => sum + (parseFloat(item.quantity_due) || 0), 0)
    const totalValue = lineItems.reduce(
      (sum, item) => sum + (parseFloat(item.quantity_due) || 0) * (item.product.distributor_price || 0),
      0
    )
    return { totalQuantity, totalValue }
  }

  const filteredProducts = products.filter(
    (product) =>
      productSearchValue &&
      (product.name.toLowerCase().includes(productSearchValue.toLowerCase()) ||
        product.product_code?.toLowerCase().includes(productSearchValue.toLowerCase()) ||
        product.category?.toLowerCase().includes(productSearchValue.toLowerCase()))
  )

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError(null)
    setSuccess(false)

    // Validation
    if (!formData.customer_name) {
      setError("Please select or enter customer details")
      setIsLoading(false)
      return
    }

    if (!formData.reason) {
      setError("Please select a reason")
      setIsLoading(false)
      return
    }

    if (entryMode === 'product_wise') {
      if (lineItems.length === 0) {
        setError("Please add at least one product")
        setIsLoading(false)
        return
      }
      const invalidItems = lineItems.filter((item) => !item.quantity_due || parseFloat(item.quantity_due) <= 0)
      if (invalidItems.length > 0) {
        setError("Please enter valid quantities for all products")
        setIsLoading(false)
        return
      }
    } else {
      // Invoice-level mode
      if (!formData.invoice_number) {
        setError("Please enter invoice number")
        setIsLoading(false)
        return
      }
      if (!formData.total_quantity_invoice || parseFloat(formData.total_quantity_invoice) <= 0) {
        setError("Please enter total quantity")
        setIsLoading(false)
        return
      }
      if (!formData.invoice_amount || parseFloat(formData.invoice_amount) <= 0) {
        setError("Please enter invoice amount")
        setIsLoading(false)
        return
      }
    }

    try {
      const { totalQuantity, totalValue } = entryMode === 'product_wise' 
        ? calculateTotals()
        : { 
            totalQuantity: parseFloat(formData.total_quantity_invoice), 
            totalValue: parseFloat(formData.invoice_amount) 
          }

      // Insert main due stock entry
      const { data: dueStockData, error: dueStockError } = await supabase
        .from("customer_due_stock")
        .insert({
          customer_id: selectedCustomer?.id || null,
          customer_name: formData.customer_name,
          customer_mobile: formData.customer_mobile || null,
          entry_mode: entryMode,
          invoice_number: formData.invoice_number || null,
          invoice_date: formData.invoice_date || null,
          invoice_amount: entryMode === 'invoice_level' ? parseFloat(formData.invoice_amount) : null,
          total_quantity: totalQuantity,
          total_value: totalValue,
          reason: formData.reason,
          expected_delivery_date: formData.expected_delivery_date || null,
          notes: formData.notes || null,
          status: entryMode === 'invoice_level' && lineItems.length === 0 ? 'pending_allocation' : 'pending',
          created_by: userId,
        })
        .select()
        .single()

      if (dueStockError) throw dueStockError

      // Insert products if in product_wise mode
      if (entryMode === 'product_wise' && lineItems.length > 0) {
        const productInserts = lineItems.map((item) => ({
          due_stock_id: dueStockData.id,
          product_id: item.product.id,
          product_name: item.product.name,
          product_code: item.product.product_code,
          quantity_due: parseFloat(item.quantity_due),
          unit_price: item.product.distributor_price || 0,
        }))

        const { error: productsError } = await supabase
          .from("customer_due_products")
          .insert(productInserts)

        if (productsError) throw productsError
      }

      setSuccess(true)

      setTimeout(() => {
        router.push("/dashboard/customer-due-stock")
        router.refresh()
      }, 2000)
    } catch (err: any) {
      setError(err.message || "Failed to create customer due stock entry")
    } finally {
      setIsLoading(false)
    }
  }

  const { totalQuantity, totalValue } = calculateTotals()

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Entry Mode Selection */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Select Entry Mode</CardTitle>
          <CardDescription>
            Choose how you want to record the customer due stock
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs value={entryMode} onValueChange={(value) => setEntryMode(value as 'product_wise' | 'invoice_level')}>
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="product_wise" className="flex items-center gap-2">
                <Package className="h-4 w-4" />
                Product-Wise Entry
              </TabsTrigger>
              <TabsTrigger value="invoice_level" className="flex items-center gap-2">
                <FileText className="h-4 w-4" />
                Invoice-Level Entry
              </TabsTrigger>
            </TabsList>
            <TabsContent value="product_wise" className="mt-4">
              <p className="text-sm text-slate-600">
                Use when exact products and quantities are known. Add multiple products in one entry.
              </p>
            </TabsContent>
            <TabsContent value="invoice_level" className="mt-4">
              <p className="text-sm text-slate-600">
                Use when billing is done but products will be picked up later. Enter only invoice details.
                Products can be allocated later.
              </p>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* Customer Details */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <User className="h-5 w-5" />
            Customer Details
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="search_customer">Search Customer</Label>
              <div className="flex gap-2">
                <Input
                  id="search_customer"
                  placeholder="Name, mobile, or ID..."
                  value={searchCustomer}
                  onChange={(e) => setSearchCustomer(e.target.value)}
                />
                <Button type="button" size="icon" variant="outline">
                  <Search className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="customer_name">
                Customer Name <span className="text-red-600">*</span>
              </Label>
              <Input
                id="customer_name"
                value={formData.customer_name}
                onChange={(e) => setFormData({ ...formData, customer_name: e.target.value })}
                placeholder="Customer name"
                className={selectedCustomer ? "bg-blue-50" : ""}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="customer_mobile">Mobile Number</Label>
              <Input
                id="customer_mobile"
                type="tel"
                value={formData.customer_mobile}
                onChange={(e) => setFormData({ ...formData, customer_mobile: e.target.value })}
                placeholder="Mobile number"
                className={selectedCustomer ? "bg-blue-50" : ""}
              />
            </div>
          </div>

          {/* Customer Search Results */}
          {filteredCustomers.length > 0 && (
            <div className="space-y-2">
              <Label className="text-sm text-slate-600">Select existing customer:</Label>
              <div className="grid gap-2 max-h-40 overflow-y-auto">
                {filteredCustomers.map((customer) => (
                  <div
                    key={customer.id}
                    onClick={() => handleSelectCustomer(customer)}
                    className={`p-3 border rounded-lg cursor-pointer transition-colors ${
                      selectedCustomer?.id === customer.id
                        ? "bg-blue-100 border-blue-500"
                        : "bg-white hover:bg-slate-50 border-slate-200"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium">{customer.name}</p>
                        <p className="text-sm text-slate-600">
                          {customer.mobile_number}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Invoice Details (For both modes) */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Invoice & Delivery Details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="invoice_number">
                Invoice Number {entryMode === 'invoice_level' && <span className="text-red-600">*</span>}
              </Label>
              <Input
                id="invoice_number"
                value={formData.invoice_number}
                onChange={(e) => setFormData({ ...formData, invoice_number: e.target.value })}
                placeholder="Invoice number"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="invoice_date">Invoice Date</Label>
              <Input
                id="invoice_date"
                type="date"
                value={formData.invoice_date}
                onChange={(e) => setFormData({ ...formData, invoice_date: e.target.value })}
              />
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

          {/* Invoice-Level Mode: Invoice Amount and Total Quantity */}
          {entryMode === 'invoice_level' && (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 bg-amber-50 border border-amber-200 rounded-lg">
                <div className="space-y-2">
                  <Label htmlFor="total_quantity_invoice">
                    Total Quantity (All Products) <span className="text-red-600">*</span>
                  </Label>
                  <Input
                    id="total_quantity_invoice"
                    type="number"
                    step="0.01"
                    value={formData.total_quantity_invoice}
                    onChange={(e) => setFormData({ ...formData, total_quantity_invoice: e.target.value })}
                    placeholder="Total quantity"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="invoice_amount">
                    Invoice Amount <span className="text-red-600">*</span>
                  </Label>
                  <Input
                    id="invoice_amount"
                    type="number"
                    step="0.01"
                    value={formData.invoice_amount}
                    onChange={(e) => setFormData({ ...formData, invoice_amount: e.target.value })}
                    placeholder="Total amount"
                  />
                </div>
              </div>
              
              {/* Product Selection for Invoice Level (Optional) */}
              <div className="space-y-2">
                <Label>Add Products (Optional - for invoice level tracking)</Label>
                <div className="relative">
                  <Input
                    placeholder="Search by name, code, or category..."
                    value={productSearchValue}
                    onChange={(e) => {
                      setProductSearchValue(e.target.value)
                      setProductSearchOpen(true)
                    }}
                    onFocus={() => setProductSearchOpen(true)}
                  />
                  {productSearchOpen && productSearchValue && filteredProducts.length > 0 && (
                    <div className="absolute z-10 w-full mt-1 bg-white border border-slate-200 rounded-md shadow-lg max-h-60 overflow-y-auto">
                      {filteredProducts.map((product) => (
                        <div
                          key={product.id}
                          onClick={() => handleProductSelect(product)}
                          className="p-3 hover:bg-slate-50 cursor-pointer border-b last:border-b-0"
                        >
                          <p className="font-medium">{product.name}</p>
                          <p className="text-sm text-slate-600">
                            {product.product_code} • {product.category} • DP: {formatINR(product.distributor_price || 0)}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                {lineItems.length > 0 && (
                  <div className="text-sm text-slate-600 mt-2">
                    {lineItems.length} product(s) added for tracking
                  </div>
                )}
              </div>
            </>
          )}

          <div className="space-y-2">
            <Label htmlFor="reason">
              Reason <span className="text-red-600">*</span>
            </Label>
            <Select value={formData.reason} onValueChange={(value) => setFormData({ ...formData, reason: value })}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="zero_stock">Zero Stock in Store</SelectItem>
                <SelectItem value="dynamic_order">Dynamic Order</SelectItem>
                <SelectItem value="billing_adjustment">Billing Adjustment</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes">Notes (Optional)</Label>
            <Textarea
              id="notes"
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              placeholder="Additional notes..."
              rows={3}
            />
          </div>
        </CardContent>
      </Card>

      {/* Product Details - Show for both modes when products are added */}
      {(entryMode === 'product_wise' || (entryMode === 'invoice_level' && lineItems.length > 0)) && (
        <Card className="border-l-4 border-l-green-400">
          <CardHeader className="bg-gradient-to-r from-slate-50 to-slate-100 pb-4">
            <div className="flex items-start justify-between">
              <div>
                <CardTitle className="text-base font-medium text-slate-800 flex items-center gap-2">
                  <Package className="h-5 w-5 text-green-600" />
                  Product Details
                  {lineItems.length > 0 && (
                    <div className="ml-3 flex items-center gap-2">
                      <Badge variant="outline" className="bg-blue-100 text-blue-800 border-blue-300">
                        Qty: <span className="text-2xl font-bold ml-1">{totalQuantity.toFixed(2)}</span>
                      </Badge>
                      <Badge variant="outline" className="bg-purple-100 text-purple-800 border-purple-300">
                        Value: <span className="text-2xl font-bold ml-1">{formatINR(totalValue)}</span>
                      </Badge>
                    </div>
                  )}
                </CardTitle>
                <CardDescription className="mt-2">
                  {entryMode === 'product_wise' 
                    ? 'Add products that are due to be delivered' 
                    : 'Products added for tracking (optional in invoice mode)'}
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          
          <CardContent className="space-y-4 pt-6">
            {/* Product Search - Only show in product_wise mode */}
            {entryMode === 'product_wise' && (
              <div className="space-y-2">
                <Label className="text-sm font-medium text-slate-700">Search Product</Label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 z-10" />
                  <Input
                    placeholder="Search by name, code, or category..."
                    value={productSearchValue}
                    onChange={(e) => {
                      setProductSearchValue(e.target.value)
                      setProductSearchOpen(true)
                    }}
                    onFocus={() => setProductSearchOpen(true)}
                    className="pl-10 rounded-xl border-slate-300 focus:border-green-500 focus:ring-2 focus:ring-green-200 transition-all"
                  />
                  {productSearchOpen && productSearchValue && filteredProducts.length > 0 && (
                    <div className="absolute z-50 w-full mt-2 bg-white border-2 border-green-200 rounded-xl shadow-xl max-h-80 overflow-y-auto">
                      {filteredProducts.map((product) => (
                        <button
                          key={product.id}
                          type="button"
                          onClick={() => handleProductSelect(product)}
                          className="w-full text-left p-3 rounded-lg transition-colors cursor-pointer border-b border-slate-100 last:border-0 hover:bg-green-50"
                        >
                          <div className="font-medium text-slate-900">{product.name}</div>
                          <div className="text-xs text-slate-500 flex gap-3 mt-1">
                            <span>Code: {product.product_code || "N/A"}</span>
                            <span>Category: {product.category || "N/A"}</span>
                            <span>DP: ₹{product.distributor_price || 0}</span>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                {productSearchOpen && !productSearchValue && (
                  <div className="mt-2 p-3 bg-green-50 border border-green-200 rounded-lg">
                    <p className="text-sm text-green-700">
                      Start typing to search for products...
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Product Grid */}
            {lineItems.length > 0 && (
              <div className="mt-3">
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2 max-h-[350px] overflow-y-auto pr-1 scroll-smooth">
                  {lineItems.map((item) => (
                    <div
                      key={item.id}
                      className="p-2 bg-white border border-slate-200 rounded-lg hover:border-green-300 hover:shadow-sm transition-all relative"
                    >
                      {/* Delete Button - Top Right */}
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="absolute top-1 right-1 h-5 w-5 p-0 rounded-full hover:bg-red-100 text-slate-400 hover:text-red-600"
                        onClick={() => handleRemoveItem(item.id)}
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
                            const currentQty = parseFloat(item.quantity_due) || 1
                            handleUpdateQuantity(item.id, Math.max(1, currentQty - 1).toString())
                          }}
                        >
                          <Minus className="h-2.5 w-2.5" />
                        </Button>
                        <Input
                          type="number"
                          step="0.01"
                          value={item.quantity_due}
                          onChange={(e) => handleUpdateQuantity(item.id, e.target.value)}
                          className="w-12 text-center h-6 text-xs font-bold rounded border focus:border-green-400 focus:ring-1 focus:ring-green-200"
                          min="0.01"
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-6 w-6 p-0 rounded"
                          onClick={() => {
                            const currentQty = parseFloat(item.quantity_due) || 0
                            handleUpdateQuantity(item.id, (currentQty + 1).toString())
                          }}
                        >
                          <Plus className="h-2.5 w-2.5" />
                        </Button>
                      </div>

                      {/* Total Price - Compact */}
                      <div className="bg-green-50 border border-green-200 rounded px-2 py-1 text-center">
                        <p className="text-xs font-bold text-green-800">
                          ₹{((parseFloat(item.quantity_due) || 0) * (item.product.distributor_price || 0)).toFixed(2)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Error/Success Messages */}
      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-800 flex items-start gap-2">
          <span className="text-lg">⚠</span>
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="p-4 bg-green-50 border border-green-200 rounded-lg text-green-800 flex items-start gap-2">
          <span className="text-lg">✓</span>
          <span>Customer due stock entry created successfully! Redirecting...</span>
        </div>
      )}

      {/* Submit Buttons */}
      <div className="flex gap-3">
        <Button type="button" variant="outline" onClick={() => router.back()}>
          Cancel
        </Button>
        <Button type="submit" disabled={isLoading} className="flex-1">
          {isLoading ? "Creating Entry..." : `Create Due Stock Entry`}
        </Button>
      </div>
    </form>
  )
}
