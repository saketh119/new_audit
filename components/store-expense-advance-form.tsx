"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { IndianRupee } from "@/components/ui/rupee-icon"
import { toast } from "sonner"

interface StoreExpenseAdvanceFormProps {
  onSuccess?: () => void
}

const EXPENSE_CATEGORIES = [
  { value: "rent", label: "Rent" },
  { value: "electricity", label: "Electricity" },
  { value: "water", label: "Water" },
  { value: "salaries", label: "Salaries" },
  { value: "maintenance", label: "Maintenance" },
  { value: "transport", label: "Transport" },
  { value: "packaging", label: "Packaging" },
  { value: "marketing", label: "Marketing" },
  { value: "office_supplies", label: "Office Supplies" },
  { value: "telephone", label: "Telephone" },
  { value: "internet", label: "Internet" },
  { value: "insurance", label: "Insurance" },
  { value: "taxes", label: "Taxes" },
  { value: "miscellaneous", label: "Miscellaneous" },
  { value: "other", label: "Other" },
]

// Generate month options for next 12 months
const generateMonthOptions = () => {
  const options = []
  const today = new Date()

  for (let i = 0; i < 12; i++) {
    const date = new Date(today.getFullYear(), today.getMonth() + i, 1)
    // Use local year/month instead of toISOString which converts to UTC
    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const value = `${year}-${month}` // YYYY-MM format
    const label = date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
    options.push({ value, label })
  }

  return options
}

export function StoreExpenseAdvanceForm({ onSuccess }: StoreExpenseAdvanceFormProps) {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [formData, setFormData] = useState({
    payment_date: new Date().toISOString().split("T")[0],
    category: "",
    for_month: "",
    amount: "",
    notes: "",
  })

  const handleAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value.replace(/\D/g, '') // Remove non-digits
    setFormData({ ...formData, amount: value })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!formData.category || !formData.for_month || !formData.amount) {
      toast.error("Please fill in category, month, and amount")
      return
    }

    const amount = parseInt(formData.amount)
    if (isNaN(amount) || amount <= 0) {
      toast.error("Amount must be a positive number")
      return
    }

    setIsSubmitting(true)

    try {
      const response = await fetch("/api/store-expenses/advance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...formData,
          amount: amount,
        }),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || "Failed to add advance payment")
      }

      toast.success("Advance payment recorded successfully")

      // Reset form
      setFormData({
        payment_date: new Date().toISOString().split("T")[0],
        category: "",
        for_month: "",
        amount: "",
        notes: "",
      })

      onSuccess?.()
    } catch (error) {
      console.error("Error adding advance payment:", error)
      toast.error(error instanceof Error ? error.message : "Failed to add advance payment")
    } finally {
      setIsSubmitting(false)
    }
  }

  const monthOptions = generateMonthOptions()

  return (
    <Card className="border-l-4 border-l-green-500">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <IndianRupee className="h-5 w-5 text-green-600" />
          Record Advance Payment
        </CardTitle>
        <CardDescription>Pay advance for upcoming month's expenses</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="payment_date">Date of Payment *</Label>
              <Input
                id="payment_date"
                type="date"
                value={formData.payment_date}
                onChange={(e) => setFormData({ ...formData, payment_date: e.target.value })}
                required
              />
              <p className="text-xs text-slate-500">When the advance was actually paid</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="category">Category *</Label>
              <Select
                value={formData.category}
                onValueChange={(value) => setFormData({ ...formData, category: value })}
                required
              >
                <SelectTrigger id="category">
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  {EXPENSE_CATEGORIES.map((cat) => (
                    <SelectItem key={cat.value} value={cat.value}>
                      {cat.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="for_month">Expense Month *</Label>
              <Select
                value={formData.for_month}
                onValueChange={(value) => setFormData({ ...formData, for_month: value })}
                required
              >
                <SelectTrigger id="for_month">
                  <SelectValue placeholder="Select month" />
                </SelectTrigger>
                <SelectContent>
                  {monthOptions.map((month) => (
                    <SelectItem key={month.value} value={month.value}>
                      {month.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-slate-500">Month this advance is for</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="amount">Amount (₹) *</Label>
              <Input
                id="amount"
                type="text"
                inputMode="numeric"
                placeholder="0"
                value={formData.amount}
                onChange={handleAmountChange}
                onWheel={(e) => e.currentTarget.blur()}
                required
              />
              <p className="text-xs text-slate-500">Integer values only</p>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes">Notes</Label>
            <Textarea
              id="notes"
              placeholder="Additional notes or details"
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              rows={3}
            />
          </div>

          <Button type="submit" disabled={isSubmitting} className="w-full bg-green-600 hover:bg-green-700">
            {isSubmitting ? "Recording..." : "Record Advance Payment"}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
