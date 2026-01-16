"use client"

import React, { useState, useMemo, useEffect } from "react"
import { useRouter } from "next/navigation"
import { supabase } from "@/lib/supabase/client"
import type { Product, Customer, UnbilledStock } from "@/lib/types"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog"
import { Search, Trash2, Package, Plus, UserPlus, X, CheckCircle2, AlertCircle, MessageSquare, Banknote } from "lucide-react"
import { formatINR } from "@/lib/currency"
import { toast } from "sonner"

interface ProductLineItem {
  id: string
  product: Product
  quantity: string
  dp: number
  pv: number
  value: number
}

interface UnbilledStockFormEnhancedProps {
  products: Product[]
  customers: Pick<Customer, "id" | "name" | "mobile_number">[]
  userId: string
}

export function UnbilledStockFormEnhanced({ products, customers: initialCustomers, userId }: UnbilledStockFormEnhancedProps) {
  const router = useRouter()

  // Customer Management State
  const [customers, setCustomers] = useState(initialCustomers)
  const [selectedCustomer, setSelectedCustomer] = useState<Pick<Customer, "id" | "name" | "mobile_number"> | null>(null)
  const [customerSearchQuery, setCustomerSearchQuery] = useState("")
  const [showCustomerSearch, setShowCustomerSearch] = useState(false)
  const [showAddCustomer, setShowAddCustomer] = useState(false)
  const [newCustomerData, setNewCustomerData] = useState({ name: "", mobile: "", reference: "" })

  // Product Selection State
  const [productLineItems, setProductLineItems] = useState<ProductLineItem[]>([])
  const [productSearchQuery, setProductSearchQuery] = useState("")
  const [showProductSearch, setShowProductSearch] = useState(false)
  const [productHighlightedIndex, setProductHighlightedIndex] = useState(0)

  // Payment State
  const [paymentOption, setPaymentOption] = useState<"no_payment" | "advance" | "full">("no_payment")
  const [amountReceived, setAmountReceived] = useState("")
  const [paymentMode, setPaymentMode] = useState<"cash" | "upi" | "card" | "cheque" | "bank_transfer" | "cash+upi" | "other">("cash")
  
  // Staff Selection State
  const [selectedStaff, setSelectedStaff] = useState<{id: string; name: string} | null>(null)
  const [staffList, setStaffList] = useState<{id: string; name: string}[]>([])
  const [staffLoading, setStaffLoading] = useState(false)
  
  // Form Metadata
  const [storeName, setStoreName] = useState("")
  const [receivedDate, setReceivedDate] = useState(new Date().toISOString().split("T")[0])
  const [notes, setNotes] = useState("")
  
  // UI State
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // ============================================================
  // CALCULATIONS
  // ============================================================
  const totals = useMemo(() => {
    const totalProducts = productLineItems.length
    const totalQuantity = productLineItems.reduce((sum, item) => sum + (parseFloat(item.quantity) || 0), 0)
    const totalValue = productLineItems.reduce((sum, item) => sum + item.value, 0)
    const totalPV = productLineItems.reduce((sum, item) => sum + (item.pv * (parseFloat(item.quantity) || 0)), 0)
    const amountPaid = parseFloat(amountReceived) || 0
    const dueAmount = Math.max(0, totalValue - amountPaid)

    return {
      totalProducts,
      totalQuantity,
      totalValue,
      totalPV,
      amountPaid,
      dueAmount
    }
  }, [productLineItems, amountReceived])

  // Update amount received when payment option changes
  useEffect(() => {
    if (paymentOption === "no_payment") {
      setAmountReceived("0")
    } else if (paymentOption === "full") {
      setAmountReceived(Math.round(totals.totalValue).toString())
    }
  }, [paymentOption, totals.totalValue])

  // Fetch staff list on component mount
  useEffect(() => {
    const fetchStaff = async () => {
      try {
        setStaffLoading(true)
        const { data, error } = await supabase
          .from("staff")
          .select("id, name")
          .order("name")
        
        if (error) throw error
        setStaffList(data || [])
      } catch (err: any) {
        console.error("Failed to fetch staff:", err)
      } finally {
        setStaffLoading(false)
      }
    }

    fetchStaff()
  }, [])

  // ============================================================
  // CUSTOMER MANAGEMENT
  // ============================================================
  const filteredCustomers = useMemo(() => {
    if (!customerSearchQuery.trim()) return customers
    const query = customerSearchQuery.toLowerCase()
    return customers.filter(c => 
      c.name.toLowerCase().includes(query) || 
      c.mobile_number?.toLowerCase().includes(query)
    )
  }, [customers, customerSearchQuery])

  const handleSelectCustomer = (customer: Pick<Customer, "id" | "name" | "mobile_number">) => {
    setSelectedCustomer(customer)
    setShowCustomerSearch(false)
    setCustomerSearchQuery("")
  }

  const handleAddNewCustomer = async () => {
    if (!newCustomerData.name.trim()) {
      toast.error("Customer name is required")
      return
    }

    if (!newCustomerData.mobile.trim() || newCustomerData.mobile.length !== 10) {
      toast.error("Valid 10-digit mobile number is required")
      return
    }

    try {
      // Check for duplicate mobile number
      const existing = customers.find(c => c.mobile_number === newCustomerData.mobile)
      if (existing) {
        toast.error("Customer with this mobile number already exists")
        setSelectedCustomer(existing)
        setShowAddCustomer(false)
        return
      }

      const { data, error } = await supabase
        .from("customers")
        .insert({
          name: newCustomerData.name.trim(),
          mobile_number: newCustomerData.mobile.trim(),
          credit_limit: 50000, // Default credit limit
          status: "active"
        })
        .select("id, name, mobile_number")
        .single()

      if (error) throw error

      const newCustomer = data as Pick<Customer, "id" | "name" | "mobile_number">
      setCustomers([...customers, newCustomer])
      setSelectedCustomer(newCustomer)
      setShowAddCustomer(false)
      setNewCustomerData({ name: "", mobile: "", reference: "" })
      toast.success("Customer added successfully")
    } catch (err: any) {
      toast.error(err.message || "Failed to add customer")
    }
  }

  // ============================================================
  // PRODUCT MANAGEMENT
  // ============================================================
  const filteredProducts = useMemo(() => {
    if (!productSearchQuery.trim()) return []
    const query = productSearchQuery.toLowerCase()
    return products.filter(p => 
      p.name.toLowerCase().includes(query) || 
      p.product_code?.toLowerCase().includes(query) ||
      p.category?.toLowerCase().includes(query)
    )
  }, [products, productSearchQuery])

  const handleAddProduct = (product: Product) => {
    // Check if already added
    if (productLineItems.some(item => item.product.id === product.id)) {
      toast.error("Product already added")
      return
    }

    const newItem: ProductLineItem = {
      id: crypto.randomUUID(),
      product,
      quantity: "1",
      dp: product.distributor_price || 0,
      pv: product.pv || 0,
      value: product.distributor_price || 0
    }

    setProductLineItems([...productLineItems, newItem])
    setShowProductSearch(false)
    setProductSearchQuery("")
    toast.success(`${product.name} added`)
  }

  const handleUpdateQuantity = (itemId: string, quantity: string) => {
    setProductLineItems(items =>
      items.map(item => {
        if (item.id === itemId) {
          const qty = parseFloat(quantity) || 0
          return {
            ...item,
            quantity,
            value: qty * item.dp
          }
        }
        return item
      })
    )
  }

  const handleRemoveProduct = (itemId: string) => {
    setProductLineItems(items => items.filter(item => item.id !== itemId))
  }

  // ============================================================
  // FORM SUBMISSION
  // ============================================================
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    // Validation
    if (!selectedCustomer) {
      setError("Please select or add a customer")
      toast.error("Please select or add a customer")
      return
    }

    if (productLineItems.length === 0) {
      setError("Please add at least one product")
      toast.error("Please add at least one product")
      return
    }

    if (productLineItems.some(item => !item.quantity || parseFloat(item.quantity) <= 0)) {
      setError("All products must have valid quantities")
      toast.error("All products must have valid quantities")
      return
    }

    setIsLoading(true)

    try {
      // Prepare unbilled stock entries (one per product)
      const entries: Partial<UnbilledStock>[] = productLineItems.map(item => {
        const qty = parseFloat(item.quantity)
        const itemTotal = item.value
        const share = totals.totalValue > 0 ? itemTotal / totals.totalValue : 0
        const itemPaid = Math.round(totals.amountPaid * share * 100) / 100
        const itemDue = Math.max(0, itemTotal - itemPaid)

        return {
          product_id: item.product.id,
          quantity: qty,
          cost_price: item.dp,
          total_value: itemTotal,
          pv_value: qty * item.pv,
          customer_id: selectedCustomer.id,
          customer_name: selectedCustomer.name,
          customer_mobile: selectedCustomer.mobile_number,
          store_name: storeName.trim() || null,
          received_date: receivedDate,
          amount_paid: itemPaid,
          due_amount: itemDue,
          payment_mode: paymentOption === "no_payment" ? null : paymentMode,
          settlement_status: totals.dueAmount === 0 ? "fully_settled" : "pending",
          entry_type: "event_time",
          is_editable: true,
          audit_auto_included: true,
          status: "pending",
          notes: notes.trim() || null,
          staff_id: selectedStaff?.id || null,
          created_by: userId
        }
      })

      const { error: insertError } = await supabase
        .from("unbilled_stock")
        .insert(entries)

      if (insertError) throw insertError

      toast.success(`Successfully added ${productLineItems.length} product(s) to unbilled stock`)

      // Reset form
      setProductLineItems([])
      setSelectedCustomer(null)
      setPaymentOption("no_payment")
      setAmountReceived("0")
      setStoreName("")
      setNotes("")
      
      // Redirect after success
      setTimeout(() => {
        router.push("/dashboard/unbilled-stock")
        router.refresh()
      }, 1500)
    } catch (err: any) {
      console.error("Error:", err)
      setError(err.message || "Failed to save unbilled stock")
      toast.error(err.message || "Failed to save unbilled stock")
    } finally {
      setIsLoading(false)
    }
  }

  // ============================================================
  // RENDER
  // ============================================================
  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Error Display */}
      {error && (
        <Card className="border-red-200 bg-red-50">
          <CardContent className="pt-6">
            <div className="flex items-center gap-2 text-red-800">
              <AlertCircle className="h-5 w-5" />
              <p className="font-medium">{error}</p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ============================================================ */}
      {/* CUSTOMER SECTION */}
      {/* ============================================================ */}
      <Card className="border-l-4 border-l-blue-500">
        <CardHeader className="pb-4">
          <CardTitle className="flex items-center gap-2 text-lg">
            <UserPlus className="h-5 w-5 text-blue-600" />
            Customer Details
          </CardTitle>
          <CardDescription>Select existing customer or add new one</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {selectedCustomer ? (
            <div className="flex items-center justify-between p-5 bg-linear-to-r from-blue-50 to-blue-100 border-2 border-blue-200 rounded-xl shadow-sm">
              <div className="space-y-1">
                <div className="font-semibold text-lg text-blue-900">{selectedCustomer.name}</div>
                <div className="text-sm text-blue-700 flex items-center gap-1">
                  <span className="font-medium">📱</span>
                  {selectedCustomer.mobile_number}
                </div>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setSelectedCustomer(null)}
                className="hover:bg-blue-200/50"
              >
                <X className="h-5 w-5" />
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="relative">
                <Label className="text-sm font-semibold">Search Customer</Label>
                <div className="relative mt-1.5">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <Input
                    placeholder="Search by name or mobile..."
                    value={customerSearchQuery}
                    onChange={(e) => {
                      setCustomerSearchQuery(e.target.value)
                      setShowCustomerSearch(true)
                    }}
                    onFocus={() => setShowCustomerSearch(true)}
                    className="pl-10 h-11"
                  />
                </div>
                
                {showCustomerSearch && customerSearchQuery && (
                  <div className="absolute z-50 w-full mt-2 bg-white border border-slate-200 rounded-lg shadow-xl max-h-60 overflow-y-auto">
                    {filteredCustomers.length === 0 ? (
                      <div className="p-4 text-center text-sm text-slate-500">
                        No customers found
                      </div>
                    ) : (
                      filteredCustomers.map(customer => (
                        <button
                          key={customer.id}
                          type="button"
                          onClick={() => handleSelectCustomer(customer)}
                          className="w-full text-left p-3 hover:bg-blue-50 border-b last:border-b-0 transition-colors"
                        >
                          <div className="font-medium text-slate-900">{customer.name}</div>
                          <div className="text-sm text-slate-500 mt-0.5">{customer.mobile_number}</div>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>

              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-white px-2 text-slate-500">Or</span>
                </div>
              </div>

              <Dialog open={showAddCustomer} onOpenChange={setShowAddCustomer}>
                <DialogTrigger asChild>
                  <Button type="button" variant="outline" className="w-full h-11 border-2 border-dashed hover:border-blue-400 hover:bg-blue-50">
                    <Plus className="h-4 w-4 mr-2" />
                    Add New Customer
                  </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-md">
                  <DialogHeader>
                    <DialogTitle className="text-xl">Add New Customer</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-5 py-4">
                    <div>
                      <Label htmlFor="newCustomerName" className="text-sm font-semibold">Customer Name *</Label>
                      <Input
                        id="newCustomerName"
                        value={newCustomerData.name}
                        onChange={(e) => setNewCustomerData({ ...newCustomerData, name: e.target.value })}
                        placeholder="Enter customer name"
                        className="mt-1.5 h-11"
                      />
                    </div>
                    <div>
                      <Label htmlFor="newCustomerMobile" className="text-sm font-semibold">Mobile Number *</Label>
                      <Input
                        id="newCustomerMobile"
                        type="tel"
                        value={newCustomerData.mobile}
                        onChange={(e) => setNewCustomerData({ ...newCustomerData, mobile: e.target.value.replace(/\D/g, "").slice(0, 10) })}
                        placeholder="10-digit mobile number"
                        maxLength={10}
                        className="mt-1.5 h-11"
                      />
                    </div>
                    <div>
                      <Label htmlFor="newCustomerRef" className="text-sm font-semibold">Reference / ID (Optional)</Label>
                      <Input
                        id="newCustomerRef"
                        value={newCustomerData.reference}
                        onChange={(e) => setNewCustomerData({ ...newCustomerData, reference: e.target.value })}
                        placeholder="Customer reference or ID"
                        className="mt-1.5 h-11"
                      />
                    </div>
                  </div>
                  <DialogFooter className="gap-2 sm:gap-0">
                    <Button type="button" variant="outline" onClick={() => setShowAddCustomer(false)} className="h-11">
                      Cancel
                    </Button>
                    <Button type="button" onClick={handleAddNewCustomer} className="h-11">
                      Add Customer
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-2 pt-2">
            <div>
              <Label htmlFor="storeName" className="text-sm font-semibold">Store Name (Optional)</Label>
              <Input
                id="storeName"
                value={storeName}
                onChange={(e) => setStoreName(e.target.value)}
                placeholder="Enter store name"
                className="mt-1.5 h-11"
              />
            </div>
            <div>
              <Label htmlFor="staffSelect" className="text-sm font-semibold">Staff Member (Optional)</Label>
              <Select value={selectedStaff?.id || ""} onValueChange={(staffId) => {
                const staff = staffList.find(s => s.id === staffId)
                setSelectedStaff(staff || null)
              }}>
                <SelectTrigger id="staffSelect" className="mt-1.5 h-11">
                  <SelectValue placeholder={staffLoading ? "Loading staff..." : "Select staff member"} />
                </SelectTrigger>
                <SelectContent>
                  {staffList.map(staff => (
                    <SelectItem key={staff.id} value={staff.id}>
                      {staff.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="receivedDate" className="text-sm font-semibold">Date *</Label>
              <Input
                id="receivedDate"
                type="date"
                value={receivedDate}
                onChange={(e) => setReceivedDate(e.target.value)}
                required
                className="mt-1.5 h-11"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ============================================================ */}
      {/* PRODUCT SELECTION SECTION */}
      {/* ============================================================ */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Package className="h-5 w-5 text-green-600" />
            Products
          </CardTitle>
          <CardDescription>Search and add multiple products</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              placeholder="Search by product name or code..."
              value={productSearchQuery}
              onChange={(e) => {
                setProductSearchQuery(e.target.value)
                setShowProductSearch(true)
                setProductHighlightedIndex(0)
              }}
              onFocus={() => setShowProductSearch(true)}
              onKeyDown={(e) => {
                if (!filteredProducts.length) return

                switch (e.key) {
                  case "ArrowDown":
                    e.preventDefault()
                    setProductHighlightedIndex((prev) =>
                      prev < filteredProducts.length - 1 ? prev + 1 : prev
                    )
                    break
                  case "ArrowUp":
                    e.preventDefault()
                    setProductHighlightedIndex((prev) => (prev > 0 ? prev - 1 : 0))
                    break
                  case "Enter":
                    e.preventDefault()
                    if (filteredProducts[productHighlightedIndex]) {
                      handleAddProduct(filteredProducts[productHighlightedIndex])
                    }
                    break
                  case "Escape":
                    setShowProductSearch(false)
                    setProductSearchQuery("")
                    setProductHighlightedIndex(0)
                    break
                }
              }}
              className="pl-10"
            />

            {showProductSearch && productSearchQuery && (
              <div className="absolute z-50 w-full mt-2 bg-white border border-slate-200 rounded-lg shadow-lg max-h-80 overflow-y-auto">
                {filteredProducts.length === 0 ? (
                  <div className="p-4 text-center text-sm text-slate-500">
                    No products found
                  </div>
                ) : (
                  filteredProducts.map((product, index) => (
                    <button
                      key={product.id}
                      type="button"
                      onClick={() => handleAddProduct(product)}
                      className={`w-full text-left p-3 border-b last:border-b-0 ${
                        index === productHighlightedIndex
                          ? "bg-green-100 hover:bg-green-100"
                          : "hover:bg-green-50"
                      }`}
                    >
                      <div className="font-medium">{product.name}</div>
                      <div className="text-sm text-slate-500 flex gap-3 mt-1">
                        <span>Code: {product.product_code || "N/A"}</span>
                        <span>DP: {formatINR(product.distributor_price || 0)}</span>
                        <span>PV: {product.pv || 0}</span>
                      </div>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          {/* Product Line Items */}
          {productLineItems.length > 0 && (
            <div className="border rounded-lg overflow-hidden">
              <table className="w-full">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="text-left p-3 font-semibold text-sm">Product</th>
                    <th className="text-left p-3 font-semibold text-sm w-28">Quantity</th>
                    <th className="text-left p-3 font-semibold text-sm">DP</th>
                    <th className="text-left p-3 font-semibold text-sm">PV</th>
                    <th className="text-right p-3 font-semibold text-sm">Value</th>
                    <th className="w-12"></th>
                  </tr>
                </thead>
                <tbody>
                  {productLineItems.map(item => (
                    <tr key={item.id} className="border-t hover:bg-slate-50">
                      <td className="p-3">
                        <div className="font-medium">{item.product.name}</div>
                        <div className="text-xs text-slate-500">{item.product.product_code}</div>
                      </td>
                      <td className="p-3">
                        <div className="flex items-center gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              const qty = Math.max(0, parseInt(item.quantity) - 1)
                              handleUpdateQuantity(item.id, qty.toString())
                            }}
                            className="h-8 w-8 p-0"
                          >
                            −
                          </Button>
                          <Input
                            type="number"
                            min="0"
                            step="1"
                            value={item.quantity}
                            onChange={(e) => {
                              const val = e.target.value
                              const parsed = val ? Math.max(0, Math.floor(parseFloat(val))).toString() : ""
                              handleUpdateQuantity(item.id, parsed)
                            }}
                            className="w-16 text-center"
                            required
                          />
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              const qty = parseInt(item.quantity) + 1
                              handleUpdateQuantity(item.id, qty.toString())
                            }}
                            className="h-8 w-8 p-0"
                          >
                            +
                          </Button>
                        </div>
                      </td>
                      <td className="p-3 text-sm">{formatINR(item.dp)}</td>
                      <td className="p-3 text-sm">{item.pv}</td>
                      <td className="p-3 text-right font-medium">{formatINR(item.value)}</td>
                      <td className="p-3">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => handleRemoveProduct(item.id)}
                        >
                          <Trash2 className="h-4 w-4 text-red-600" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {productLineItems.length === 0 && (
            <div className="text-center py-8 text-slate-500 bg-slate-50 rounded-lg border-2 border-dashed">
              <Package className="h-12 w-12 mx-auto mb-2 text-slate-400" />
              <p>No products added yet. Search and add products above.</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ============================================================ */}
      {/* TOTALS SECTION (below products) */}
      {/* ============================================================ */}
      {productLineItems.length > 0 && (
        <div className="grid gap-3 md:grid-cols-4">
          <div className="bg-white p-4 rounded-lg border-2 border-slate-200 shadow-sm">
            <div className="text-sm text-slate-600 mb-1">Total Products</div>
            <div className="text-2xl font-bold text-slate-900">{totals.totalProducts}</div>
          </div>
          <div className="bg-white p-4 rounded-lg border-2 border-slate-200 shadow-sm">
            <div className="text-sm text-slate-600 mb-1">Total Quantity</div>
            <div className="text-2xl font-bold text-slate-900">{totals.totalQuantity.toFixed(2)}</div>
          </div>
          <div className="bg-white p-4 rounded-lg border-2 border-slate-200 shadow-sm">
            <div className="text-sm text-slate-600 mb-1">Total PV</div>
            <div className="text-2xl font-bold text-slate-900">{totals.totalPV.toFixed(2)}</div>
          </div>
          <div className="bg-blue-50 p-4 rounded-lg border-2 border-blue-200 shadow-sm">
            <div className="text-sm text-blue-700 mb-1">Total Value</div>
            <div className="text-2xl font-bold text-blue-600">{formatINR(totals.totalValue)}</div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* PAYMENT SECTION */}
      {/* ============================================================ */}
      {productLineItems.length > 0 && (
        <Card className="border-l-4 border-l-green-500">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Banknote className="h-5 w-5 text-green-600" />
              Payment Details
            </CardTitle>
            <CardDescription>Record payment received, if any</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div>
              <Label className="text-sm font-semibold">Payment Option</Label>
              <Select value={paymentOption} onValueChange={(value: any) => setPaymentOption(value)}>
                <SelectTrigger className="mt-1.5 h-11">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="no_payment">No Payment Received</SelectItem>
                  <SelectItem value="advance">Advance Received</SelectItem>
                  <SelectItem value="full">Full Amount Received</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {paymentOption !== "no_payment" && (
              <>
                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <Label htmlFor="amountReceived" className="text-sm font-semibold">Amount Received</Label>
                    <Input
                      id="amountReceived"
                      type="number"
                      min="0"
                      step="1"
                      value={amountReceived}
                      onChange={(e) => {
                        const val = e.target.value
                        // Parse as integer, remove leading zeros
                        const parsed = val ? Math.max(0, Math.floor(parseFloat(val))).toString() : ""
                        setAmountReceived(parsed)
                      }}
                      onWheel={(e) => e.currentTarget.blur()}
                      placeholder="0"
                      disabled={paymentOption === "full"}
                      className="mt-1.5 h-11"
                    />
                  </div>
                  <div>
                    <Label className="text-sm font-semibold">Payment Mode</Label>
                    <Select value={paymentMode} onValueChange={(value: any) => setPaymentMode(value)}>
                      <SelectTrigger className="mt-1.5 h-11">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="cash">Cash</SelectItem>
                        <SelectItem value="upi">UPI</SelectItem>
                        <SelectItem value="cash+upi">Cash + UPI</SelectItem>
                        <SelectItem value="card">Card</SelectItem>
                        <SelectItem value="cheque">Cheque</SelectItem>
                        <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
                        <SelectItem value="other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </>
            )}

            {/* Payment Summary (Amount Received & Due) */}
            {paymentOption !== "no_payment" && (
              <div className="grid gap-3 md:grid-cols-2 pt-4 border-t">
                <div className="bg-green-50 p-4 rounded-lg border-2 border-green-200 shadow-sm">
                  <div className="text-sm text-green-700 mb-1">Amount Received</div>
                  <div className="text-2xl font-bold text-green-600">{formatINR(totals.amountPaid)}</div>
                </div>
                <div className={`p-4 rounded-lg border-2 shadow-sm ${totals.dueAmount > 0 ? 'bg-orange-50 border-orange-200' : 'bg-green-50 border-green-200'}`}>
                  <div className={`text-sm mb-1 ${totals.dueAmount > 0 ? 'text-orange-700' : 'text-green-700'}`}>Due Amount</div>
                  <div className={`text-2xl font-bold ${totals.dueAmount > 0 ? 'text-orange-600' : 'text-green-600'}`}>
                    {formatINR(totals.dueAmount)}
                  </div>
                </div>
              </div>
            )}

            {/* Payment Status Messages */}
            {totals.dueAmount > 0 && paymentOption !== "no_payment" && (
              <div className="mt-4 p-3 bg-orange-50 border border-orange-200 rounded-lg text-sm text-orange-800">
                <strong>Note:</strong> Customer has an outstanding due of {formatINR(totals.dueAmount)}. This will be tracked as receivable in finance.
              </div>
            )}

            {totals.dueAmount === 0 && paymentOption === "full" && (
              <div className="mt-4 p-3 bg-green-50 border border-green-200 rounded-lg text-sm text-green-800">
                <strong>Payment Complete!</strong> Full payment received. No outstanding due.
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* ============================================================ */}
      {/* REFERENCE NUMBER PREVIEW SECTION */}
      {/* ============================================================ */}
      {productLineItems.length > 0 && selectedCustomer && (
        <Card className="border-l-4 border-l-blue-400 bg-blue-50">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2 text-blue-900">
              <CheckCircle2 className="h-5 w-5 text-blue-600" />
              Record Reference Number
            </CardTitle>
            <CardDescription className="text-blue-700">Auto-generated unique identifier for this entry</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="bg-white p-4 rounded-lg border-2 border-blue-200">
              <p className="text-sm text-slate-600 mb-2">Your record will be saved with a unique reference number:</p>
              <div className="text-2xl font-mono font-bold text-blue-600">UBS-YYYYMMDD-XXXXXX</div>
              <p className="text-xs text-slate-500 mt-3">
                Format: UBS (Unbilled Stock) - Date - Sequence number. This reference can be used to track and manage this record.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ============================================================ */}
      {/* NOTES SECTION */}
      {/* ============================================================ */}
      <Card className="border-l-4 border-l-slate-400">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <MessageSquare className="h-5 w-5 text-slate-600" />
            Notes (Optional)
          </CardTitle>
          <CardDescription>Add any additional details or remarks</CardDescription>
        </CardHeader>
        <CardContent>
          <Textarea
            id="notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Add any additional notes..."
            rows={4}
            className="resize-none"
          />
        </CardContent>
      </Card>

      {/* ============================================================ */}
      {/* ACTION BUTTONS */}
      {/* ============================================================ */}
      <div className="flex gap-3">
        <Button
          type="submit"
          disabled={isLoading || !selectedCustomer || productLineItems.length === 0}
        >
          {isLoading ? "Saving..." : "Save Entry"}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => router.push("/dashboard/unbilled-stock")}
          disabled={isLoading}
        >
          Cancel
        </Button>
      </div>
    </form>
  )
}
