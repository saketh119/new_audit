"use client"

import { useState, useEffect } from "react"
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
import { AlertCircle } from "lucide-react"

interface StoreExpenseFormProps {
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

const PAYMENT_METHODS = [
  { value: "cash", label: "Cash" },
  { value: "card", label: "Card" },
  { value: "upi", label: "UPI" },
  { value: "bank_transfer", label: "Bank Transfer" },
  { value: "cheque", label: "Cheque" },
]

export function StoreExpenseForm({ onSuccess }: StoreExpenseFormProps) {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [advancePayment, setAdvancePayment] = useState<{
    amount: number
    payment_date: string
  } | null>(null)
  const [formData, setFormData] = useState({
    expense_date: new Date().toISOString().split("T")[0],
    category: "",
    amount: "",
    description: "",
    payment_method: "",
    vendor_name: "",
    invoice_number: "",
    notes: "",
  })

  // Fetch advance payment when category and expense_date change
  useEffect(() => {
    const fetchAdvancePayment = async () => {
      if (!formData.category || !formData.expense_date) {
        setAdvancePayment(null)
        return
      }

      try {
        const expenseMonth = formData.expense_date.slice(0, 7) // YYYY-MM
        const response = await fetch(
          `/api/store-expenses/advance?category=${formData.category}&for_month=${expenseMonth}`
        )

        if (response.ok) {
          const data = await response.json()
          if (data.advance) {
            setAdvancePayment(data.advance)
          } else {
            setAdvancePayment(null)
          }
        } else {
          setAdvancePayment(null)
        }
      } catch (error) {
        console.error("Error fetching advance payment:", error)
        setAdvancePayment(null)
      }
    }

    fetchAdvancePayment()
  }, [formData.category, formData.expense_date])

  const handleAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value.replace(/\D/g, '') // Remove non-digits
    setFormData({ ...formData, amount: value })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!formData.category || !formData.amount) {
      alert("Please fill in category and amount")
      return
    }

    const amount = parseInt(formData.amount)
    if (isNaN(amount) || amount <= 0) {
      alert("Amount must be a positive number")
      return
    }

    setIsSubmitting(true)

    try {
      const response = await fetch("/api/store-expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...formData,
          amount: parseInt(formData.amount),
        }),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || "Failed to add expense")
      }

      // Reset form
      setFormData({
        expense_date: new Date().toISOString().split("T")[0],
        category: "",
        amount: "",
        description: "",
        payment_method: "",
        vendor_name: "",
        invoice_number: "",
        notes: "",
      })

      onSuccess?.()
    } catch (error) {
      console.error("Error adding expense:", error)
      alert(error instanceof Error ? error.message : "Failed to add expense")
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Add Store Expense</CardTitle>
        <CardDescription>Record a new operational expense</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="expense_date">Expense Date *</Label>
              <Input
                id="expense_date"
                type="date"
                value={formData.expense_date}
                onChange={(e) => setFormData({ ...formData, expense_date: e.target.value })}
                required
              />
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

          {/* Advance Payment Amount Field - Always visible when category selected */}
          {formData.category && formData.expense_date && (
            <div className="p-4 rounded-lg border-2 bg-slate-50">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-slate-700">Advance Paid for this Month & Category</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {new Date(formData.expense_date).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })} • {EXPENSE_CATEGORIES.find(c => c.value === formData.category)?.label}
                  </p>
                </div>
                <div className={`text-2xl font-bold ${advancePayment ? 'text-green-600' : 'text-slate-400'}`}>
                  ₹{advancePayment ? advancePayment.amount.toLocaleString() : '0'}
                </div>
              </div>
              {advancePayment && (
                <p className="text-xs text-green-600 mt-2">
                  Paid on {new Date(advancePayment.payment_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                </p>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

            <div className="space-y-2">
              <Label htmlFor="payment_method">Payment Method</Label>
              <Select
                value={formData.payment_method}
                onValueChange={(value) => setFormData({ ...formData, payment_method: value })}
              >
                <SelectTrigger id="payment_method">
                  <SelectValue placeholder="Select payment method" />
                </SelectTrigger>
                <SelectContent>
                  {PAYMENT_METHODS.map((method) => (
                    <SelectItem key={method.value} value={method.value}>
                      {method.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="vendor_name">Vendor Name</Label>
              <Input
                id="vendor_name"
                placeholder="Vendor or supplier name"
                value={formData.vendor_name}
                onChange={(e) => setFormData({ ...formData, vendor_name: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="invoice_number">Invoice Number</Label>
              <Input
                id="invoice_number"
                placeholder="Invoice or receipt number"
                value={formData.invoice_number}
                onChange={(e) => setFormData({ ...formData, invoice_number: e.target.value })}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Input
              id="description"
              placeholder="Brief description of the expense"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            />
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

          <Button type="submit" disabled={isSubmitting} className="w-full">
            {isSubmitting ? "Adding..." : "Add Expense"}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
