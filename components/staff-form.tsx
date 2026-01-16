"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { supabase } from "@/lib/supabase/client"
import type { Staff } from "@/lib/types"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { User, Phone, Mail, MapPin, Building2, CreditCard, Save, X } from "lucide-react"
import { formatINR } from "@/lib/currency"
import { toast } from "sonner"

interface StaffFormProps {
  staff?: Staff
  userId: string
}

export function StaffForm({ staff, userId }: StaffFormProps) {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)
  
  const [formData, setFormData] = useState({
    name: staff?.name || "",
    employee_code: staff?.employee_code || "",
    designation: staff?.designation || "",
    department: staff?.department || "",
    joining_date: staff?.joining_date || new Date().toISOString().split("T")[0],
    basic_salary: staff?.basic_salary?.toString() || "",
    incentive: staff?.incentive?.toString() || "0",
    monthly_salary: staff?.monthly_salary?.toString() || "",
    phone_number: staff?.phone_number || "",
    email: staff?.email || "",
    address: staff?.address || "",
    bank_account_number: staff?.bank_account_number || "",
    bank_name: staff?.bank_name || "",
    bank_ifsc: staff?.bank_ifsc || "",
    aadhar_number: staff?.aadhar_number || "",
    pan_number: staff?.pan_number || "",
    is_active: staff?.is_active ?? true,
  })

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)

    try {
      // Validation
      if (!formData.name.trim()) {
        toast.error("Name is required")
        setIsLoading(false)
        return
      }

      if (!formData.designation.trim()) {
        toast.error("Designation is required")
        setIsLoading(false)
        return
      }

      const basicSalary = parseFloat(formData.basic_salary)
      const monthlySalary = parseFloat(formData.monthly_salary)

      if (isNaN(basicSalary) || basicSalary <= 0) {
        toast.error("Valid basic salary is required")
        setIsLoading(false)
        return
      }

      if (isNaN(monthlySalary) || monthlySalary <= 0) {
        toast.error("Valid monthly salary is required")
        setIsLoading(false)
        return
      }

      const staffData = {
        name: formData.name.trim(),
        employee_code: formData.employee_code.trim() || null,
        designation: formData.designation.trim(),
        department: formData.department.trim() || null,
        joining_date: formData.joining_date,
        basic_salary: basicSalary,
        incentive: parseInt(formData.incentive) || 0,
        monthly_salary: monthlySalary,
        phone_number: formData.phone_number.trim() || null,
        email: formData.email.trim() || null,
        address: formData.address.trim() || null,
        bank_account_number: formData.bank_account_number.trim() || null,
        bank_name: formData.bank_name.trim() || null,
        bank_ifsc: formData.bank_ifsc.trim() || null,
        aadhar_number: formData.aadhar_number.trim() || null,
        pan_number: formData.pan_number.trim() || null,
        is_active: formData.is_active,
        created_by: staff ? undefined : userId,
      }

      if (staff) {
        // Update existing staff
        const { error } = await supabase
          .from("staff")
          .update(staffData)
          .eq("id", staff.id)

        if (error) throw error
        toast.success("Staff updated successfully")
      } else {
        // Create new staff
        const { error } = await supabase
          .from("staff")
          .insert(staffData)

        if (error) throw error
        toast.success("Staff created successfully")
      }

      router.push("/dashboard/salary/staff")
      router.refresh()
    } catch (err: any) {
      toast.error(err.message || "Failed to save staff")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <User className="h-5 w-5" />
            {staff ? "Edit Staff Member" : "Add New Staff Member"}
          </CardTitle>
          <CardDescription>
            {staff ? "Update staff member details" : "Fill in the staff member information"}
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-6">
          {/* Basic Information */}
          <Card className="border-l-4 border-l-blue-500">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Basic Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <Label htmlFor="name">
                    Name <span className="text-red-600">*</span>
                  </Label>
                  <Input
                    id="name"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    required
                    className="mt-1.5"
                  />
                </div>

                <div>
                  <Label htmlFor="employee_code">Employee Code</Label>
                  <Input
                    id="employee_code"
                    value={formData.employee_code}
                    onChange={(e) => setFormData({ ...formData, employee_code: e.target.value })}
                    placeholder="Optional unique code"
                    className="mt-1.5"
                  />
                </div>

                <div>
                  <Label htmlFor="designation">
                    Designation <span className="text-red-600">*</span>
                  </Label>
                  <Input
                    id="designation"
                    value={formData.designation}
                    onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
                    required
                    placeholder="e.g., Sales Manager, Accountant"
                    className="mt-1.5"
                  />
                </div>

                <div>
                  <Label htmlFor="department">Department</Label>
                  <Input
                    id="department"
                    value={formData.department}
                    onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                    placeholder="e.g., Sales, Accounts"
                    className="mt-1.5"
                  />
                </div>

                <div>
                  <Label htmlFor="joining_date">
                    Joining Date <span className="text-red-600">*</span>
                  </Label>
                  <Input
                    id="joining_date"
                    type="date"
                    value={formData.joining_date}
                    onChange={(e) => setFormData({ ...formData, joining_date: e.target.value })}
                    required
                    max={new Date().toISOString().split("T")[0]}
                    className="mt-1.5"
                  />
                </div>

                <div className="flex items-center gap-2 mt-6">
                  <input
                    type="checkbox"
                    id="is_active"
                    checked={formData.is_active}
                    onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                    className="h-4 w-4"
                  />
                  <Label htmlFor="is_active" className="cursor-pointer">Active Employee</Label>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Salary Information */}
          <Card className="border-l-4 border-l-green-500">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Salary Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-3">
                <div>
                  <Label htmlFor="basic_salary">
                    Basic Salary (₹) <span className="text-red-600">*</span>
                  </Label>
                  <Input
                    id="basic_salary"
                    type="text"
                    inputMode="numeric"
                    value={formData.basic_salary}
                    onChange={(e) => {
                      const value = e.target.value.replace(/\D/g, '')
                      const incentive = parseInt(formData.incentive) || 0
                      const basicSal = parseInt(value) || 0
                      const monthlySal = basicSal + incentive
                      setFormData({ 
                        ...formData, 
                        basic_salary: value,
                        monthly_salary: monthlySal.toString()
                      })
                    }}
                    onWheel={(e) => e.currentTarget.blur()}
                    required
                    placeholder="0"
                    className="mt-1.5"
                  />
                  <p className="text-xs text-slate-500 mt-1">Integer values only</p>
                </div>

                <div>
                  <Label htmlFor="incentive">
                    Incentive (₹)
                  </Label>
                  <Input
                    id="incentive"
                    type="text"
                    inputMode="numeric"
                    value={formData.incentive}
                    onChange={(e) => {
                      const value = e.target.value.replace(/\D/g, '')
                      const basicSal = parseInt(formData.basic_salary) || 0
                      const inc = parseInt(value) || 0
                      const monthlySal = basicSal + inc
                      setFormData({ 
                        ...formData, 
                        incentive: value,
                        monthly_salary: monthlySal.toString()
                      })
                    }}
                    onWheel={(e) => e.currentTarget.blur()}
                    placeholder="0"
                    className="mt-1.5"
                  />
                  <p className="text-xs text-slate-500 mt-1">Integer values only</p>
                </div>

                <div>
                  <Label htmlFor="monthly_salary">
                    Monthly Salary (₹) <span className="text-red-600">*</span>
                  </Label>
                  <Input
                    id="monthly_salary"
                    type="text"
                    value={formData.monthly_salary}
                    readOnly
                    disabled
                    placeholder="Auto-calculated"
                    className="mt-1.5 bg-slate-100 font-semibold"
                  />
                  <p className="text-xs text-green-600 mt-1">Basic + Incentive</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Contact Information */}
          <Card className="border-l-4 border-l-amber-500">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Phone className="h-4 w-4" />
                Contact Information
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <Label htmlFor="phone_number">Phone Number</Label>
                  <Input
                    id="phone_number"
                    type="tel"
                    value={formData.phone_number}
                    onChange={(e) => setFormData({ ...formData, phone_number: e.target.value })}
                    placeholder="10-digit mobile number"
                    className="mt-1.5"
                  />
                </div>

                <div>
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="email@example.com"
                    className="mt-1.5"
                  />
                </div>

                <div className="md:col-span-2">
                  <Label htmlFor="address">Address</Label>
                  <Textarea
                    id="address"
                    value={formData.address}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                    placeholder="Full address"
                    rows={2}
                    className="mt-1.5"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Bank & Document Details */}
          <Card className="border-l-4 border-l-purple-500">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <CreditCard className="h-4 w-4" />
                Bank & Document Details
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <Label htmlFor="bank_account_number">Bank Account Number</Label>
                  <Input
                    id="bank_account_number"
                    value={formData.bank_account_number}
                    onChange={(e) => setFormData({ ...formData, bank_account_number: e.target.value })}
                    placeholder="Account number"
                    className="mt-1.5"
                  />
                </div>

                <div>
                  <Label htmlFor="bank_name">Bank Name</Label>
                  <Input
                    id="bank_name"
                    value={formData.bank_name}
                    onChange={(e) => setFormData({ ...formData, bank_name: e.target.value })}
                    placeholder="e.g., SBI, HDFC"
                    className="mt-1.5"
                  />
                </div>

                <div>
                  <Label htmlFor="bank_ifsc">IFSC Code</Label>
                  <Input
                    id="bank_ifsc"
                    value={formData.bank_ifsc}
                    onChange={(e) => setFormData({ ...formData, bank_ifsc: e.target.value.toUpperCase() })}
                    placeholder="e.g., SBIN0001234"
                    className="mt-1.5"
                  />
                </div>

                <div>
                  <Label htmlFor="aadhar_number">Aadhar Number</Label>
                  <Input
                    id="aadhar_number"
                    value={formData.aadhar_number}
                    onChange={(e) => setFormData({ ...formData, aadhar_number: e.target.value })}
                    placeholder="12-digit Aadhar"
                    className="mt-1.5"
                  />
                </div>

                <div>
                  <Label htmlFor="pan_number">PAN Number</Label>
                  <Input
                    id="pan_number"
                    value={formData.pan_number}
                    onChange={(e) => setFormData({ ...formData, pan_number: e.target.value.toUpperCase() })}
                    placeholder="e.g., ABCDE1234F"
                    className="mt-1.5"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Action Buttons */}
          <div className="flex gap-3 pt-4 border-t">
            <Button
              type="button"
              variant="outline"
              onClick={() => router.back()}
              disabled={isLoading}
              className="h-11"
            >
              <X className="h-4 w-4 mr-2" />
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isLoading}
              className="flex-1 h-11 bg-green-600 hover:bg-green-700"
            >
              <Save className="h-4 w-4 mr-2" />
              {isLoading ? "Saving..." : staff ? "Update Staff" : "Add Staff"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </form>
  )
}
