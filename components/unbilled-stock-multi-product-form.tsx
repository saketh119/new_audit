"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { supabase } from "@/lib/supabase/client"
import type { Product } from "@/lib/types"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { AlertTriangle, Search, User, Phone, Package, Calendar, DollarSign, AlertCircle, CheckCircle2, X, Plus, Minus } from "lucide-react"
import { formatINR } from "@/lib/currency"
import { toast } from "sonner"

interface Customer {
  id: string
  name: string
  mobile: string
  total_unbilled_value: number
  credit_limit: number
}

interface LineItem {
  id: string
  product: Product
  quantity: string
}

interface UnbilledStockMultiProductFormProps {
  products: Product[]
  userId: string
}

export function UnbilledStockMultiProductForm({ products, userId }: UnbilledStockMultiProductFormProps) {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [searchCustomer, setSearchCustomer] = useState("")
  const [customers, setCustomers] = useState<Customer[]>([])
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null)
  const [lineItems, setLineItems] = useState<LineItem[]>([])
  const [productSearchOpen, setProductSearchOpen] = useState(false)
  const [productSearchValue, setProductSearchValue] = useState("")
  const [highlightedIndex, setHighlightedIndex] = useState(0)
  const [formData, setFormData] = useState({
    customer_id: "",
    customer_name: "",
    customer_mobile: "",
    given_date: new Date().toISOString().split("T")[0],
    advance_amount: "",
    notes: "",
  })

  // Search customers - auto-search on typing
  useEffect(() => {
    const searchCustomers = async () => {
      if (!searchCustomer.trim()) {
        setCustomers([])
        return
      }

      try {
        const { data, error } = await supabase
          .from("customers")
          .select("*")
          .or(`name.ilike.%${searchCustomer}%,mobile.ilike.%${searchCustomer}%`)
          .limit(10)

        if (error) throw error

        // Calculate total unbilled value for each customer
        const customerIds = data?.map(c => c.id) || []
        if (customerIds.length === 0) {
          setCustomers([])
          return
        }

        const { data: unbilledData } = await supabase
          .from("unbilled_stock")
          .select("customer_id, total_bill_value")
          .in("customer_id", customerIds)
          .eq("billing_status", "pending")

        const customersWithTotals = data?.map((customer: any) => ({
          id: customer.id,
          name: customer.name,
          mobile: customer.mobile || "",
          total_unbilled_value: unbilledData?.filter(u => u.customer_id === customer.id)
            .reduce((sum: number, item: any) => sum + (item.total_bill_value || 0), 0) || 0,
          credit_limit: customer.credit_limit || 50000,
        })) || []

        setCustomers(customersWithTotals)
      } catch (err) {
        console.error("Customer search error:", err)
      }
    }

    const debounceTimer = setTimeout(() => {
      searchCustomers()
    }, 300)

    return () => clearTimeout(debounceTimer)
  }, [searchCustomer])

  // Select customer
  const handleSelectCustomer = (customer: Customer) => {
    setSelectedCustomer(customer)
    setFormData({
      ...formData,
      customer_id: customer.id,
      customer_name: customer.name,
      customer_mobile: customer.mobile,
    })
    setSearchCustomer("")
    setCustomers([])
  }

  const filteredProducts = products.filter(
    (product) =>
      productSearchValue &&
      (product.name.toLowerCase().includes(productSearchValue.toLowerCase()) ||
        product.product_code?.toLowerCase().includes(productSearchValue.toLowerCase()) ||
        product.category?.toLowerCase().includes(productSearchValue.toLowerCase()))
  )

  // Handle product selection
  const handleProductSelect = (product: Product) => {
    if (lineItems.some(item => item.product.id === product.id)) {
      setError("Product already added")
      setTimeout(() => setError(null), 3000)
      return
    }
    const newItem: LineItem = {
      id: Math.random().toString(36).substr(2, 9),
      product,
      quantity: "1"
    }
    setLineItems([...lineItems, newItem])
    setProductSearchValue("")
    setProductSearchOpen(false)
  }

  const handleRemoveItem = (id: string) => {
    setLineItems(lineItems.filter(item => item.id !== id))
  }

  const handleUpdateQuantity = (id: string, value: string) => {
    const parsed = value ? Math.max(0.01, parseFloat(value)).toString() : "1"
    setLineItems(lineItems.map(item => 
      item.id === id ? { ...item, quantity: parsed } : item
    ))
  }

  const handleIncrementQty = (id: string) => {
    setLineItems(lineItems.map(item => 
      item.id === id ? { ...item, quantity: (parseFloat(item.quantity || "1") + 1).toString() } : item
    ))
  }

  const handleDecrementQty = (id: string) => {
    setLineItems(lineItems.map(item => 
      item.id === id ? { ...item, quantity: Math.max(1, parseFloat(item.quantity || "1") - 1).toString() } : item
    ))
  }

  const calculateTotals = () => {
    const totalQuantity = lineItems.reduce((sum, item) => 
      sum + (parseFloat(item.quantity) || 0), 0)
    
    const totalValue = lineItems.reduce((sum, item) => {
      const qty = parseFloat(item.quantity) || 0
      const dp = item.product.distributor_price || 0
      return sum + (qty * dp)
    }, 0)

    const potentialMRP = lineItems.reduce((sum, item) => {
      const qty = parseFloat(item.quantity) || 0
      const mrp = item.product.selling_price || 0
      return sum + (qty * mrp)
    }, 0)

    return { totalQuantity, totalValue, potentialMRP }
  }

  const generateReferenceNumber = () => {
    const date = new Date().toISOString().split('T')[0].replace(/-/g, '')
    const random = Math.random().toString(36).substring(2, 8).toUpperCase()
    return `UB-${date}-${random}`
  }

  const { totalQuantity, totalValue, potentialMRP } = calculateTotals()
  const advanceAmount = parseFloat(formData.advance_amount) || 0
  const remainingDue = totalValue - advanceAmount

  // Check if customer exceeds limit
  const remainingLimit = selectedCustomer
    ? selectedCustomer.credit_limit - selectedCustomer.total_unbilled_value - totalValue
    : 0
  const exceedsLimit = selectedCustomer ? remainingLimit < 0 : false

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError(null)
    setSuccess(false)

    // Validation
    if (!formData.customer_id) {
      setError("Please select a customer")
      setIsLoading(false)
      return
    }

    if (lineItems.length === 0) {
      setError("Please add at least one product")
      setIsLoading(false)
      return
    }

    const invalidItems = lineItems.filter(item => !item.quantity || parseFloat(item.quantity) <= 0)
    if (invalidItems.length > 0) {
      setError("Please ensure all products have valid quantities")
      setIsLoading(false)
      return
    }

    if (exceedsLimit) {
      setError(`Customer limit exceeded! Remaining limit: ${formatINR(remainingLimit)}`)
      setIsLoading(false)
      return
    }

    try {
      const referenceNumber = generateReferenceNumber()

      // Step 1: Insert main unbilled stock record (header)
      const { data: unbilledEntry, error: unbilledError } = await supabase
        .from("unbilled_stock")
        .insert({
          reference_number: referenceNumber,
          customer_id: formData.customer_id,
          customer_name: formData.customer_name,
          customer_mobile: formData.customer_mobile,
          given_date: formData.given_date,
          total_quantity: totalQuantity,
          total_bill_value: totalValue,
          advance_amount: advanceAmount,
          amount_paid: 0,
          remaining_due: remainingDue,
          billing_status: "pending",
          notes: formData.notes || null,
          created_by: userId,
        })
        .select()
        .single()

      if (unbilledError) throw unbilledError

      // Step 2: Insert product line items
      const productInserts = lineItems.map(item => ({
        unbilled_stock_id: unbilledEntry.id,
        product_id: item.product.id,
        product_name: item.product.name,
        product_code: item.product.product_code || null,
        quantity_given: parseFloat(item.quantity),
        unit_price: item.product.distributor_price || 0,
        unit_mrp: item.product.selling_price || 0,
        notes: null
      }))

      const { error: productsError } = await supabase
        .from("unbilled_stock_products")
        .insert(productInserts)

      if (productsError) {
        // Rollback main entry if products insert fails
        await supabase.from("unbilled_stock").delete().eq("id", unbilledEntry.id)
        throw productsError
      }

      setSuccess(true)
      toast.success("Unbilled stock entry created successfully")

      // Redirect after showing success message
      setTimeout(() => {
        router.push("/dashboard/unbilled-stock")
        router.refresh()
      }, 2000)
    } catch (err: any) {
      setError(err.message || "Failed to add unbilled stock")
      toast.error(err.message || "Failed to add unbilled stock")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <Card className="border-l-4 border-l-amber-400">
        <CardHeader className="bg-gradient-to-r from-slate-50 to-slate-100 pb-4">
          <div className="flex items-start justify-between">
            <div>
              <CardTitle className="text-base font-medium text-slate-800 flex items-center gap-2">
                Unbilled / Due Stock Entry (Multi-Product)
              </CardTitle>
              <CardDescription className="mt-2 text-sm">
                <strong className="text-amber-700">CRITICAL:</strong> Enter stock at EVENT TIME
                (when stock is given without bill). NOT during audit.
              </CardDescription>
            </div>
            <Badge variant="outline" className="bg-amber-50 text-amber-800 border-amber-300">
              Event Time Entry
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="space-y-6 pt-6">
          {/* Customer Search Section */}
          <div className="space-y-4 p-4 bg-slate-50 rounded-lg border border-slate-200">
            <Label className="text-base font-semibold flex items-center gap-2">
              <User className="h-4 w-4" />
              Customer / Person Details
            </Label>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="search_customer">Search Customer</Label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <Input
                    id="search_customer"
                    placeholder="Type name or mobile..."
                    value={searchCustomer}
                    onChange={(e) => setSearchCustomer(e.target.value)}
                    className="pl-10"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Customer Name <span className="text-red-600">*</span></Label>
                <Input
                  value={formData.customer_name}
                  readOnly
                  placeholder="Select customer"
                  className="bg-slate-100"
                />
              </div>

              <div className="space-y-2">
                <Label>Mobile</Label>
                <Input
                  value={formData.customer_mobile}
                  readOnly
                  placeholder="Auto-filled"
                  className="bg-slate-100"
                />
              </div>
            </div>

            {/* Customer Search Results */}
            {customers.length > 0 && (
              <div className="space-y-2">
                <Label>Select Customer</Label>
                <div className="grid grid-cols-1 gap-2 max-h-64 overflow-y-auto">
                  {customers.map((customer) => (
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
                          <p className="text-sm text-slate-600">{customer.mobile}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-medium">
                            Unbilled: {formatINR(customer.total_unbilled_value)}
                          </p>
                          <p className="text-xs text-slate-500">
                            Limit: {formatINR(customer.credit_limit)}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Selected Customer Info */}
            {selectedCustomer && (
              <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-sm">
                  <div>
                    <p className="text-slate-600">Current Unbilled:</p>
                    <p className="font-bold text-blue-900">
                      {formatINR(selectedCustomer.total_unbilled_value)}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-600">Credit Limit:</p>
                    <p className="font-bold text-blue-900">{formatINR(selectedCustomer.credit_limit)}</p>
                  </div>
                  <div>
                    <p className="text-slate-600">After This Order:</p>
                    <p className={`font-bold ${remainingLimit >= 0 ? "text-green-700" : "text-red-700"}`}>
                      {formatINR(Math.max(0, remainingLimit))}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Product Selection Section */}
          <div className="space-y-4 p-4 bg-slate-50 rounded-lg border border-slate-200">
            <Label className="text-base font-semibold flex items-center gap-2">
              <Package className="h-4 w-4" />
              Product Details
            </Label>

            <div className="space-y-2">
              <Label htmlFor="product">
                Search & Add Products <span className="text-red-600">*</span>
              </Label>
              <div className="relative">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <Input
                    id="product"
                    type="text"
                    placeholder="Search by name, code, or category..."
                    value={productSearchValue}
                    onChange={(e) => {
                      setProductSearchValue(e.target.value)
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

                {productSearchOpen && productSearchValue && (
                  <div className="absolute z-50 w-full mt-2 bg-white border border-slate-200 rounded-lg shadow-lg max-h-80 overflow-y-auto">
                    {filteredProducts.length === 0 ? (
                      <div className="p-4 text-center text-sm text-slate-500">
                        No products found
                      </div>
                    ) : (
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
                            <div className="font-medium text-slate-900">{product.name}</div>
                            <div className="text-xs text-slate-500 flex gap-3 mt-1">
                              <span>Code: {product.product_code || "N/A"}</span>
                              <span>Category: {product.category || "N/A"}</span>
                              <span>DP: ₹{product.distributor_price || 0}</span>
                              <span>MRP: ₹{product.selling_price || 0}</span>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {productSearchOpen && !productSearchValue && (
                <div className="mt-2 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                  <p className="text-sm text-blue-700">
                    Start typing to search for products...
                  </p>
                </div>
              )}
            </div>

            {/* Line Items Table */}
            {lineItems.length > 0 && (
              <div className="mt-4">
                <h3 className="font-semibold text-slate-900 mb-3">Selected Products ({lineItems.length})</h3>
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse">
                    <thead className="bg-slate-100">
                      <tr>
                        <th className="text-left p-3 text-sm font-semibold">Product</th>
                        <th className="text-left p-3 text-sm font-semibold">Code</th>
                        <th className="text-right p-3 text-sm font-semibold">DP</th>
                        <th className="text-right p-3 text-sm font-semibold">MRP</th>
                        <th className="text-center p-3 text-sm font-semibold">Quantity</th>
                        <th className="text-right p-3 text-sm font-semibold">Total</th>
                        <th className="text-center p-3 text-sm font-semibold">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {lineItems.map((item) => {
                        const qty = parseFloat(item.quantity) || 0
                        const dp = item.product.distributor_price || 0
                        const mrp = item.product.selling_price || 0
                        const total = qty * dp

                        return (
                          <tr key={item.id} className="border-b">
                            <td className="p-3 text-sm font-medium">{item.product.name}</td>
                            <td className="p-3 text-sm">{item.product.product_code || "N/A"}</td>
                            <td className="p-3 text-sm text-right">₹{dp}</td>
                            <td className="p-3 text-sm text-right">₹{mrp}</td>
                            <td className="p-3">
                              <div className="flex items-center justify-center gap-2">
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  onClick={() => handleDecrementQty(item.id)}
                                  className="h-8 w-8 p-0"
                                >
                                  <Minus className="h-3 w-3" />
                                </Button>
                                <Input
                                  type="number"
                                  step="0.01"
                                  value={item.quantity}
                                  onChange={(e) => handleUpdateQuantity(item.id, e.target.value)}
                                  className="w-20 text-center"
                                />
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  onClick={() => handleIncrementQty(item.id)}
                                  className="h-8 w-8 p-0"
                                >
                                  <Plus className="h-3 w-3" />
                                </Button>
                              </div>
                            </td>
                            <td className="p-3 text-sm text-right font-semibold">₹{total.toFixed(2)}</td>
                            <td className="p-3 text-center">
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => handleRemoveItem(item.id)}
                                className="h-8 w-8 p-0 text-red-600 hover:text-red-700 hover:bg-red-50"
                              >
                                <X className="h-4 w-4" />
                              </Button>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Summary */}
                <div className="mt-4 p-4 bg-white rounded-lg border-2 border-blue-200">
                  <div className="grid grid-cols-3 gap-4 text-sm">
                    <div>
                      <p className="text-slate-600">Total Quantity:</p>
                      <p className="font-bold text-lg text-slate-900">{totalQuantity.toFixed(2)}</p>
                    </div>
                    <div>
                      <p className="text-slate-600">Total Value (DP):</p>
                      <p className="font-bold text-lg text-blue-900">{formatINR(totalValue)}</p>
                    </div>
                    <div>
                      <p className="text-slate-600">Potential MRP:</p>
                      <p className="font-bold text-lg text-green-900">{formatINR(potentialMRP)}</p>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Financial Details */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="given_date" className="flex items-center gap-2">
                <Calendar className="h-4 w-4" />
                Given Date <span className="text-red-600">*</span>
              </Label>
              <Input
                id="given_date"
                type="date"
                value={formData.given_date}
                onChange={(e) => setFormData({ ...formData, given_date: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="advance_amount" className="flex items-center gap-2">
                <DollarSign className="h-4 w-4" />
                Advance Amount (Optional)
              </Label>
              <Input
                id="advance_amount"
                type="number"
                step="0.01"
                value={formData.advance_amount}
                onChange={(e) => setFormData({ ...formData, advance_amount: e.target.value })}
                placeholder="0.00"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-slate-600">Remaining Due</Label>
              <Input
                value={formatINR(Math.max(0, remainingDue))}
                readOnly
                className="bg-slate-100 font-bold text-amber-700"
              />
            </div>
          </div>

          {/* Notes */}
          <div className="space-y-2">
            <Label htmlFor="notes">Notes (Optional)</Label>
            <Textarea
              id="notes"
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              placeholder="Additional notes about this transaction..."
              rows={3}
            />
          </div>

          {/* Warning if limit exceeded */}
          {exceedsLimit && (
            <div className="p-4 bg-red-50 border-2 border-red-300 rounded-lg flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-red-600 mt-0.5" />
              <div>
                <p className="font-semibold text-red-900">Credit Limit Exceeded!</p>
                <p className="text-sm text-red-700">
                  This transaction will exceed the customer's credit limit by{" "}
                  {formatINR(Math.abs(remainingLimit))}.
                </p>
              </div>
            </div>
          )}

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
              <p className="text-sm text-green-900">Unbilled stock entry added successfully!</p>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex gap-3 pt-4 border-t">
            <Button type="button" variant="outline" onClick={() => router.back()} disabled={isLoading}>
              Cancel
            </Button>
            <Button 
              type="submit" 
              disabled={isLoading || exceedsLimit || lineItems.length === 0} 
              className="flex-1"
            >
              {isLoading ? "Creating..." : `Save ${lineItems.length} Product(s)`}
            </Button>
          </div>

          {/* Info Box */}
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg">
            <p className="text-sm text-slate-700">
              <strong>Note:</strong> All products will be saved as ONE transaction. This entry will be automatically 
              fetched during audit. When this stock is billed in your billing software, remember to mark it as billed 
              to remove it from this list.
            </p>
          </div>
        </CardContent>
      </Card>
    </form>
  )
}
