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
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { AlertTriangle, Search, User, Phone, Package, Calendar, AlertCircle, CheckCircle2, Users } from "lucide-react"
import { IndianRupee } from "@/components/ui/rupee-icon"
import { formatINR } from "@/lib/currency"
import { toast } from "sonner"

interface StaffMember {
  id: string
  name: string
  employee_code: string
  phone_number: string
  designation: string
  total_usage_value: number
  monthly_usage_value: number
}
interface LineItem {
  id: string
  product: Product
  quantity: string
}

interface StaffUsageEnhancedFormProps {
  products: Product[]
  userId: string
}

export function StaffUsageEnhancedForm({ products, userId }: StaffUsageEnhancedFormProps) {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [staffMembers, setStaffMembers] = useState<StaffMember[]>([])
  const [selectedStaff, setSelectedStaff] = useState<StaffMember | null>(null)
  const [staffLoading, setStaffLoading] = useState(true)
  const [lineItems, setLineItems] = useState<LineItem[]>([])
  const [productSearchOpen, setProductSearchOpen] = useState(false)
  const [productSearchValue, setProductSearchValue] = useState("")
  const [productHighlightedIndex, setProductHighlightedIndex] = useState(0)
  const [formData, setFormData] = useState({
    staff_id: "",
    staff_name: "",
    employee_code: "",
    phone_number: "",
    designation: "",
    usage_date: new Date().toISOString().split("T")[0],
    stock_taken_date: new Date().toISOString().split("T")[0], // New field
    billing_status: "PENDING" as "BILLED" | "PENDING" | "PARTIAL_BILLED" | "RETURN", // New field
    recovery_method: "salary_deduction", // salary_deduction, billed, approved_consumption
    reason: "", // Single reason for all products
    advance_amount: "",
    notes: "",
  })

  // Load all active staff members on mount
  useEffect(() => {
    const loadStaff = async () => {
      try {
        setStaffLoading(true)
        // Fetch from staff table
        const { data, error } = await supabase
          .from("staff")
          .select("id, name, employee_code, phone_number, designation, is_active")
          .eq("is_active", true)
          .order("name")

        if (error) {
          console.error("Staff load error:", error)
          setStaffMembers([])
          return
        }

        // Get staff usage data separately
        const staffIds = data?.map((s: any) => s.id) || []
        const { data: usageData } = await supabase
          .from("staff_usage")
          .select("staff_id, quantity_used, unit_price, usage_date")
          .in("staff_id", staffIds)

        const currentMonth = new Date().getMonth()
        const currentYear = new Date().getFullYear()

        const staffWithTotals = data?.map((staff: any) => {
          const staffUsage = usageData?.filter((u: any) => u.staff_id === staff.id) || []

          const totalUsage = staffUsage.reduce(
            (sum: number, item: any) => sum + ((item.quantity_used || 0) * (item.unit_price || 0)),
            0
          )

          const monthlyUsage = staffUsage.filter((item: any) => {
            const itemDate = new Date(item.usage_date)
            return itemDate.getMonth() === currentMonth && itemDate.getFullYear() === currentYear
          }).reduce(
            (sum: number, item: any) => sum + ((item.quantity_used || 0) * (item.unit_price || 0)),
            0
          )

          return {
            id: staff.id,
            name: staff.name,
            employee_code: staff.employee_code || "",
            phone_number: staff.phone_number || "",
            designation: staff.designation || "Staff",
            total_usage_value: totalUsage,
            monthly_usage_value: monthlyUsage,
          }
        }) || []

        setStaffMembers(staffWithTotals)
      } catch (err) {
        console.error("Staff load error:", err)
      } finally {
        setStaffLoading(false)
      }
    }

    loadStaff()
  }, [])

  // Select staff member
  const handleSelectStaff = (staff: StaffMember) => {
    setSelectedStaff(staff)
    setFormData({
      ...formData,
      staff_id: staff.id,
      staff_name: staff.name,
      employee_code: staff.employee_code,
      phone_number: staff.phone_number,
      designation: staff.designation,
    })
  }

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

  const handleUpdateItem = (id: string, value: string) => {
    const parsed = value ? Math.max(1, Math.floor(parseFloat(value))).toString() : "1"
    setLineItems(lineItems.map(item =>
      item.id === id ? { ...item, quantity: parsed } : item
    ))
  }

  const handleIncrementQty = (id: string) => {
    setLineItems(lineItems.map(item =>
      item.id === id ? { ...item, quantity: (parseInt(item.quantity || "1") + 1).toString() } : item
    ))
  }

  const handleDecrementQty = (id: string) => {
    setLineItems(lineItems.map(item =>
      item.id === id ? { ...item, quantity: Math.max(1, parseInt(item.quantity || "1") - 1).toString() } : item
    ))
  }

  const calculateGrandTotal = () => {
    return lineItems.reduce((sum, item) => {
      const qty = parseFloat(item.quantity) || 0
      const dp = item.product.distributor_price || 0
      return sum + (qty * dp)
    }, 0)
  }

  const calculateTotalPV = () => {
    return lineItems.reduce((sum, item) => {
      const qty = parseFloat(item.quantity) || 0
      const pv = item.product.pv || 0
      return sum + (qty * pv)
    }, 0)
  }

  const generateReferenceCode = () => {
    const date = new Date().toISOString().split('T')[0].replace(/-/g, '')
    const random = Math.random().toString(36).substring(2, 8).toUpperCase()
    return `SU-${date}-${random}`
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
    if (!formData.staff_name) {
      setError("Please enter or select staff details (scroll up to Staff/Employee Details section)")
      setIsLoading(false)
      return
    }

    if (lineItems.length === 0) {
      setError("Please add at least one product")
      setIsLoading(false)
      return
    }

    // Validate all line items have quantity
    const invalidItems = lineItems.filter(item => !item.quantity || parseInt(item.quantity) <= 0)
    if (invalidItems.length > 0) {
      setError("Please ensure all products have valid quantities")
      setIsLoading(false)
      return
    }

    // Validate reason is provided
    if (!formData.reason) {
      setError("Please select a reason for staff usage")
      setIsLoading(false)
      return
    }

    try {
      const referenceCode = generateReferenceCode()
      const advAmount = parseFloat(formData.advance_amount) || 0
      const totalAmount = calculateGrandTotal()
      const totalPV = calculateTotalPV()

      // Insert multiple staff usage entries with same reference code
      const insertData = lineItems.map((item, idx) => ({
        reference_code: referenceCode,
        staff_id: formData.staff_id || null,
        staff_name: formData.staff_name,
        employee_code: formData.employee_code || null,
        phone_number: formData.phone_number || null,
        designation: formData.designation || null,
        product_id: item.product.id,
        quantity_used: parseInt(item.quantity),
        unit_price: item.product.distributor_price || 0,
        total_value: parseInt(item.quantity) * (item.product.distributor_price || 0),
        pv_value: parseInt(item.quantity) * (item.product.pv || 0),
        reason: formData.reason,
        recovery_method: formData.recovery_method,
        usage_date: formData.usage_date,
        stock_taken_date: formData.stock_taken_date,
        billing_status: formData.billing_status,
        advance_amount: idx === 0 ? advAmount : 0,
        total_bill_amount: totalAmount,
        total_pv: totalPV,
        notes: formData.notes || null,
        status: "pending"
      }))

      const { error: insertError } = await supabase.from("staff_usage").insert(insertData)

      if (insertError) throw insertError

      setSuccess(true)
      toast.success("Staff usage recorded successfully")

      // Reset form
      setFormData({
        staff_id: "",
        staff_name: "",
        employee_code: "",
        phone_number: "",
        designation: "",
        reason: "",
        recovery_method: "salary_deduction",
        usage_date: new Date().toISOString().split("T")[0],
        stock_taken_date: new Date().toISOString().split("T")[0],
        billing_status: "PENDING",
        advance_amount: "",
        notes: "",
      })
      setLineItems([])

      // Navigate back to table page and refresh
      router.push("/dashboard/manage-stock")
      router.refresh()
    } catch (err: any) {
      setError(err.message || "Failed to add staff usage entries")
      toast.error(err.message || "Failed to add staff usage entries")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <Card className="border-l-4 border-l-purple-400">
        <CardHeader className="bg-linear-to-r from-slate-50 to-slate-100 pb-4">
          <div className="flex items-start justify-between">
            <div>
              <CardTitle className="text-base font-medium text-slate-800 flex items-center gap-2">
                <Users className="h-5 w-5 text-slate-600" />
                Staff Usage / Internal Consumption
              </CardTitle>
              <CardDescription className="mt-2 text-sm">
                <strong className="text-amber-700">CRITICAL:</strong> Enter at EVENT TIME
                (immediately or at daily closing). NOT during audit.
              </CardDescription>
            </div>
            <Badge variant="outline" className="bg-amber-50 text-amber-800 border-amber-300">
              Event Time Entry
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="space-y-6 pt-6">
          {/* Staff Selection Section */}
          <div className="space-y-4 p-4 bg-slate-50 rounded-lg border border-slate-200">
            <Label className="text-base font-semibold flex items-center gap-2">
              <Users className="h-4 w-4" />
              Staff / Employee Details
            </Label>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="space-y-2">
                <Label htmlFor="staff_select">
                  Select Staff <span className="text-red-600">*</span>
                </Label>
                <Select
                  value={selectedStaff?.id || ""}
                  onValueChange={(staffId) => {
                    const staff = staffMembers.find(s => s.id === staffId)
                    if (staff) handleSelectStaff(staff)
                  }}
                  disabled={staffLoading}
                >
                  <SelectTrigger id="staff_select">
                    <SelectValue placeholder={staffLoading ? "Loading staff..." : "Select staff member"} />
                  </SelectTrigger>
                  <SelectContent>
                    {staffMembers.map((staff) => (
                      <SelectItem key={staff.id} value={staff.id}>
                        {staff.name} ({staff.employee_code || 'N/A'})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="staff_name">Staff Name</Label>
                <Input
                  id="staff_name"
                  value={formData.staff_name}
                  disabled
                  placeholder="Auto-filled"
                  className="bg-slate-100"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="employee_code">Employee Code</Label>
                <Input
                  id="employee_code"
                  value={formData.employee_code}
                  disabled
                  placeholder="Auto-filled"
                  className="bg-slate-100"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="phone_number">Phone Number</Label>
                <Input
                  id="phone_number"
                  type="tel"
                  value={formData.phone_number}
                  disabled
                  placeholder="Auto-filled"
                  className="bg-slate-100"
                />
              </div>
            </div>

            {/* Selected Staff Info */}
            {selectedStaff && (
              <div className="p-4 bg-purple-50 border border-purple-200 rounded-lg">
                <div className="grid grid-cols-3 gap-4 text-sm">
                  <div>
                    <p className="text-slate-600">This Month Usage:</p>
                    <p className="font-bold text-purple-900">
                      {formatINR(selectedStaff.monthly_usage_value)}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-600">Total Usage:</p>
                    <p className="font-bold text-purple-900">
                      {formatINR(selectedStaff.total_usage_value)}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-600">New Entry Value:</p>
                    <p className="font-bold text-lg text-purple-900">{formatINR(calculateGrandTotal())}</p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Product & Quantity Section */}
          <div className="space-y-4 p-4 bg-slate-50 rounded-lg border border-slate-200">
            <Label className="text-base font-semibold flex items-center gap-2">
              <Package className="h-4 w-4" />
              Product Details
            </Label>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="product">
                  Product <span className="text-red-600">*</span>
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
                        setProductHighlightedIndex(0)
                      }}
                      onFocus={() => setProductSearchOpen(true)}
                      onKeyDown={(e) => {
                        if (!filteredProducts.length) return
                        switch (e.key) {
                          case "ArrowDown":
                            e.preventDefault()
                            setProductHighlightedIndex(prev => prev < filteredProducts.length - 1 ? prev + 1 : prev)
                            break
                          case "ArrowUp":
                            e.preventDefault()
                            setProductHighlightedIndex(prev => prev > 0 ? prev - 1 : 0)
                            break
                          case "Enter":
                            e.preventDefault()
                            const chosen = filteredProducts[productHighlightedIndex]
                            if (chosen) handleProductSelect(chosen)
                            break
                          case "Escape":
                            setProductSearchOpen(false)
                            setProductSearchValue("")
                            setProductHighlightedIndex(0)
                            break
                        }
                      }}
                      className="pl-10"
                    />
                  </div>

                  {productSearchOpen && productSearchValue && (
                    <div className="absolute z-50 w-full mt-2 bg-white border border-slate-200 rounded-lg shadow-lg max-h-75 overflow-y-auto">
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
                              className={`w-full text-left p-3 rounded-lg transition-colors cursor-pointer border-b border-slate-100 last:border-0 ${index === productHighlightedIndex ? "bg-blue-100 hover:bg-blue-100" : "hover:bg-blue-50"}`}
                            >
                              <div className="font-medium text-slate-900">{product.name}</div>
                              <div className="text-xs text-slate-500 flex gap-3 mt-1">
                                <span>Code: {product.product_code || "N/A"}</span>
                                <span>Category: {product.category || "N/A"}</span>
                                <span>PV: ₹{product.pv || 0}</span>
                                <span>DP: ₹{product.distributor_price || 0}</span>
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

              {/* No quantity or reason fields here - they're in the table below */}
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
                        <th className="text-left p-3 text-sm font-semibold">P.Code</th>
                        <th className="text-left p-3 text-sm font-semibold">PV</th>
                        <th className="text-left p-3 text-sm font-semibold">DP</th>
                        <th className="text-left p-3 text-sm font-semibold">Quantity</th>
                        <th className="text-left p-3 text-sm font-semibold">Total</th>
                        <th className="text-left p-3 text-sm font-semibold">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {lineItems.map((item) => {
                        const qty = parseFloat(item.quantity) || 0
                        const dp = item.product.distributor_price || 0
                        const total = qty * dp

                        return (
                          <tr key={item.id} className="border-b">
                            <td className="p-3 text-sm">{item.product.name}</td>
                            <td className="p-3 text-sm">{item.product.product_code || "N/A"}</td>
                            <td className="p-3 text-sm">₹{item.product.pv || 0}</td>
                            <td className="p-3 text-sm">₹{dp}</td>
                            <td className="p-3">
                              <div className="flex items-center gap-2">
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  onClick={() => handleDecrementQty(item.id)}
                                  className="h-8 w-8 p-0"
                                >
                                  −
                                </Button>
                                <Input
                                  type="number"
                                  step="1"
                                  min="1"
                                  value={item.quantity}
                                  onChange={(e) => handleUpdateItem(item.id, e.target.value)}
                                  onWheel={(e) => e.currentTarget.blur()}
                                  placeholder="1"
                                  className="w-16 text-center"
                                />
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  onClick={() => handleIncrementQty(item.id)}
                                  className="h-8 w-8 p-0"
                                >
                                  +
                                </Button>
                              </div>
                            </td>
                            <td className="p-3 text-sm font-semibold">₹{total.toFixed(2)}</td>
                            <td className="p-3">
                              <Button
                                type="button"
                                variant="destructive"
                                size="sm"
                                onClick={() => handleRemoveItem(item.id)}
                              >
                                Delete
                              </Button>
                            </td>
                          </tr>
                        )
                      })}
                      <tr className="bg-slate-50 font-bold">
                        <td colSpan={5} className="p-3 text-right">Grand Total:</td>
                        <td className="p-3">₹{calculateGrandTotal().toFixed(2)}</td>
                        <td></td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>

          {/* Reason, Recovery Method & Financial Details */}
          <div className="space-y-4 p-4 bg-slate-50 rounded-lg border border-slate-200">
            <Label className="text-base font-semibold">Usage Details & Financial Information</Label>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="reason">
                  Reason for Usage <span className="text-red-600">*</span>
                </Label>
                <Select
                  value={formData.reason}
                  onValueChange={(value) => setFormData({ ...formData, reason: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select reason" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="personal_use">Personal use</SelectItem>
                    <SelectItem value="damaged">Damaged</SelectItem>
                    <SelectItem value="expired">Expired</SelectItem>
                    <SelectItem value="store_used">FOR STORE USED</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="recovery_method">Recovery Method</Label>
                <Select
                  value={formData.recovery_method}
                  onValueChange={(value) => setFormData({ ...formData, recovery_method: value })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="salary_deduction">Salary Deduction</SelectItem>
                    <SelectItem value="billed">Will Be Billed</SelectItem>
                    <SelectItem value="approved_consumption">Approved Consumption (Free)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="usage_date" className="flex items-center gap-2">
                  <Calendar className="h-4 w-4" />
                  Usage Date <span className="text-red-600">*</span>
                </Label>
                <Input
                  id="usage_date"
                  type="date"
                  value={formData.usage_date}
                  onChange={(e) => setFormData({ ...formData, usage_date: e.target.value })}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="advance_amount">Advance Amount Paid</Label>
                <Input
                  id="advance_amount"
                  type="number"
                  step="1"
                  min="0"
                  value={formData.advance_amount}
                  onChange={(e) => {
                    const val = e.target.value
                    const parsed = val ? Math.max(0, Math.floor(parseFloat(val))).toString() : ""
                    setFormData({ ...formData, advance_amount: parsed })
                  }}
                  onWheel={(e) => e.currentTarget.blur()}
                  placeholder="0"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4 p-4 bg-white rounded-lg border">
              <div>
                <p className="text-sm text-slate-600">Total Bill Amount</p>
                <p className="text-xl font-bold text-blue-600">{formatINR(calculateGrandTotal())}</p>
              </div>
              <div>
                <p className="text-sm text-slate-600">Total PV</p>
                <p className="text-xl font-bold text-green-600">{calculateTotalPV().toFixed(2)}</p>
              </div>
              <div>
                <p className="text-sm text-slate-600">Due Amount</p>
                <p className="text-xl font-bold text-orange-600">
                  {formatINR(Math.max(0, calculateGrandTotal() - (parseFloat(formData.advance_amount) || 0)))}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="notes">Notes (Optional)</Label>
              <Textarea
                id="notes"
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                placeholder="Additional notes..."
                rows={2}
              />
            </div>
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
              <p className="text-sm text-green-900">Staff usage entries added successfully! Redirecting...</p>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex gap-3 pt-4 border-t">
            <Button type="button" variant="outline" onClick={() => router.back()} disabled={isLoading || success}>
              Cancel
            </Button>
            <Button type="submit" disabled={isLoading || lineItems.length === 0 || success} className="flex-1 bg-slate-900 hover:bg-slate-800">
              {isLoading ? "Saving..." : `Save ${lineItems.length} Product${lineItems.length !== 1 ? 's' : ''}`}
            </Button>
          </div>

          {/* Info Box */}
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
            <p className="text-sm text-slate-700">
              <strong>Auto-Adjusted in Audit:</strong> This entry will be automatically shown as "Staff
              Used" during audit calculations.
            </p>
            <p className="text-sm text-slate-700">
              <strong>Recovery:</strong> Products will be removed after billing or deducted from salary
              based on selected recovery method.
            </p>
            <p className="text-sm text-slate-700">
              <strong>SMS:</strong> Automated SMS will be sent to staff member's mobile number as
              confirmation.
            </p>
          </div>
        </CardContent>
      </Card>
    </form>
  )
}
