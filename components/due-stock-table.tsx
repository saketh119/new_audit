"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { CheckCircle, Clock, AlertCircle } from "lucide-react"
import { toast } from "sonner"

interface DueStockItem {
  id: string
  customer_id: string
  product_id: string
  quantity: number
  unit_price: number
  total_amount: number
  payment_status: string
  paid_amount: number
  payment_date: string
  due_date: string
  delivered_date: string | null
  is_delivered: boolean
  delivery_notes: string
  reason: string
  batch_reference?: string
  created_at: string
  customers: {
    id: string
    name: string
    mobile_number: string
    credit_limit: number
  }
  products: {
    id: string
    name: string
    category: string
    unit: string
    product_code: string
  }
}

export function DueStockTable({ data }: { data: DueStockItem[] }) {
  const router = useRouter()
  const [items, setItems] = useState(data)
  const [searchTerm, setSearchTerm] = useState("")
  const [filterStatus, setFilterStatus] = useState("all") // all, pending, delivered
  const [filterReason, setFilterReason] = useState("all")
  const [sortBy, setSortBy] = useState("due_date") // due_date, customer, amount

  const [markingAsDelivered, setMarkingAsDelivered] = useState<string | null>(null)

  // Filter and sort data
  const filteredAndSortedItems = items
    .filter((item) => {
      const matchesSearch =
        item.customers.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.products.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.customers.mobile_number.includes(searchTerm)

      const matchesStatus =
        filterStatus === "all" ||
        (filterStatus === "pending" && !item.is_delivered) ||
        (filterStatus === "delivered" && item.is_delivered)

      const matchesReason = filterReason === "all" || item.reason === filterReason

      return matchesSearch && matchesStatus && matchesReason
    })
    .sort((a, b) => {
      switch (sortBy) {
        case "due_date":
          return new Date(a.due_date).getTime() - new Date(b.due_date).getTime()
        case "customer":
          return a.customers.name.localeCompare(b.customers.name)
        case "amount":
          return b.total_amount - a.total_amount
        default:
          return 0
      }
    })

  const handleMarkAsDelivered = async (itemId: string, customerName: string) => {
    setMarkingAsDelivered(itemId)
    try {
      const response = await fetch(`/api/customers/due-stock/${itemId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          is_delivered: true,
          delivered_date: new Date().toISOString().split("T")[0],
        }),
      })

      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.error)
      }

      // Update local state
      setItems(
        items.map((item) =>
          item.id === itemId
            ? {
                ...item,
                is_delivered: true,
                delivered_date: new Date().toISOString().split("T")[0],
              }
            : item
        )
      )

      toast.success(`Delivery marked for ${customerName}`)
      router.refresh()
    } catch (error: any) {
      toast.error(error.message || "Failed to mark as delivered")
    } finally {
      setMarkingAsDelivered(null)
    }
  }

  const getStatusIcon = (item: DueStockItem) => {
    if (item.is_delivered) {
      return <CheckCircle className="h-4 w-4 text-green-600" />
    }
    const daysUntilDue = Math.ceil(
      (new Date(item.due_date).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)
    )
    if (daysUntilDue < 0) {
      return <AlertCircle className="h-4 w-4 text-red-600" />
    }
    return <Clock className="h-4 w-4 text-orange-600" />
  }

  const getStatusBadge = (item: DueStockItem) => {
    if (item.is_delivered) {
      return <Badge className="bg-green-100 text-green-800">Delivered</Badge>
    }
    const daysUntilDue = Math.ceil(
      (new Date(item.due_date).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)
    )
    if (daysUntilDue < 0) {
      return (
        <Badge className="bg-red-100 text-red-800">
          Overdue by {Math.abs(daysUntilDue)} days
        </Badge>
      )
    }
    return (
      <Badge className="bg-orange-100 text-orange-800">
        Due in {daysUntilDue} days
      </Badge>
    )
  }

  const reasonLabels: Record<string, string> = {
    out_of_stock: "Out of Stock",
    pre_order: "Pre-Order",
    special_order: "Special Order",
    damaged_replacement: "Damaged Replacement",
    other: "Other",
  }

  const pendingCount = items.filter((item) => !item.is_delivered).length
  const overdueCount = items.filter((item) => {
    if (item.is_delivered) return false
    const daysUntilDue = Math.ceil(
      (new Date(item.due_date).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)
    )
    return daysUntilDue < 0
  }).length

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-lg border p-4">
          <p className="text-sm text-slate-600">Total Pending</p>
          <p className="text-2xl font-bold text-slate-900">{pendingCount}</p>
        </div>
        <div className="rounded-lg border p-4">
          <p className="text-sm text-slate-600">Overdue</p>
          <p className="text-2xl font-bold text-red-600">{overdueCount}</p>
        </div>
        <div className="rounded-lg border p-4">
          <p className="text-sm text-slate-600">Total Due Amount</p>
          <p className="text-2xl font-bold text-slate-900">
            ₹
            {items
              .filter((item) => !item.is_delivered)
              .reduce((sum, item) => sum + item.total_amount, 0)
              .toLocaleString(undefined, { maximumFractionDigits: 2 })}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end">
        <div className="flex-1 space-y-2">
          <label className="text-sm font-medium text-slate-600">Search</label>
          <Input
            placeholder="Customer name, mobile, or product..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium text-slate-600">Status</label>
          <Select value={filterStatus} onValueChange={setFilterStatus}>
            <SelectTrigger className="w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="delivered">Delivered</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium text-slate-600">Reason</label>
          <Select value={filterReason} onValueChange={setFilterReason}>
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Reasons</SelectItem>
              <SelectItem value="out_of_stock">Out of Stock</SelectItem>
              <SelectItem value="pre_order">Pre-Order</SelectItem>
              <SelectItem value="special_order">Special Order</SelectItem>
              <SelectItem value="damaged_replacement">Damaged Replacement</SelectItem>
              <SelectItem value="other">Other</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium text-slate-600">Sort By</label>
          <Select value={sortBy} onValueChange={setSortBy}>
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="due_date">Due Date</SelectItem>
              <SelectItem value="customer">Customer</SelectItem>
              <SelectItem value="amount">Amount</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Status</TableHead>
              <TableHead>Batch Ref</TableHead>
              <TableHead>Customer</TableHead>
              <TableHead>Product</TableHead>
              <TableHead className="text-right">Quantity</TableHead>
              <TableHead className="text-right">Amount</TableHead>
              <TableHead>Due Date</TableHead>
              <TableHead>Reason</TableHead>
              <TableHead>Delivered</TableHead>
              <TableHead className="text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredAndSortedItems.length === 0 ? (
              <TableRow>
                <TableCell colSpan={10} className="text-center py-8 text-slate-600">
                  No due stock records found
                </TableCell>
              </TableRow>
            ) : (
              filteredAndSortedItems.map((item) => (
                <TableRow key={item.id} className={item.is_delivered ? "bg-green-50" : ""}>
                  <TableCell>{getStatusIcon(item)}</TableCell>
                  <TableCell>
                    {item.batch_reference ? (
                      <Badge variant="secondary" className="font-mono text-xs">
                        {item.batch_reference}
                      </Badge>
                    ) : (
                      <span className="text-slate-400 text-xs">-</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <div>
                      <p className="font-medium text-slate-900">{item.customers.name}</p>
                      <p className="text-sm text-slate-600">{item.customers.mobile_number}</p>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div>
                      <p className="font-medium text-slate-900">{item.products.name}</p>
                      <p className="text-sm text-slate-600">{item.products.category}</p>
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    {item.quantity} {item.products.unit}
                  </TableCell>
                  <TableCell className="text-right font-medium">₹{item.total_amount.toFixed(2)}</TableCell>
                  <TableCell>{new Date(item.due_date).toLocaleDateString()}</TableCell>
                  <TableCell>
                    <Badge variant="outline">{reasonLabels[item.reason]}</Badge>
                  </TableCell>
                  <TableCell>{getStatusBadge(item)}</TableCell>
                  <TableCell className="text-right">
                    {!item.is_delivered && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          handleMarkAsDelivered(item.id, item.customers.name)
                        }
                        disabled={markingAsDelivered === item.id}
                      >
                        {markingAsDelivered === item.id ? "Marking..." : "Mark Delivered"}
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Summary */}
      <div className="rounded-lg bg-slate-50 p-4">
        <p className="text-sm text-slate-600">
          Showing {filteredAndSortedItems.length} of {items.length} records
        </p>
      </div>
    </div>
  )
}
