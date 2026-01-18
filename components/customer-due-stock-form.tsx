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
  const [highlightedIndex, setHighlightedIndex] = useState(0)
  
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
    setHighlightedIndex(0)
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
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <Input
                      placeholder="Search by name, code, or category..."
                      value={productSearchValue}
                      onChange={(e) => {
                        setProductSearchValue(e.target.value)
                        setProductSearchOpen(true)
                        setHighlightedIndex(0)
                      }}
                      onFocus={() => setProductSearchOpen(true)}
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
                              handleProductSelect(filteredProducts[highlightedIndex])
                            }
                            break
                          case "Escape":
                            setProductSearchOpen(false)
                            setProductSearchValue("")
                            setHighlightedIndex(0)
                            break
                        }
                      }}
                      className="pl-10"
                    />
                  </div>
                  {productSearchOpen && productSearchValue && filteredProducts.length > 0 && (
                    <div className="absolute z-50 w-full mt-2 bg-white border border-slate-200 rounded-lg shadow-lg max-h-80 overflow-y-auto">
                      <div className="p-2">
                        {filteredProducts.map((product, index) => (
                          <button
                            key={product.id}
                            type="button"
                            onClick={() => handleProductSelect(product)}
                            className={`w-full text-left p-3 rounded-lg transition-colors cursor-pointer border-b border-slate-100 last:border-0 ${
                              index === highlightedIndex
                                ? "bg-blue-100 hover:bg-blue-100"
                                : "hover:bg-blue-50"
                            }`}
                          >
                            <p className="font-medium">{product.name}</p>
                            <p className="text-sm text-slate-600">
                              {product.product_code} • {product.category} • DP: {formatINR(product.distributor_price || 0)}
                            </p>
                          </button>
                        ))}
                      </div>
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
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Product Details</CardTitle>
            <CardDescription>
              {entryMode === 'product_wise' 
                ? 'Add products that are due to be delivered' 
                : 'Products added for tracking (optional in invoice mode)'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Product Search - Only show in product_wise mode */}
            {entryMode === 'product_wise' && (
              <div className="space-y-2">
                <Label>Search Product</Label>
                <div className="relative">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <Input
                      placeholder="Search by name, code, or category..."
                      value={productSearchValue}
                      onChange={(e) => {
                        setProductSearchValue(e.target.value)
                        setProductSearchOpen(true)
                        setHighlightedIndex(0)
                      }}
                      onFocus={() => setProductSearchOpen(true)}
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
                              handleProductSelect(filteredProducts[highlightedIndex])
                            }
                            break
                          case "Escape":
                            setProductSearchOpen(false)
                            setProductSearchValue("")
                            setHighlightedIndex(0)
                            break
                        }
                      }}
                      className="pl-10"
                    />
                  </div>
                  {productSearchOpen && productSearchValue && filteredProducts.length > 0 && (
                    <div className="absolute z-50 w-full mt-2 bg-white border border-slate-200 rounded-lg shadow-lg max-h-80 overflow-y-auto">
                      <div className="p-2">
                        {filteredProducts.map((product, index) => (
                          <button
                            key={product.id}
                            type="button"
                            onClick={() => handleProductSelect(product)}
                            className={`w-full text-left p-3 rounded-lg transition-colors cursor-pointer border-b border-slate-100 last:border-0 ${
                              index === highlightedIndex
                                ? "bg-blue-100 hover:bg-blue-100"
                                : "hover:bg-blue-50"
                            }`}
                          >
                            <p className="font-medium">{product.name}</p>
                            <p className="text-sm text-slate-600">
                              {product.product_code} • {product.category} • DP: {formatINR(product.distributor_price || 0)}
                            </p>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Selected Products Table */}
            {lineItems.length > 0 && (
              <div className="border rounded-lg overflow-hidden">
                <table className="w-full">
                  <thead className="bg-slate-50">
                    <tr>
                      <th className="text-left p-3 text-sm font-medium">Product</th>
                      <th className="text-left p-3 text-sm font-medium">P.Code</th>
                      <th className="text-right p-3 text-sm font-medium">DP</th>
                      <th className="text-right p-3 text-sm font-medium">Quantity Due</th>
                      <th className="text-right p-3 text-sm font-medium">Total Value</th>
                      <th className="text-center p-3 text-sm font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lineItems.map((item) => (
                      <tr key={item.id} className="border-t">
                        <td className="p-3">{item.product.name}</td>
                        <td className="p-3 text-sm text-slate-600">{item.product.product_code}</td>
                        <td className="p-3 text-right">{formatINR(item.product.distributor_price || 0)}</td>
                        <td className="p-3">
                          <div className="flex items-center gap-1 justify-end">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                const currentQty = parseFloat(item.quantity_due) || 0
                                if (currentQty > 0) {
                                  handleUpdateQuantity(item.id, (currentQty - 1).toString())
                                }
                              }}
                              className="h-8 w-8 p-0"
                            >
                              <Minus className="h-3 w-3" />
                            </Button>
                            <Input
                              type="number"
                              step="0.01"
                              value={item.quantity_due}
                              onChange={(e) => handleUpdateQuantity(item.id, e.target.value)}
                              className="w-16 text-center"
                              placeholder="Qty"
                            />
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                const currentQty = parseFloat(item.quantity_due) || 0
                                handleUpdateQuantity(item.id, (currentQty + 1).toString())
                              }}
                              className="h-8 w-8 p-0"
                            >
                              <Plus className="h-3 w-3" />
                            </Button>
                          </div>
                        </td>
                        <td className="p-3 text-right font-medium">
                          {formatINR((parseFloat(item.quantity_due) || 0) * (item.product.distributor_price || 0))}
                        </td>
                        <td className="p-3 text-center">
                          <Button
                            type="button"
                            variant="destructive"
                            size="sm"
                            onClick={() => handleRemoveItem(item.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-slate-50 border-t-2">
                    <tr>
                      <td colSpan={3} className="p-3 font-semibold text-right">
                        Grand Total:
                      </td>
                      <td className="p-3 text-right font-bold">{totalQuantity.toFixed(2)}</td>
                      <td className="p-3 text-right font-bold">{formatINR(totalValue)}</td>
                      <td></td>
                    </tr>
                  </tfoot>
                </table>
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
