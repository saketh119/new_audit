"use client"

import React, { useState, useEffect, useRef } from "react"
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
  Search,
  User,
  Package,
  Calendar,
  X,
  Plus,
  Minus,
  Trash2,
  RotateCcw,
  Scan,
  UserPlus
} from "lucide-react"
import { formatINR } from "@/lib/currency"
import { toast } from "sonner"

interface StaffMember {
  id: string
  name: string
  employee_code?: string
  phone_number?: string
  designation?: string
}

interface LineItem {
  id: string
  product: Product
  quantity: number
}

interface StaffUsagePosFormProps {
  products: Product[]
  userId: string
}

export function StaffUsagePosForm({ products, userId }: StaffUsagePosFormProps) {
  const router = useRouter()
  const productSearchRef = useRef<HTMLInputElement>(null)
  const barcodeInputRef = useRef<HTMLInputElement>(null)

  // State Management
  const [isLoading, setIsLoading] = useState(false)
  const [staffMembers, setStaffMembers] = useState<StaffMember[]>([])
  const [selectedStaff, setSelectedStaff] = useState<StaffMember | null>(null)
  const [showNewStaffDialog, setShowNewStaffDialog] = useState(false)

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
    usageCategory: "" as "" | "employee" | "owner" | "store",
    usageDate: new Date().toISOString().split("T")[0],
    stockTakenDate: new Date().toISOString().split("T")[0],
    recoveryMethod: "salary_deduction" as "salary_deduction" | "billed" | "approved_consumption",
    reason: "",
    notes: ""
  })

  // Filtered Products for Search
  const filteredProducts = products.filter(p => {
    const search = productSearch.toLowerCase()
    return (
      p.name.toLowerCase().includes(search) ||
      p.product_code?.toLowerCase().includes(search) ||
      p.category?.toLowerCase().includes(search)
    )
  }).slice(0, 10)

  // Load All Staff Members on Mount
  useEffect(() => {
    const loadStaff = async () => {
      try {
        const { data, error } = await supabase
          .from("staff")
          .select("id, name, employee_code, phone_number, designation")
          .eq("is_active", true)
          .order("name")

        if (error) throw error
        setStaffMembers(data || [])
      } catch (err: any) {
        console.error("Error loading staff:", err)
      }
    }

    loadStaff()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Handle Staff Selection
  const handleSelectStaff = (staffId: string) => {
    const staff = staffMembers.find(s => s.id === staffId)
    if (staff) {
      setSelectedStaff(staff)
    }
  }

  // Handle Product Selection
  const handleSelectProduct = (product: Product) => {
    const existingItem = lineItems.find(item => item.product.id === product.id)

    if (existingItem) {
      setLineItems(lineItems.map(item =>
        item.product.id === product.id
          ? { ...item, quantity: item.quantity + 1 }
          : item
      ))
    } else {
      setLineItems([...lineItems, {
        id: crypto.randomUUID(),
        product,
        quantity: 1
      }])
    }

    setProductSearch("")
    setShowProductDropdown(false)
    setHighlightedIndex(0)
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
    value: lineItems.reduce((sum, item) => sum + (item.quantity * (item.product.distributor_price || 0)), 0)
  }

  // Reset Form
  const resetForm = () => {
    setLineItems([])
    setProductSearch("")
    setSelectedStaff(null)
    setFormData({
      usageCategory: "",
      usageDate: new Date().toISOString().split("T")[0],
      stockTakenDate: new Date().toISOString().split("T")[0],
      recoveryMethod: "salary_deduction",
      reason: "",
      notes: ""
    })
  }

  // Submit Form
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!formData.usageCategory) {
      toast.error("Please select usage category")
      return
    }

    if (!selectedStaff) {
      toast.error("Please select staff/employee")
      return
    }

    if (lineItems.length === 0) {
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
      const referenceCode = `SU-${new Date().toISOString().split('T')[0].replace(/-/g, '')}-${Math.random().toString(36).substring(2, 8).toUpperCase()}`

      const insertData = lineItems.map(item => ({
        reference_code: referenceCode,
        staff_id: selectedStaff!.id,
        staff_name: selectedStaff!.name,
        employee_code: selectedStaff!.employee_code || null,
        phone_number: selectedStaff!.phone_number || null,
        designation: selectedStaff!.designation || null,
        product_id: item.product.id,
        product_name: item.product.name,
        quantity_used: item.quantity,
        unit_price: item.product.distributor_price || 0,
        total_value: item.quantity * (item.product.distributor_price || 0),
        pv_value: item.quantity * (item.product.pv || 0),
        reason: formData.reason,
        recovery_method: formData.recoveryMethod,
        usage_date: formData.usageDate,
        stock_taken_date: formData.stockTakenDate,
        usage_category: formData.usageCategory,
        billing_status: "PENDING",
        total_bill_amount: totals.value,
        total_pv: totals.pv,
        notes: formData.notes || null,
        status: "pending",
        created_by: userId,
      }))

      console.log("Inserting data:", JSON.stringify(insertData, null, 2))

      const { data, error: insertError } = await supabase.from("staff_usage").insert(insertData)

      if (insertError) {
        console.error("Database error details:", JSON.stringify(insertError, null, 2))
        console.error("Error code:", insertError.code)
        console.error("Error message:", insertError.message)
        console.error("Error details:", insertError.details)
        console.error("Error hint:", insertError.hint)
        throw new Error(insertError.message || insertError.hint || "Database insert failed")
      }

      console.log("Insert successful:", data)
      toast.success("Entry created successfully")

      // Delay navigation to allow the user to see the success toast
      setTimeout(() => {
        router.push("/dashboard/manage-stock?tab=staff")
        router.refresh()
      }, 1500)
    } catch (err: any) {
      console.error("Submit error full:", JSON.stringify(err, null, 2))
      console.error("Submit error message:", err.message)
      console.error("Submit error stack:", err.stack)
      toast.error(err.message || "Failed to create entry")
      setIsLoading(false)
    }
  }

  return (
    <div className="bg-slate-50">
      {/* Header */}
      <div className="bg-white border-b shadow-sm sticky top-0 z-40">
        <div className="max-w-[1600px] mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-xl font-bold text-slate-900">Employee / Owner / Store Usage Details</h1>
              <p className="text-sm text-slate-600">POS-style product usage entry</p>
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
          {/* LEFT SIDE - Staff & Product Search */}
          <div className="col-span-8 space-y-4">
            {/* Staff Section */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <User className="h-5 w-5 text-blue-600" />
                  Staff / Employee Details
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-sm">Usage Category <span className="text-red-600">*</span></Label>
                    <select
                      value={formData.usageCategory}
                      onChange={(e) => setFormData({ ...formData, usageCategory: e.target.value as any })}
                      className="w-full mt-1 h-10 px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white"
                      required
                    >
                      <option value="">-- Select Category --</option>
                      <option value="employee">Employee Usage</option>
                      <option value="owner">Owner Usage</option>
                      <option value="store">Store Usage</option>
                    </select>
                  </div>

                  <div>
                    <Label className="text-sm">Select Staff / Employee <span className="text-red-600">*</span></Label>
                    {!selectedStaff ? (
                      <select
                        value=""
                        onChange={(e) => handleSelectStaff(e.target.value)}
                        className="w-full mt-1 h-10 px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white"
                        required
                      >
                        <option value="">-- Select Staff --</option>
                        {staffMembers.map((staff) => (
                          <option key={staff.id} value={staff.id}>
                            {staff.name}
                            {staff.employee_code ? ` (${staff.employee_code})` : ''}
                            {staff.phone_number ? ` - ${staff.phone_number}` : ''}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <div className="mt-1 p-3 rounded-lg border bg-green-50 border-green-200">
                        <div className="flex items-start justify-between">
                          <div>
                            <p className="font-medium text-slate-900">{selectedStaff.name}</p>
                            {selectedStaff.employee_code && (
                              <p className="text-sm text-slate-600">ID: {selectedStaff.employee_code}</p>
                            )}
                            {selectedStaff.phone_number && (
                              <p className="text-xs text-slate-500">{selectedStaff.phone_number}</p>
                            )}
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setSelectedStaff(null)}
                            className="h-8 w-8 p-0"
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <Label className="text-sm">Usage Date <span className="text-red-600">*</span></Label>
                    <Input
                      type="date"
                      value={formData.usageDate}
                      onChange={(e) => setFormData({ ...formData, usageDate: e.target.value })}
                      className="mt-1"
                      required
                    />
                  </div>

                  <div>
                    <Label className="text-sm">Stock Taken Date <span className="text-red-600">*</span></Label>
                    <Input
                      type="date"
                      value={formData.stockTakenDate}
                      onChange={(e) => setFormData({ ...formData, stockTakenDate: e.target.value })}
                      className="mt-1"
                      required
                    />
                  </div>

                  <div>
                    <Label className="text-sm">Recovery Method <span className="text-red-600">*</span></Label>
                    <select
                      value={formData.recoveryMethod}
                      onChange={(e) => setFormData({ ...formData, recoveryMethod: e.target.value as any })}
                      className="w-full mt-1 h-10 px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                      required
                    >
                      <option value="salary_deduction">Salary Deduction</option>
                      <option value="billed">Billed</option>
                      <option value="approved_consumption">Approved Consumption</option>
                    </select>
                  </div>
                </div>

                <div>
                  <Label className="text-sm">Reason <span className="text-red-600">*</span></Label>
                  <select
                    value={formData.reason}
                    onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
                    className="w-full mt-1 h-10 px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                    required
                  >
                    <option value="">-- Select Reason --</option>
                    <option value="personal_use">Personal Use</option>
                    <option value="family_consumption">Family Consumption</option>
                    <option value="testing">Testing</option>
                    <option value="demonstration">Demonstration</option>
                    <option value="gift">Gift</option>
                    <option value="damaged_handling">Damaged Handling</option>
                    <option value="other">Other</option>
                  </select>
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

          {/* RIGHT SIDE - Summary */}
          <div className="col-span-4 lg:col-span-4">
            <div className="sticky top-24 space-y-4">
              <Card>
                <CardHeader className="bg-gradient-to-r from-purple-50 to-blue-50 pb-3">
                  <CardTitle className="text-base">Usage Summary</CardTitle>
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

                  <Button
                    type="submit"
                    disabled={isLoading || lineItems.length === 0 || !selectedStaff || !formData.usageCategory || !formData.reason}
                    className="w-full h-12 text-base font-semibold bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700"
                  >
                    {isLoading ? "Creating Entry..." : "Create Usage Entry"}
                  </Button>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </form>
    </div>
  )
}
