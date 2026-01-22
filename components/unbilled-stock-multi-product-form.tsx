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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { AlertTriangle, Search, User, Phone, Package, Calendar, AlertCircle, CheckCircle2, X, Plus, Minus } from "lucide-react"
import { IndianRupee } from "@/components/ui/rupee-icon"
import { formatINR } from "@/lib/currency"
import { toast } from "sonner"

interface Customer {
  id: string
  name: string
  mobile_number: string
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
  const [showLimitWarning, setShowLimitWarning] = useState(false)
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
        const searchTerm = searchCustomer.trim().toLowerCase()
        
        // Fetch all customers first
        const { data: allCustomers, error: customersError } = await supabase
          .from("customers")
          .select("*")
          .limit(100)

        if (customersError) throw customersError

        // Filter on client side for more flexible matching
        const filteredCustomers = allCustomers?.filter((c: any) => 
          c.name.toLowerCase().includes(searchTerm) || 
          (c.mobile_number && c.mobile_number.includes(searchTerm))
        ).slice(0, 10) || []

        if (filteredCustomers.length === 0) {
          setCustomers([])
          return
        }

        // Calculate total unbilled value for each customer
        const customerIds = filteredCustomers.map(c => c.id)
        const { data: unbilledData } = await supabase
          .from("unbilled_stock")
          .select("customer_id, total_bill_value")
          .in("customer_id", customerIds)
          .eq("billing_status", "pending")

        const customersWithTotals = filteredCustomers.map((customer: any) => ({
          id: customer.id,
          name: customer.name,
          mobile_number: customer.mobile_number || "",
          total_unbilled_value: unbilledData?.filter(u => u.customer_id === customer.id)
            .reduce((sum: number, item: any) => sum + (item.total_bill_value || 0), 0) || 0,
          credit_limit: customer.credit_limit || 50000,
        }))

        setCustomers(customersWithTotals)
      } catch (err) {
        console.error("Customer search error:", err)
        setCustomers([])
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
      customer_mobile: customer.mobile_number,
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
    setHighlightedIndex(0)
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

    const totalPV = lineItems.reduce((sum, item) => {
      const qty = parseFloat(item.quantity) || 0
      const pv = item.product.pv || 0
      return sum + (qty * pv)
    }, 0)

    return { totalQuantity, totalValue, totalPV }
  }

  const generateReferenceNumber = () => {
    const date = new Date().toISOString().split('T')[0].replace(/-/g, '')
    const random = Math.random().toString(36).substring(2, 8).toUpperCase()
    return `UB-${date}-${random}`
  }

  const { totalQuantity, totalValue, totalPV } = calculateTotals()
  const advanceAmount = parseFloat(formData.advance_amount) || 0
  const remainingDue = totalValue - advanceAmount

  // Check if customer exceeds limit - based on DUE amount only
  const remainingLimit = selectedCustomer
    ? selectedCustomer.credit_limit - selectedCustomer.total_unbilled_value - remainingDue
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

    // Check limit but don't block - show warning dialog instead
    if (exceedsLimit) {
      setShowLimitWarning(true)
      setIsLoading(false)
      return
    }

    // Proceed with submission
    await submitForm()
  }

  const submitForm = async () => {
    setIsLoading(true)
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
          received_date: formData.given_date,
          quantity: totalQuantity,
          total_quantity: totalQuantity,
          cost_price: 0,
          total_value: totalValue,
          total_bill_value: totalValue,
          advance_amount: advanceAmount,
          amount_paid: advanceAmount,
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
      toast.success(`Successfully added ${lineItems.length} product(s) to unbilled stock`)

      setTimeout(() => {
        router.push("/dashboard/unbilled-stock")
        router.refresh()
      }, 2000)
    } catch (err: any) {
      setError(err.message || "Failed to create unbilled stock entry")
      toast.error(err.message || "Failed to create unbilled stock entry")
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
          <div className="space-y-4 p-6 bg-gradient-to-br from-blue-50 to-slate-50 rounded-xl border-2 border-blue-200 shadow-sm">
            <Label className="text-lg font-semibold flex items-center gap-2 text-slate-800">
              <User className="h-5 w-5 text-blue-600" />
              Customer / Person Details
            </Label>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="search_customer" className="text-sm font-medium text-slate-700">Search Customer</Label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <Input
                    id="search_customer"
                    placeholder="Type name or mobile..."
                    value={searchCustomer}
                    onChange={(e) => setSearchCustomer(e.target.value)}
                    className="pl-10 rounded-xl border-slate-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-200 transition-all"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-sm font-medium text-slate-700">Customer Name <span className="text-red-600">*</span></Label>
                <Input
                  value={formData.customer_name}
                  readOnly
                  placeholder="Select customer"
                  className="bg-white border-slate-300 rounded-xl"
                />
              </div>

              <div className="space-y-2">
                <Label className="text-sm font-medium text-slate-700">Mobile</Label>
                <Input
                  value={formData.customer_mobile}
                  readOnly
                  placeholder="Auto-filled"
                  className="bg-white border-slate-300 rounded-xl"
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
                          <p className="text-sm text-slate-600">{customer.mobile_number}</p>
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

            {/* Display selected customer status */}
            {selectedCustomer && (
              <div className={`p-3 rounded-lg border ${
                exceedsLimit 
                  ? "bg-red-50 border-red-200" 
                  : "bg-green-50 border-green-200"
              }`}>
                <div className="flex items-start justify-between">
                  <div>
                    <p className="font-medium text-slate-900">{selectedCustomer.name}</p>
                    <p className="text-sm text-slate-600">{selectedCustomer.mobile_number}</p>
                    <p className="text-xs text-slate-500 mt-1">
                      Unbilled: {formatINR(selectedCustomer.total_unbilled_value)} / Limit: {formatINR(selectedCustomer.credit_limit)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className={`font-bold ${exceedsLimit ? "text-red-700" : "text-green-700"}`}>
                      {formatINR(Math.max(0, remainingLimit))}
                    </p>
                    <p className="text-xs text-slate-500">Remaining</p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Product Selection Section */}
          <div className="space-y-4 p-6 bg-gradient-to-br from-green-50 to-slate-50 rounded-xl border-2 border-green-200 shadow-sm">
            <div className="flex items-start justify-between">
              <Label className="text-lg font-semibold flex items-center gap-2 text-slate-800">
                <Package className="h-5 w-5 text-green-600" />
                Product Details
              </Label>
              {lineItems.length > 0 && (
                <div className="flex items-center gap-4">
                  <div className="text-center px-5 py-2 bg-blue-100 rounded-xl border-2 border-blue-300 shadow-sm">
                    <p className="text-xs text-blue-700 font-semibold mb-0.5">Qty</p>
                    <p className="text-2xl font-bold text-blue-900">{totalQuantity.toFixed(2)}</p>
                  </div>
                  <div className="text-center px-5 py-2 bg-purple-100 rounded-xl border-2 border-purple-300 shadow-sm">
                    <p className="text-xs text-purple-700 font-semibold mb-0.5">PV</p>
                    <p className="text-2xl font-bold text-purple-900">{totalPV.toFixed(2)}</p>
                  </div>
                  <div className="text-center px-5 py-2 bg-green-100 rounded-xl border-2 border-green-300 shadow-sm">
                    <p className="text-xs text-green-700 font-semibold mb-0.5">DP</p>
                    <p className="text-2xl font-bold text-green-900">{formatINR(totalValue)}</p>
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="product" className="text-sm font-medium text-slate-700">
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
                    className="pl-10 rounded-xl border-slate-300 focus:border-green-500 focus:ring-2 focus:ring-green-200 transition-all"
                  />
                </div>

                {productSearchOpen && productSearchValue && (
                  <div className="absolute z-50 w-full mt-2 bg-white border-2 border-green-200 rounded-xl shadow-xl max-h-80 overflow-y-auto">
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

            {/* Product Line Items */}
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
                        <X className="h-3 w-3" />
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
                          <span className="text-[10px] text-slate-600">PV:</span>
                          <span className="text-sm font-semibold text-purple-600">
                            {item.product.pv?.toFixed(2) || '0.00'}
                          </span>
                        </div>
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
                          onClick={() => handleDecrementQty(item.id)}
                        >
                          <Minus className="h-2.5 w-2.5" />
                        </Button>
                        <Input
                          type="number"
                          step="0.01"
                          value={item.quantity}
                          onChange={(e) => handleUpdateQuantity(item.id, e.target.value)}
                          className="w-12 text-center h-6 text-xs font-bold rounded border focus:border-green-400 focus:ring-1 focus:ring-green-200"
                          min="0.01"
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-6 w-6 p-0 rounded"
                          onClick={() => handleIncrementQty(item.id)}
                        >
                          <Plus className="h-2.5 w-2.5" />
                        </Button>
                      </div>

                      {/* Total Price - Compact */}
                      <div className="bg-green-50 border border-green-200 rounded px-2 py-1 text-center">
                        <p className="text-xs font-bold text-green-800">
                          ₹{(parseFloat(item.quantity) * (item.product.distributor_price || 0)).toFixed(2)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Payment Section */}
          <div className="space-y-5 p-6 bg-gradient-to-br from-amber-50 to-slate-50 rounded-xl border-2 border-amber-200 shadow-sm">
            <Label className="text-lg font-semibold flex items-center gap-2 text-slate-800">
              <IndianRupee className="h-5 w-5 text-amber-600" />
              Payment Details
            </Label>

            {/* Due Amount - Prominent Display */}
            <div className="p-5 bg-gradient-to-br from-amber-100 to-amber-50 rounded-xl border-2 border-amber-400 shadow-md">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-amber-800 font-semibold mb-1">Due Amount / Payable</p>
                  <p className="text-4xl font-bold text-amber-900">{formatINR(remainingDue)}</p>
                </div>
                {advanceAmount > 0 && (
                  <div className="text-right">
                    <p className="text-xs text-slate-600">Total Value</p>
                    <p className="text-lg font-semibold text-slate-700">{formatINR(totalValue)}</p>
                    <p className="text-xs text-green-600 mt-1">- Advance: {formatINR(advanceAmount)}</p>
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="given_date" className="text-sm font-medium text-slate-700">Date Given</Label>
                <Input
                  id="given_date"
                  type="date"
                  value={formData.given_date}
                  onChange={(e) => setFormData({ ...formData, given_date: e.target.value })}
                  className="rounded-xl border-slate-300 focus:border-amber-500 focus:ring-2 focus:ring-amber-200 transition-all"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="advance_amount" className="text-sm font-medium text-slate-700">Advance Amount (Optional)</Label>
                <Input
                  id="advance_amount"
                  type="number"
                  step="1"
                  min="0"
                  value={formData.advance_amount}
                  onChange={(e) => setFormData({ ...formData, advance_amount: e.target.value })}
                  onWheel={(e) => e.currentTarget.blur()}
                  placeholder="0"
                  className="rounded-xl border-slate-300 focus:border-amber-500 focus:ring-2 focus:ring-amber-200 transition-all"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="notes" className="text-sm font-medium text-slate-700">Notes (Optional)</Label>
              <Textarea
                id="notes"
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                placeholder="Additional notes..."
                rows={3}
                className="rounded-xl border-slate-300 focus:border-amber-500 focus:ring-2 focus:ring-amber-200 transition-all"
              />
            </div>
          </div>

          {/* Error Message */}
          {error && (
            <div className="p-5 bg-red-50 border-2 border-red-300 rounded-xl flex items-start gap-3 shadow-sm">
              <AlertCircle className="h-5 w-5 text-red-600 mt-0.5 flex-shrink-0" />
              <div>
                <p className="font-semibold text-red-900">Error</p>
                <p className="text-sm text-red-700">{error}</p>
              </div>
            </div>
          )}

          {/* Success Message */}
          {success && (
            <div className="p-5 bg-green-50 border-2 border-green-300 rounded-xl flex items-start gap-3 shadow-sm">
              <CheckCircle2 className="h-5 w-5 text-green-600 mt-0.5 flex-shrink-0" />
              <div>
                <p className="font-semibold text-green-900">Success!</p>
                <p className="text-sm text-green-700">Entry created successfully. Redirecting...</p>
              </div>
            </div>
          )}

          {/* Submit Buttons */}
          <div className="flex gap-4 pt-2">
            <Button 
              type="button" 
              variant="outline" 
              onClick={() => router.back()}
              className="px-8 rounded-xl border-2 hover:bg-slate-50 transition-all"
            >
              Cancel
            </Button>
            <Button 
              type="submit" 
              disabled={isLoading || lineItems.length === 0 || !formData.customer_id}
              className="flex-1 px-8 rounded-xl bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 shadow-md hover:shadow-lg transition-all"
            >
              {isLoading ? "Creating Entry..." : "Create Unbilled Stock Entry"}
            </Button>
          </div>
        </CardContent>
          {/* Credit Limit Warning Dialog */}
          <Dialog open={showLimitWarning} onOpenChange={setShowLimitWarning}>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2 text-red-600">
                  <AlertTriangle className="h-5 w-5" />
                  Credit Limit Exceeded
                </DialogTitle>
                <DialogDescription>
                  This transaction will exceed the customer's credit limit. Do you want to proceed?
                </DialogDescription>
              </DialogHeader>
              
              <div className="space-y-3 py-4">
                {selectedCustomer && (
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div className="p-3 bg-slate-50 rounded-lg">
                      <p className="text-slate-600 text-xs">Credit Limit</p>
                      <p className="font-semibold text-slate-900">{formatINR(selectedCustomer.credit_limit)}</p>
                    </div>
                    <div className="p-3 bg-slate-50 rounded-lg">
                      <p className="text-slate-600 text-xs">Already Used</p>
                      <p className="font-semibold text-slate-900">{formatINR(selectedCustomer.total_unbilled_value)}</p>
                    </div>
                    <div className="p-3 bg-amber-50 rounded-lg">
                      <p className="text-amber-600 text-xs">This Due Amount</p>
                      <p className="font-semibold text-amber-900">{formatINR(remainingDue)}</p>
                    </div>
                    <div className="p-3 bg-red-50 rounded-lg">
                      <p className="text-red-600 text-xs">Shortfall</p>
                      <p className="font-semibold text-red-900">{formatINR(Math.abs(remainingLimit))}</p>
                    </div>
                  </div>
                )}
              </div>

              <DialogFooter className="gap-2">
                <Button 
                  variant="outline" 
                  onClick={() => {
                    setShowLimitWarning(false)
                    setIsLoading(false)
                  }}
                >
                  Cancel
                </Button>
                <Button 
                  variant="destructive"
                  onClick={() => {
                    setShowLimitWarning(false)
                    submitForm()
                  }}
                  disabled={isLoading}
                >
                  {isLoading ? "Creating..." : "Proceed Anyway"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
      </Card>
    </form>
  )
}
