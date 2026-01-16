"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { supabase } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { toast } from "sonner"

interface CustomerFormProps {
  userId: string
  existingCustomer?: any
}

export function CustomerForm({ userId, existingCustomer }: CustomerFormProps) {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)
  const [formData, setFormData] = useState({
    name: existingCustomer?.name || "",
    mobile_number: existingCustomer?.mobile_number || "",
    credit_limit: existingCustomer?.credit_limit || "0",
    status: existingCustomer?.status || "active",
    pv_type: existingCustomer?.pv_type || "",
    notes: existingCustomer?.notes || "",
  })

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)

    try {
      // Validate required fields
      if (!formData.name.trim() || !formData.mobile_number.trim()) {
        toast.error("Name and mobile number are required")
        setIsLoading(false)
        return
      }

      // Validate mobile number (10 digits)
      if (!/^\d{10}$/.test(formData.mobile_number)) {
        toast.error("Mobile number must be exactly 10 digits")
        setIsLoading(false)
        return
      }

      const creditLimit = parseFloat(formData.credit_limit) || 0

      if (existingCustomer?.id) {
        // Update existing customer
        const { error } = await supabase
          .from("customers")
          .update({
            name: formData.name,
            mobile_number: formData.mobile_number,
            credit_limit: creditLimit,
            status: formData.status,
            pv_type: formData.pv_type || null,
            notes: formData.notes,
          })
          .eq("id", existingCustomer.id)

        if (error) throw error
        toast.success("Customer updated successfully!")
      } else {
        // Create new customer
        const { error } = await supabase.from("customers").insert({
          name: formData.name,
          mobile_number: formData.mobile_number,
          credit_limit: creditLimit,
          status: formData.status,
          pv_type: formData.pv_type || null,
          notes: formData.notes,
        })

        if (error) throw error
        toast.success("Customer created successfully!")
      }

      router.push("/dashboard/customers")
      router.refresh()
    } catch (error: any) {
      toast.error(error.message || "Failed to save customer")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{existingCustomer ? "Edit Customer" : "Add New Customer"}</CardTitle>
        <CardDescription>
          {existingCustomer
            ? "Update customer details and credit limit"
            : "Create a new customer with credit limit and contact information"}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="name">Customer Name *</Label>
              <Input
                id="name"
                placeholder="Enter customer name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="mobile">Mobile Number *</Label>
              <Input
                id="mobile"
                type="tel"
                inputMode="numeric"
                placeholder="Enter 10-digit mobile number"
                value={formData.mobile_number}
                onChange={(e) => {
                  const value = e.target.value.replace(/\D/g, '').slice(0, 10)
                  setFormData({ ...formData, mobile_number: value })
                }}
                maxLength={10}
                required
              />
              <p className="text-xs text-slate-500">10 digits only</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="credit_limit">Credit Limit (₹)</Label>
              <Input
                id="credit_limit"
                type="number"
                step="100"
                min="0"
                placeholder="Enter credit limit"
                value={formData.credit_limit}
                onChange={(e) => setFormData({ ...formData, credit_limit: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="status">Status</Label>
              <Select
                value={formData.status}
                onValueChange={(value: "active" | "inactive" | "blocked") =>
                  setFormData({ ...formData, status: value })
                }
              >
                <SelectTrigger id="status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                  <SelectItem value="blocked">Blocked</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="pv_type">Customer Type</Label>
              <Select
                value={formData.pv_type}
                onValueChange={(value) => setFormData({ ...formData, pv_type: value })}
              >
                <SelectTrigger id="pv_type">
                  <SelectValue placeholder="Select customer type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="100_PV">100 PV</SelectItem>
                  <SelectItem value="60_PV">60 PV</SelectItem>
                  <SelectItem value="GENERAL_DISTRIBUTOR">General Distributor</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes">Notes</Label>
            <Textarea
              id="notes"
              placeholder="Any additional notes about this customer..."
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              rows={3}
            />
          </div>

          <div className="flex gap-3">
            <Button type="submit" disabled={isLoading} className="flex-1">
              {isLoading ? "Saving..." : existingCustomer ? "Update Customer" : "Create Customer"}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => router.push("/dashboard/customers")}
              disabled={isLoading}
            >
              Cancel
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
