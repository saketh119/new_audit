"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "sonner"
import type { Customer } from "@/lib/types"

interface CustomerEditFormProps {
  customer: Customer
}

export function CustomerEditForm({ customer }: CustomerEditFormProps) {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)
  const [formData, setFormData] = useState<{
    name: string
    mobile_number: string
    credit_limit: string
    status: "active" | "inactive" | "blocked"
    notes: string
  }>({
    name: customer.name,
    mobile_number: customer.mobile_number,
    credit_limit: customer.credit_limit.toString(),
    status: customer.status,
    notes: customer.notes || "",
  })

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)

    try {
      console.log('Updating customer:', customer.id, formData)
      
      // Use API route instead of direct Supabase client to avoid RLS issues
      const response = await fetch(`/api/customers/${customer.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: formData.name,
          mobile_number: formData.mobile_number,
          credit_limit: parseFloat(formData.credit_limit),
          status: formData.status,
          notes: formData.notes || null,
        }),
      })

      const result = await response.json()
      console.log('Update result:', result)

      if (!response.ok) {
        throw new Error(result.error || 'Failed to update customer')
      }

      toast.success("Customer updated successfully!")
      router.push(`/dashboard/customers/${customer.id}`)
      router.refresh()
    } catch (error: any) {
      console.error("Error updating customer:", error)
      toast.error(error.message || "Failed to update customer")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="name">Name *</Label>
          <Input
            id="name"
            required
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            placeholder="Customer name"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="mobile_number">Mobile Number *</Label>
          <Input
            id="mobile_number"
            required
            value={formData.mobile_number}
            onChange={(e) => setFormData({ ...formData, mobile_number: e.target.value })}
            placeholder="10-digit mobile number"
            maxLength={10}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="credit_limit">Credit Limit</Label>
          <Input
            id="credit_limit"
            type="number"
            step="0.01"
            min="0"
            value={formData.credit_limit}
            onChange={(e) => setFormData({ ...formData, credit_limit: e.target.value })}
            placeholder="0.00"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="status">Status</Label>
          <Select value={formData.status} onValueChange={(value: "active" | "inactive" | "blocked") => setFormData({ ...formData, status: value })}>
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

        <div className="space-y-2 md:col-span-2">
          <Label htmlFor="notes">Notes</Label>
          <Textarea
            id="notes"
            value={formData.notes}
            onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
            placeholder="Additional notes about this customer"
            rows={3}
          />
        </div>
      </div>

      <div className="flex gap-4">
        <Button type="submit" disabled={isLoading}>
          {isLoading ? "Saving..." : "Save Changes"}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => router.push(`/dashboard/customers/${customer.id}`)}
          disabled={isLoading}
        >
          Cancel
        </Button>
      </div>
    </form>
  )
}
