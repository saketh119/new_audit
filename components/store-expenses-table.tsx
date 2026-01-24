"use client"

import { useEffect, useState } from "react"
import { formatINR } from "@/lib/currency"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Trash2, Search } from "lucide-react"

interface StoreExpense {
  id: string
  expense_date: string
  category: string
  amount: number
  description: string | null
  payment_method: string | null
  vendor_name: string | null
  invoice_number: string | null
  notes: string | null
  created_at: string
}

const EXPENSE_CATEGORIES = [
  { value: "all", label: "All Categories" },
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

export function StoreExpensesTable({ refreshTrigger }: { refreshTrigger?: number }) {
  const [expenses, setExpenses] = useState<StoreExpense[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [category, setCategory] = useState("all")
  const [searchTerm, setSearchTerm] = useState("")
  const [startDate, setStartDate] = useState("")
  const [endDate, setEndDate] = useState("")

  const fetchExpenses = async () => {
    setIsLoading(true)
    try {
      const params = new URLSearchParams()
      if (category !== "all") params.append("category", category)
      if (searchTerm) params.append("search", searchTerm)
      if (startDate) params.append("start_date", startDate)
      if (endDate) params.append("end_date", endDate)

      const response = await fetch(`/api/store-expenses?${params}`)
      if (response.ok) {
        const data = await response.json()
        setExpenses(data)
      }
    } catch (error) {
      console.error("Error fetching expenses:", error)
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    fetchExpenses()
  }, [category, refreshTrigger])

  const handleSearch = () => {
    fetchExpenses()
  }

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this expense?")) return

    try {
      const response = await fetch(`/api/store-expenses?id=${id}`, {
        method: "DELETE",
      })

      if (response.ok) {
        fetchExpenses()
      } else {
        const error = await response.json()
        alert(error.error || "Failed to delete expense")
      }
    } catch (error) {
      console.error("Error deleting expense:", error)
      alert("Failed to delete expense")
    }
  }

  const getCategoryBadgeColor = (category: string) => {
    const colors: Record<string, string> = {
      rent: "bg-purple-100 text-purple-800",
      electricity: "bg-yellow-100 text-yellow-800",
      water: "bg-blue-100 text-blue-800",
      salaries: "bg-green-100 text-green-800",
      maintenance: "bg-orange-100 text-orange-800",
      transport: "bg-indigo-100 text-indigo-800",
    }
    return colors[category] || "bg-gray-100 text-gray-800"
  }

  const totalExpenses = expenses.reduce((sum, exp) => sum + parseFloat(exp.amount.toString()), 0)

  if (isLoading) {
    return <div className="text-center py-8">Loading expenses...</div>
  }

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div>
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger>
              <SelectValue placeholder="Category" />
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

        <div>
          <Input
            type="date"
            placeholder="Start Date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
        </div>

        <div>
          <Input
            type="date"
            placeholder="End Date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
          />
        </div>

        <div className="flex gap-2">
          <Input
            placeholder="Search vendor, invoice..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSearch()}
          />
          <Button onClick={handleSearch} size="icon">
            <Search className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Summary */}
      <div className="bg-slate-100 p-4 rounded-lg">
        <div className="flex justify-between items-center">
          <span className="text-sm font-medium text-slate-600">Total Expenses</span>
          <span className="text-2xl font-bold text-slate-900">{formatINR(totalExpenses)}</span>
        </div>
        <div className="text-xs text-slate-500 mt-1">
          {expenses.length} transaction{expenses.length !== 1 ? "s" : ""}
        </div>
      </div>

      {/* Table */}
      <div className="rounded-md border max-h-[320px] overflow-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[90px]">Date</TableHead>
              <TableHead className="w-[100px]">Category</TableHead>
              <TableHead className="w-[150px]">Description</TableHead>
              <TableHead className="w-[100px]">Vendor</TableHead>
              <TableHead className="w-[80px]">Payment</TableHead>
              <TableHead className="text-right w-[100px]">Amount</TableHead>
              <TableHead className="text-center w-[60px]">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {expenses.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center text-slate-500 py-8">
                  No expenses found
                </TableCell>
              </TableRow>
            ) : (
              expenses.map((expense) => (
                <TableRow key={expense.id}>
                  <TableCell className="whitespace-nowrap py-2">
                    {new Date(expense.expense_date).toLocaleDateString("en-IN")}
                  </TableCell>
                  <TableCell className="py-2">
                    <Badge className={getCategoryBadgeColor(expense.category)}>
                      {expense.category.replace(/_/g, " ")}
                    </Badge>
                  </TableCell>
                  <TableCell className="max-w-[150px] truncate py-2">
                    {expense.description || "-"}
                  </TableCell>
                  <TableCell className="py-2">{expense.vendor_name || "-"}</TableCell>
                  <TableCell className="capitalize py-2">
                    {expense.payment_method?.replace(/_/g, " ") || "-"}
                  </TableCell>
                  <TableCell className="text-right font-medium py-2">
                    {formatINR(expense.amount)}
                  </TableCell>
                  <TableCell className="text-center py-2">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleDelete(expense.id)}
                      className="h-7 w-7 text-red-600 hover:text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
