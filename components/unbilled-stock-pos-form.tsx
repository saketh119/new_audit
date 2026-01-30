"use client"

import { useState, useEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import { supabase } from "@/lib/supabase/client"
import type { Product } from "@/lib/types"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Search,
  User,
  Phone,
  Package,
  Calendar,
  AlertCircle,
  CheckCircle2,
  X,
  Plus,
  Minus,
  Trash2,
  UserPlus,
  RotateCcw,
  Scan,
  CreditCard,
  Banknote,
  Smartphone
} from "lucide-react"
import { formatINR } from "@/lib/currency"
import { toast } from "sonner"

interface Customer {
  id: string
  name: string
  mobile_number: string
  customer_id?: string
  upline_name?: string
  total_unbilled_value: number
  credit_limit: number
}

interface LineItem {
  id: string
  product: Product
  quantity: number
}

interface PaymentMode {
  type: 'cash' | 'upi'
  amount: number
}

interface UnbilledStockPosFormProps {
  products: Product[]
  userId: string
  staffMembers?: Array<{ id: string; name: string }>
}

export function UnbilledStockPosForm({ products, userId, staffMembers = [] }: UnbilledStockPosFormProps) {
  const router = useRouter()
  const productSearchRef = useRef<HTMLInputElement>(null)
  const customerSearchRef = useRef<HTMLInputElement>(null)
  const barcodeInputRef = useRef<HTMLInputElement>(null)

  // State Management
  const [isLoading, setIsLoading] = useState(false)
  const [showNewCustomerDialog, setShowNewCustomerDialog] = useState(false)
  const [showPaymentDialog, setShowPaymentDialog] = useState(false)
  const [showLimitWarning, setShowLimitWarning] = useState(false)

  // Customer State
  const [customerSearch, setCustomerSearch] = useState("")
  const [customers, setCustomers] = useState<Customer[]>([])
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null)
  const [showCustomerDropdown, setShowCustomerDropdown] = useState(false)

  // New Customer Form
  const [newCustomer, setNewCustomer] = useState({
    name: "",
    mobile: "",
    customerId: "",
    uplineName: ""
  })

  // Product State
  const [productSearch, setProductSearch] = useState("")
  const [showProductDropdown, setShowProductDropdown] = useState(false)
  const [highlightedIndex, setHighlightedIndex] = useState(0)
  const [lineItems, setLineItems] = useState<LineItem[]>([])

  // Barcode State
  const [barcodeValue, setBarcodeValue] = useState("")
  const [showBarcodeScanner, setShowBarcodeScanner] = useState(false)

  // Form Data
  const [formData, setFormData] = useState({
    staffName: "",
    givenDate: new Date().toISOString().split("T")[0],
    billDueDate: "",
    notes: ""
  })

  // Payment State
  const [paymentModes, setPaymentModes] = useState<PaymentMode[]>([])
  const [advanceAmount, setAdvanceAmount] = useState<number>(0)
  const [cashInputValue, setCashInputValue] = useState("")
  const [upiInputValue, setUpiInputValue] = useState("")

  // Filtered Products for Search
  const filteredProducts = products.filter(p => {
    const search = productSearch.toLowerCase()
    return (
      p.name.toLowerCase().includes(search) ||
      p.product_code?.toLowerCase().includes(search) ||
      p.category?.toLowerCase().includes(search)
    )
  }).slice(0, 10)

  // Load All Customers on Mount
  useEffect(() => {
    const loadCustomers = async () => {
      try {
        const { data: allCustomers, error: customersError } = await supabase
          .from("customers")
          .select("*")
          .order("name")

        if (customersError) throw customersError

        if (!allCustomers || allCustomers.length === 0) {
          setCustomers([])
          return
        }

        const customerIds = allCustomers.map(c => c.id)
        const { data: unbilledData } = await supabase
          .from("unbilled_stock")
          .select("customer_id, remaining_due")
          .in("customer_id", customerIds)
          .eq("billing_status", "pending")

        const unbilledMap = unbilledData?.reduce((acc: any, item: any) => {
          acc[item.customer_id] = (acc[item.customer_id] || 0) + (item.remaining_due || 0)
          return acc
        }, {}) || {}

        const enrichedCustomers = allCustomers.map(c => ({
          ...c,
          total_unbilled_value: unbilledMap[c.id] || 0
        }))

        setCustomers(enrichedCustomers)
      } catch (err: any) {
        console.error("Error loading customers:", err)
      }
    }

    loadCustomers()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Handle Customer Selection
  const handleSelectCustomer = (customer: Customer) => {
    setSelectedCustomer(customer)
    setCustomerSearch("")
    setShowCustomerDropdown(false)
  }

  // Handle New Customer Creation
  const handleCreateCustomer = async () => {
    if (!newCustomer.name || !newCustomer.mobile || !newCustomer.uplineName) {
      toast.error("Please fill all required fields")
      return
    }

    try {
      const { data, error } = await supabase
        .from("customers")
        .insert({
          name: newCustomer.name,
          mobile_number: newCustomer.mobile,
          customer_id: newCustomer.customerId || null,
          upline_name: newCustomer.uplineName,
          credit_limit: 50000, // Default limit
        })
        .select()
        .single()

      if (error) throw error

      setSelectedCustomer({
        ...data,
        total_unbilled_value: 0
      })

      setNewCustomer({ name: "", mobile: "", customerId: "", uplineName: "" })
      setShowNewCustomerDialog(false)
      toast.success("Customer created successfully")
    } catch (err: any) {
      toast.error(err.message || "Failed to create customer")
    }
  }

  // Handle Product Selection
  const handleSelectProduct = (product: Product) => {
    const existingItem = lineItems.find(item => item.product.id === product.id)

    if (existingItem) {
      // Increase quantity if already exists
      setLineItems(lineItems.map(item =>
        item.product.id === product.id
          ? { ...item, quantity: item.quantity + 1 }
          : item
      ))
    } else {
      // Add new item with quantity = 1
      setLineItems([...lineItems, {
        id: crypto.randomUUID(),
        product,
        quantity: 1
      }])
    }

    setProductSearch("")
    setShowProductDropdown(false)
    setHighlightedIndex(0)

    // Focus back to search
    setTimeout(() => productSearchRef.current?.focus(), 100)
  }

  // Keyboard Navigation for Product Search
  const handleProductKeyDown = (e: React.KeyboardEvent) => {
    if (!filteredProducts.length) return

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault()
        setHighlightedIndex(prev =>
          prev < filteredProducts.length - 1 ? prev + 1 : prev
        )
        break
      case 'ArrowUp':
        e.preventDefault()
        setHighlightedIndex(prev => prev > 0 ? prev - 1 : 0)
        break
      case 'Enter':
        e.preventDefault()
        if (filteredProducts[highlightedIndex]) {
          handleSelectProduct(filteredProducts[highlightedIndex])
        }
        break
      case 'Escape':
        e.preventDefault()
        setShowProductDropdown(false)
        setProductSearch("")
        break
    }
  }

  // Update Quantity
  const updateQuantity = (itemId: string, delta: number) => {
    setLineItems(lineItems.map(item => {
      if (item.id === itemId) {
        const newQty = Math.max(1, item.quantity + delta)
        return { ...item, quantity: newQty }
      }
      return item
    }))
  }

  // Remove Item
  const removeItem = (itemId: string) => {
    setLineItems(lineItems.filter(item => item.id !== itemId))
  }

  // Handle Barcode Scan
  const handleBarcodeScan = () => {
    const barcode = barcodeValue.trim()
    if (!barcode) return

    const product = products.find(p =>
      p.product_code?.toLowerCase() === barcode.toLowerCase() ||
      p.barcode === barcode
    )

    if (product) {
      handleSelectProduct(product)
      setBarcodeValue("")
      toast.success("Product added from barcode")
    } else {
      toast.error("Product not found")
    }
  }

  // Calculate Totals
  const totals = {
    items: lineItems.length,
    quantity: lineItems.reduce((sum, item) => sum + item.quantity, 0),
    pv: lineItems.reduce((sum, item) => sum + (item.quantity * (item.product.pv || 0)), 0),
    value: lineItems.reduce((sum, item) => sum + (item.quantity * (item.product.distributor_price || 0)), 0),
    advance: advanceAmount,
    due: 0
  }
  totals.due = totals.value - totals.advance

  // Credit Limit Check
  const remainingLimit = selectedCustomer
    ? selectedCustomer.credit_limit - selectedCustomer.total_unbilled_value - totals.due
    : 0
  const exceedsLimit = selectedCustomer ? remainingLimit < 0 : false

  // Add Payment Mode
  const addPaymentMode = (type: 'cash' | 'upi', amount: number) => {
    if (amount <= 0) return

    const existingMode = paymentModes.find(pm => pm.type === type)
    if (existingMode) {
      setPaymentModes(paymentModes.map(pm =>
        pm.type === type ? { ...pm, amount: pm.amount + amount } : pm
      ))
    } else {
      setPaymentModes([...paymentModes, { type, amount }])
    }
  }

  // Calculate total from payment modes
  useEffect(() => {
    const total = paymentModes.reduce((sum, pm) => sum + pm.amount, 0)
    setAdvanceAmount(total)
  }, [paymentModes])

  // Reset Form
  const resetForm = () => {
    setLineItems([])
    setAdvanceAmount(0)
    setPaymentModes([])
    setProductSearch("")
    setFormData({
      staffName: "",
      givenDate: new Date().toISOString().split("T")[0],
      billDueDate: "",
      notes: ""
    })
  }

  // Submit Form
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!selectedCustomer) {
      toast.error("Please select a customer")
      return
    }

    if (lineItems.length === 0) {
      toast.error("Please add at least one product")
      return
    }

    if (!formData.staffName || !formData.staffName.trim()) {
      toast.error("Please select a staff member")
      return
    }

    if (exceedsLimit) {
      setShowLimitWarning(true)
      return
    }

    await submitForm()
  }

  const submitForm = async () => {
    setIsLoading(true)
    try {
      console.log("Starting form submission...")
      console.log("Selected customer:", selectedCustomer)
      console.log("Line items:", lineItems)
      console.log("Form data:", formData)
      console.log("Totals:", totals)

      const referenceNumber = `UB-${new Date().toISOString().split('T')[0].replace(/-/g, '')}-${Math.random().toString(36).substring(2, 8).toUpperCase()}`
      console.log("Generated reference number:", referenceNumber)

      const insertData = {
        reference_number: referenceNumber,
        customer_id: selectedCustomer!.id,
        customer_name: selectedCustomer!.name,
        customer_mobile: selectedCustomer!.mobile_number,
        given_date: formData.givenDate,
        received_date: formData.givenDate,
        bill_due_date: formData.billDueDate || null,
        quantity: totals.quantity,
        total_quantity: totals.quantity,
        cost_price: 0,
        total_value: totals.value,
        total_bill_value: totals.value,
        advance_amount: totals.advance,
        amount_paid: 0,  // amount_paid is for additional payments AFTER the initial advance
        remaining_due: totals.due,
        billing_status: "pending",
        notes: formData.notes || null,
        created_by: userId,
        staff_name: formData.staffName,
      }
      console.log("Inserting unbilled stock data:", insertData)

      const { data: unbilledEntry, error: unbilledError } = await supabase
        .from("unbilled_stock")
        .insert(insertData)
        .select()
        .single()

      if (unbilledError) {
        console.error("Error inserting unbilled stock:", unbilledError)
        throw unbilledError
      }
      console.log("Unbilled entry created:", unbilledEntry)

      const productInserts = lineItems.map(item => ({
        unbilled_stock_id: unbilledEntry.id,
        product_id: item.product.id,
        product_name: item.product.name,
        product_code: item.product.product_code || null,
        quantity_given: item.quantity,
        quantity_billed: 0,
        quantity_remaining: item.quantity,
        unit_price: item.product.distributor_price || 0,
        unit_mrp: item.product.selling_price || 0,
        // Note: total_value and potential_mrp_value are generated columns - don't insert them
        pv: item.product.pv || 0,
      }))
      console.log("Inserting products:", productInserts)

      const { data: insertedProducts, error: productsError } = await supabase
        .from("unbilled_stock_products")
        .insert(productInserts)
        .select()

      if (productsError) {
        console.error("=== PRODUCT INSERT ERROR ===")
        console.error("Code:", productsError.code)
        console.error("Message:", productsError.message)
        console.error("Details:", productsError.details)
        console.error("Hint:", productsError.hint)
        console.error("Sample Product Data:", JSON.stringify(productInserts[0], null, 2))
        console.error("========================")
        
        const errorMsg = productsError.message || productsError.hint || productsError.details || 
                        "Failed to insert products. Check database table schema."
        throw new Error(errorMsg)
      }
      console.log("Products inserted successfully:", insertedProducts)
      console.log("Products inserted successfully")

      // Insert payment details if any
      if (paymentModes.length > 0) {
        const paymentInserts = paymentModes.map(pm => ({
          unbilled_stock_id: unbilledEntry.id,
          payment_mode: pm.type,
          amount: pm.amount,
          payment_date: formData.givenDate,
        }))
        console.log("Inserting payments:", paymentInserts)
        await supabase.from("unbilled_stock_payments").insert(paymentInserts)
      }

      console.log("Submission successful! Redirecting...")
      setIsLoading(false) // Reset loading state
      toast.success("Unbilled stock entry created successfully!")

      // Delay navigation to allow the user to see the success toast
      setTimeout(() => {
        router.push("/dashboard/manage-stock")
        router.refresh()
      }, 2000) // Increased to 2 seconds to see the toast
    } catch (err: any) {
      console.error("Submission error:", err)
      console.error("Error details:", JSON.stringify(err, null, 2))
      setIsLoading(false)
      toast.error(err.message || "Failed to create entry")
    }
  }

  return (
    <div className="bg-slate-50">
      {/* Header */}
      <div className="bg-white border-b shadow-sm sticky top-0 z-40">
        <div className="max-w-[1600px] mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-xl font-bold text-slate-900">Unbilled Stock / Customer Due</h1>
              <p className="text-sm text-slate-600">POS-style product entry</p>
            </div>
            <div className="flex items-center gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={resetForm}
                className="gap-2"
              >
                <RotateCcw className="h-4 w-4" />
                Reset
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => router.back()}
              >
                Cancel
              </Button>
            </div>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="max-w-[1600px] mx-auto p-4">
        <div className="grid grid-cols-12 gap-4">
          {/* LEFT SIDE - Customer & Product Search */}
          <div className="col-span-8 space-y-4">
            {/* Customer Section */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <User className="h-5 w-5 text-blue-600" />
                  Customer Details
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex gap-2">
                  <div className="flex-1">
                    <Label className="text-sm">Select Customer <span className="text-red-600">*</span></Label>
                    {!selectedCustomer ? (
                      <select
                        value=""
                        onChange={(e) => {
                          const customer = customers.find(c => c.id === e.target.value)
                          if (customer) handleSelectCustomer(customer)
                        }}
                        className="w-full mt-1 h-10 px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white"
                        required
                      >
                        <option value="">-- Select Customer --</option>
                        {customers.map((customer) => (
                          <option key={customer.id} value={customer.id}>
                            {customer.name} - {customer.mobile_number}
                            {customer.total_unbilled_value > 0 ? ` (Due: ${formatINR(customer.total_unbilled_value)})` : ''}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <div className={`mt-1 p-3 rounded-lg border ${exceedsLimit ? "bg-red-50 border-red-200" : "bg-green-50 border-green-200"
                        }`}>
                        <div className="flex items-start justify-between">
                          <div>
                            <p className="font-medium text-slate-900">{selectedCustomer.name}</p>
                            <p className="text-sm text-slate-600">{selectedCustomer.mobile_number}</p>
                            {selectedCustomer.customer_id && (
                              <p className="text-xs text-slate-500">ID: {selectedCustomer.customer_id}</p>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <div className="text-right">
                              <p className={`font-bold ${exceedsLimit ? "text-red-700" : "text-green-700"
                                }`}>
                                {formatINR(Math.max(0, remainingLimit))}
                              </p>
                              <p className="text-xs text-slate-500">Remaining</p>
                            </div>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setSelectedCustomer(null)
                                setCustomerSearch("")
                              }}
                              className="h-8 w-8 p-0"
                            >
                              <X className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setShowNewCustomerDialog(true)}
                    className="mt-6 gap-2"
                  >
                    <UserPlus className="h-4 w-4" />
                    New
                  </Button>
                </div>



                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-sm">Staff Name <span className="text-red-600">*</span></Label>
                    {staffMembers.length > 0 ? (
                      <select
                        value={formData.staffName}
                        onChange={(e) => setFormData({ ...formData, staffName: e.target.value })}
                        className="w-full mt-1 h-10 px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white"
                        required
                      >
                        <option value="">-- Select Staff --</option>
                        {staffMembers.map((staff) => (
                          <option key={staff.id} value={staff.name}>{staff.name}</option>
                        ))}
                      </select>
                    ) : (
                      <Input
                        value={formData.staffName}
                        onChange={(e) => setFormData({ ...formData, staffName: e.target.value })}
                        placeholder="Enter staff name"
                        className="mt-1"
                        required
                      />
                    )}
                  </div>

                  <div>
                    <Label className="text-sm">Given Date <span className="text-red-600">*</span></Label>
                    <Input
                      type="date"
                      value={formData.givenDate}
                      onChange={(e) => setFormData({ ...formData, givenDate: e.target.value })}
                      className="mt-1"
                      required
                    />
                  </div>

                  <div>
                    <Label className="text-sm">Bill Due Date</Label>
                    <Input
                      type="date"
                      value={formData.billDueDate}
                      onChange={(e) => setFormData({ ...formData, billDueDate: e.target.value })}
                      className="mt-1"
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Product Search Section */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Package className="h-5 w-5 text-green-600" />
                  Product Search
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex gap-2">
                  <div className="flex-1 relative">
                    <Label className="text-sm">Search Product</Label>
                    <div className="relative mt-1">
                      <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 z-10" />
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
                    </div>

                    {showProductDropdown && productSearch && filteredProducts.length > 0 && (
                      <div className="absolute z-50 w-full mt-1 bg-white border rounded-lg shadow-xl max-h-80 overflow-y-auto">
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

                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setShowBarcodeScanner(!showBarcodeScanner)}
                    className="mt-6 gap-2"
                  >
                    <Scan className="h-4 w-4" />
                    Scan
                  </Button>
                </div>

                {showBarcodeScanner && (
                  <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
                    <Label className="text-sm">Barcode / QR Code</Label>
                    <div className="flex gap-2 mt-1">
                      <Input
                        ref={barcodeInputRef}
                        placeholder="Scan or enter barcode..."
                        value={barcodeValue}
                        onChange={(e) => setBarcodeValue(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault()
                            handleBarcodeScan()
                          }
                        }}
                        autoFocus
                      />
                      <Button
                        type="button"
                        onClick={handleBarcodeScan}
                        size="sm"
                      >
                        Add
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Product Grid */}
            {lineItems.length > 0 && (
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">Selected Products ({lineItems.length})</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2 max-h-[400px] overflow-y-auto pr-1">
                    {lineItems.map((item) => (
                      <div
                        key={item.id}
                        className="p-2 bg-white border border-slate-200 rounded-lg hover:border-green-300 hover:shadow-sm transition-all relative"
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
                            [{item.product.product_code}]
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

                        <div className="bg-green-50 border border-green-200 rounded px-2 py-1 text-center">
                          <p className="text-xs font-bold text-green-800">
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

          {/* RIGHT SIDE - Cart & Summary */}
          <div className="col-span-4 lg:col-span-4">
            <div className="sticky top-24 space-y-4">
              {/* Summary Card */}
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

                    <Separator />

                    <div className="flex justify-between">
                      <span className="font-medium">Total Value</span>
                      <span className="text-lg font-bold text-blue-600">{formatINR(totals.value)}</span>
                    </div>
                  </div>

                  <Separator />

                  {/* Payment Section */}
                  <div className="space-y-2">
                    <div className="flex justify-between items-center">
                      <Label className="text-sm">Advance Payment</Label>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setShowPaymentDialog(true)}
                        className="gap-2 h-7 text-xs"
                      >
                        <CreditCard className="h-3 w-3" />
                        Add Payment
                      </Button>
                    </div>

                    {paymentModes.length > 0 && (
                      <div className="space-y-1">
                        {paymentModes.map((pm, index) => (
                          <div key={index} className="flex justify-between items-center text-xs bg-slate-50 p-2 rounded">
                            <div className="flex items-center gap-2">
                              {pm.type === 'cash' ? (
                                <Banknote className="h-3 w-3 text-green-600" />
                              ) : (
                                <Smartphone className="h-3 w-3 text-blue-600" />
                              )}
                              <span className="capitalize">{pm.type}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="font-semibold">{formatINR(pm.amount)}</span>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => setPaymentModes(paymentModes.filter((_, i) => i !== index))}
                                className="h-5 w-5 p-0"
                              >
                                <X className="h-3 w-3" />
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="flex justify-between items-center p-2 bg-amber-50 rounded">
                      <span className="text-sm font-medium">Advance Received</span>
                      <span className="text-lg font-bold text-amber-700">{formatINR(totals.advance)}</span>
                    </div>

                    <div className="flex justify-between items-center p-2 bg-green-50 rounded">
                      <span className="text-sm font-medium">Remaining Due</span>
                      <span className="text-lg font-bold text-green-700">{formatINR(totals.due)}</span>
                    </div>
                  </div>

                  <Separator />

                  {/* Notes */}
                  <div>
                    <Label className="text-sm">Notes (Optional)</Label>
                    <Textarea
                      value={formData.notes}
                      onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                      placeholder="Additional notes..."
                      rows={3}
                      className="mt-1 text-sm"
                    />
                  </div>

                  {/* Submit Button */}
                  <Button
                    type="submit"
                    disabled={isLoading || lineItems.length === 0 || !selectedCustomer || !formData.staffName}
                    className="w-full h-12 text-base font-semibold bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700"
                  >
                    {isLoading ? "Creating Entry..." : "Create Entry"}
                  </Button>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </form>

      {/* New Customer Dialog */}
      <Dialog open={showNewCustomerDialog} onOpenChange={setShowNewCustomerDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader className="px-6">
            <DialogTitle className="flex items-center gap-2">
              <UserPlus className="h-5 w-5 text-blue-600" />
              Add New Customer
            </DialogTitle>
            <DialogDescription>
              Create a new customer that will be reusable for future entries
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-5 py-4 px-6">
            <div>
              <Label className="text-sm font-medium mb-2 block">Customer Name <span className="text-red-600">*</span></Label>
              <Input
                value={newCustomer.name}
                onChange={(e) => setNewCustomer({ ...newCustomer, name: e.target.value })}
                placeholder="Enter customer name"
                className="h-10 border-slate-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
              />
            </div>

            <div>
              <Label className="text-sm font-medium mb-2 block">Mobile Number <span className="text-red-600">*</span></Label>
              <Input
                value={newCustomer.mobile}
                onChange={(e) => setNewCustomer({ ...newCustomer, mobile: e.target.value })}
                placeholder="Enter mobile number"
                type="tel"
                className="h-10 border-slate-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
              />
            </div>

            <div>
              <Label className="text-sm font-medium mb-2 block">Customer ID (Optional)</Label>
              <Input
                value={newCustomer.customerId}
                onChange={(e) => setNewCustomer({ ...newCustomer, customerId: e.target.value })}
                placeholder="Enter customer ID"
                className="h-10 border-slate-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
              />
            </div>

            <div>
              <Label className="text-sm font-medium mb-2 block">Upline / Distributor Name <span className="text-red-600">*</span></Label>
              <Input
                value={newCustomer.uplineName}
                onChange={(e) => setNewCustomer({ ...newCustomer, uplineName: e.target.value })}
                placeholder="Enter upline name"
                className="h-10 border-slate-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
              />
            </div>
          </div>

          <DialogFooter className="px-6">
            <Button
              variant="outline"
              onClick={() => {
                setShowNewCustomerDialog(false)
                setNewCustomer({ name: "", mobile: "", customerId: "", uplineName: "" })
              }}
            >
              Cancel
            </Button>
            <Button onClick={handleCreateCustomer}>
              Create Customer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Payment Dialog */}
      <Dialog open={showPaymentDialog} onOpenChange={setShowPaymentDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CreditCard className="h-5 w-5 text-green-600" />
              Add Advance Payment
            </DialogTitle>
            <DialogDescription>
              Add advance amount received from customer (Cash + UPI)
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            {/* Cash Payment */}
            <div className="p-4 border rounded-lg">
              <div className="flex items-center gap-2 mb-2">
                <Banknote className="h-5 w-5 text-green-600" />
                <Label className="text-base">Cash</Label>
              </div>
              <div className="flex gap-2">
                <Input
                  type="number"
                  step="1"
                  min="0"
                  placeholder="Enter cash amount"
                  value={cashInputValue}
                  onChange={(e) => setCashInputValue(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      const amount = parseFloat(cashInputValue)
                      if (amount > 0) {
                        addPaymentMode('cash', amount)
                        setCashInputValue('')
                        toast.success('Cash payment added')
                      }
                    }
                  }}
                  className="flex-1"
                />
                <Button
                  type="button"
                  onClick={() => {
                    const amount = parseFloat(cashInputValue || '0')
                    if (amount > 0) {
                      addPaymentMode('cash', amount)
                      setCashInputValue('')
                      toast.success('Cash payment added')
                    } else {
                      toast.error('Please enter a valid amount')
                    }
                  }}
                  className="gap-1"
                >
                  <Plus className="h-4 w-4" />
                  Add
                </Button>
              </div>
            </div>

            {/* UPI Payment */}
            <div className="p-4 border rounded-lg">
              <div className="flex items-center gap-2 mb-2">
                <Smartphone className="h-5 w-5 text-blue-600" />
                <Label className="text-base">UPI</Label>
              </div>
              <div className="flex gap-2">
                <Input
                  type="number"
                  step="1"
                  min="0"
                  placeholder="Enter UPI amount"
                  value={upiInputValue}
                  onChange={(e) => setUpiInputValue(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      const amount = parseFloat(upiInputValue)
                      if (amount > 0) {
                        addPaymentMode('upi', amount)
                        setUpiInputValue('')
                        toast.success('UPI payment added')
                      }
                    }
                  }}
                  className="flex-1"
                />
                <Button
                  type="button"
                  onClick={() => {
                    const amount = parseFloat(upiInputValue || '0')
                    if (amount > 0) {
                      addPaymentMode('upi', amount)
                      setUpiInputValue('')
                      toast.success('UPI payment added')
                    } else {
                      toast.error('Please enter a valid amount')
                    }
                  }}
                  className="gap-1"
                >
                  <Plus className="h-4 w-4" />
                  Add
                </Button>
              </div>
            </div>

            {/* Show current payments in dialog */}
            {paymentModes.length > 0 && (
              <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
                <p className="text-sm font-medium text-green-800 mb-2">Added Payments:</p>
                <div className="space-y-1">
                  {paymentModes.map((pm, index) => (
                    <div key={index} className="flex justify-between text-sm">
                      <span className="capitalize flex items-center gap-2">
                        {pm.type === 'cash' ? <Banknote className="h-3 w-3" /> : <Smartphone className="h-3 w-3" />}
                        {pm.type}
                      </span>
                      <span className="font-semibold">{formatINR(pm.amount)}</span>
                    </div>
                  ))}
                  <div className="flex justify-between text-sm font-bold pt-2 border-t border-green-300 mt-2">
                    <span>Total Advance</span>
                    <span className="text-green-700">{formatINR(advanceAmount)}</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button onClick={() => setShowPaymentDialog(false)}>
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Credit Limit Warning Dialog */}
      <Dialog open={showLimitWarning} onOpenChange={setShowLimitWarning}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-600">
              <AlertCircle className="h-5 w-5" />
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
                  <p className="font-semibold text-amber-900">{formatINR(totals.due)}</p>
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
    </div>
  )
}
