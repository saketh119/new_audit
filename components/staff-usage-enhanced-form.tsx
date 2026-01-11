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
import { AlertTriangle, Search, User, Phone, Package, Calendar, DollarSign, AlertCircle, CheckCircle2, Users } from "lucide-react"
import { formatINR } from "@/lib/currency"

interface StaffMember {
  id: string
  name: string
  employee_id: string
  mobile: string
  designation: string
  total_usage_value: number
  monthly_usage_value: number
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
  const [searchStaff, setSearchStaff] = useState("")
  const [staffMembers, setStaffMembers] = useState<StaffMember[]>([])
  const [selectedStaff, setSelectedStaff] = useState<StaffMember | null>(null)
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null)
  const [formData, setFormData] = useState({
    staff_id: "",
    staff_name: "",
    employee_id: "",
    mobile: "",
    designation: "",
    product_id: "",
    quantity: "",
    reason: "",
    usage_date: new Date().toISOString().split("T")[0],
    recovery_method: "salary_deduction", // salary_deduction, billed, approved_consumption
    notes: "",
  })

  // Search staff members
  const handleStaffSearch = async () => {
    if (!searchStaff.trim()) return

    try {
      // First, try to get from staff/employees table
      const { data, error } = await supabase
        .from("staff_members")
        .select("*, staff_usage(quantity_used, unit_price)")
        .ilike("name", `%${searchStaff}%`)
        .limit(10)

      if (error) {
        console.error("Staff search error:", error)
        return
      }

      // Calculate total usage for each staff member
      const currentMonth = new Date().getMonth()
      const currentYear = new Date().getFullYear()

      const staffWithTotals = data?.map((staff: any) => {
        const totalUsage = staff.staff_usage?.reduce(
          (sum: number, item: any) => sum + ((item.quantity_used || 0) * (item.unit_price || 0)),
          0
        ) || 0

        const monthlyUsage = staff.staff_usage?.filter((item: any) => {
          const itemDate = new Date(item.usage_date)
          return itemDate.getMonth() === currentMonth && itemDate.getFullYear() === currentYear
        }).reduce(
          (sum: number, item: any) => sum + ((item.quantity_used || 0) * (item.unit_price || 0)),
          0
        ) || 0

        return {
          id: staff.id,
          name: staff.name,
          employee_id: staff.employee_id || "",
          mobile: staff.mobile || "",
          designation: staff.designation || "Staff",
          total_usage_value: totalUsage,
          monthly_usage_value: monthlyUsage,
        }
      }) || []

      setStaffMembers(staffWithTotals)
    } catch (err) {
      console.error("Staff search error:", err)
    }
  }

  // Select staff member
  const handleSelectStaff = (staff: StaffMember) => {
    setSelectedStaff(staff)
    setFormData({
      ...formData,
      staff_id: staff.id,
      staff_name: staff.name,
      employee_id: staff.employee_id,
      mobile: staff.mobile,
      designation: staff.designation,
    })
  }

  // Handle product selection
  const handleProductChange = (productId: string) => {
    const product = products.find((p) => p.id === productId)
    setSelectedProduct(product || null)
    setFormData({ ...formData, product_id: productId })
  }

  // Calculate values
  const quantity = parseFloat(formData.quantity) || 0
  const dp = selectedProduct?.distributor_price || 0
  const mrp = selectedProduct?.selling_price || 0
  const totalValue = quantity * dp
  const totalMRP = quantity * mrp

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError(null)
    setSuccess(false)

    // Validation
    if (!formData.staff_name || !formData.product_id || !formData.quantity || !formData.reason) {
      setError("Please fill in all required fields")
      setIsLoading(false)
      return
    }

    try {
      // Insert staff usage
      const { error: insertError } = await supabase.from("staff_usage").insert({
        staff_id: formData.staff_id || null,
        staff_name: formData.staff_name,
        employee_id: formData.employee_id || null,
        mobile: formData.mobile || null,
        designation: formData.designation || "Staff",
        product_id: formData.product_id,
        quantity_used: parseFloat(formData.quantity),
        unit_price: dp,
        total_value: totalValue,
        reason: formData.reason,
        recovery_method: formData.recovery_method,
        usage_date: formData.usage_date,
        notes: formData.notes || null,
        created_by: userId,
        status: "pending", // pending, recovered, approved
      })

      if (insertError) throw insertError

      setSuccess(true)
      // Reset form
      setFormData({
        staff_id: "",
        staff_name: "",
        employee_id: "",
        mobile: "",
        designation: "",
        product_id: "",
        quantity: "",
        reason: "",
        usage_date: new Date().toISOString().split("T")[0],
        recovery_method: "salary_deduction",
        notes: "",
      })
      setSelectedStaff(null)
      setSelectedProduct(null)

      // Refresh page after 1.5 seconds
      setTimeout(() => {
        router.refresh()
      }, 1500)
    } catch (err: any) {
      setError(err.message || "Failed to add staff usage entry")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Card className="border-l-4 border-l-purple-400">
      <CardHeader className="bg-gradient-to-r from-slate-50 to-slate-100 pb-4">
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
        {/* Staff Search Section */}
        <div className="space-y-4 p-4 bg-slate-50 rounded-lg border border-slate-200">
          <Label className="text-base font-semibold flex items-center gap-2">
            <Users className="h-4 w-4" />
            Staff / Employee Details
          </Label>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="space-y-2">
              <Label htmlFor="search_staff">Search Staff</Label>
              <div className="flex gap-2">
                <Input
                  id="search_staff"
                  placeholder="Enter staff name..."
                  value={searchStaff}
                  onChange={(e) => setSearchStaff(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleStaffSearch()}
                />
                <Button type="button" onClick={handleStaffSearch} size="icon">
                  <Search className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="staff_name">
                Staff Name <span className="text-red-600">*</span>
              </Label>
              <Input
                id="staff_name"
                value={formData.staff_name}
                onChange={(e) => setFormData({ ...formData, staff_name: e.target.value })}
                placeholder="Staff name"
                disabled={!!selectedStaff}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="employee_id">Employee ID</Label>
              <Input
                id="employee_id"
                value={formData.employee_id}
                onChange={(e) => setFormData({ ...formData, employee_id: e.target.value })}
                placeholder="Employee ID"
                disabled={!!selectedStaff}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="mobile">
                Mobile Number <span className="text-red-600">*</span>
              </Label>
              <Input
                id="mobile"
                type="tel"
                value={formData.mobile}
                onChange={(e) => setFormData({ ...formData, mobile: e.target.value })}
                placeholder="Mobile number"
                disabled={!!selectedStaff}
              />
            </div>
          </div>

          {/* Staff Search Results */}
          {staffMembers.length > 0 && (
            <div className="space-y-2">
              <Label className="text-sm text-slate-600">Select from existing staff:</Label>
              <div className="grid gap-2 max-h-40 overflow-y-auto">
                {staffMembers.map((staff) => (
                  <div
                    key={staff.id}
                    onClick={() => handleSelectStaff(staff)}
                    className={`p-3 border rounded-lg cursor-pointer transition-colors ${
                      selectedStaff?.id === staff.id
                        ? "bg-purple-100 border-purple-500"
                        : "bg-white hover:bg-slate-50 border-slate-200"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium">{staff.name}</p>
                        <p className="text-sm text-slate-600">
                          {staff.employee_id} • {staff.designation}
                        </p>
                        <p className="text-xs text-slate-500">{staff.mobile}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-medium">
                          This Month: {formatINR(staff.monthly_usage_value)}
                        </p>
                        <p className="text-xs text-slate-500">
                          Total: {formatINR(staff.total_usage_value)}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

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
                  <p className="font-bold text-lg text-purple-900">{formatINR(totalValue)}</p>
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
              <Select value={formData.product_id} onValueChange={handleProductChange}>
                <SelectTrigger>
                  <SelectValue placeholder="Select product" />
                </SelectTrigger>
                <SelectContent>
                  {products.map((product) => (
                    <SelectItem key={product.id} value={product.id}>
                      {product.name} - {product.product_code || "N/A"}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="quantity">
                Quantity Used <span className="text-red-600">*</span>
              </Label>
              <Input
                id="quantity"
                type="number"
                step="0.01"
                value={formData.quantity}
                onChange={(e) => setFormData({ ...formData, quantity: e.target.value })}
                placeholder="0.00"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="reason">
                Reason <span className="text-red-600">*</span>
              </Label>
              <Select value={formData.reason} onValueChange={(value) => setFormData({ ...formData, reason: value })}>
                <SelectTrigger>
                  <SelectValue placeholder="Select reason" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="personal_use">Personal Use</SelectItem>
                  <SelectItem value="family_consumption">Family Consumption</SelectItem>
                  <SelectItem value="testing">Product Testing</SelectItem>
                  <SelectItem value="demonstration">Customer Demonstration</SelectItem>
                  <SelectItem value="gift">Gift/Complimentary</SelectItem>
                  <SelectItem value="damaged_handling">Damaged During Handling</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Auto-calculated Values */}
          {selectedProduct && quantity > 0 && (
            <div className="grid grid-cols-3 gap-4 p-4 bg-white rounded-lg border border-slate-200">
              <div>
                <p className="text-xs text-slate-600">DP Per Unit (Auto)</p>
                <p className="font-bold text-slate-900">{formatINR(dp)}</p>
              </div>
              <div>
                <p className="text-xs text-slate-600">Total Value (Auto)</p>
                <p className="font-bold text-purple-900">{formatINR(totalValue)}</p>
              </div>
              <div>
                <p className="text-xs text-slate-600">MRP Value</p>
                <p className="font-bold text-green-900">{formatINR(totalMRP)}</p>
              </div>
            </div>
          )}
        </div>

        {/* Recovery Method & Date */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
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
            <p className="text-sm text-green-900">Staff usage entry added successfully!</p>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex gap-3 pt-4 border-t">
          <Button type="button" variant="outline" onClick={() => router.back()} disabled={isLoading}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={isLoading} className="flex-1 bg-slate-900 hover:bg-slate-800">
            {isLoading ? "Adding..." : "Add Staff Usage"}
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
  )
}
