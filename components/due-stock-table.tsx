"use client"

import { useState, useRef } from "react"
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { CheckCircle, Clock, AlertCircle, Truck, CheckCheck } from "lucide-react"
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
  dispatch_status?: string | null
  dispatch_date?: string | null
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
  const tableContainerRef = useRef<HTMLDivElement>(null)
  const [items, setItems] = useState(data)
  const [searchTerm, setSearchTerm] = useState("")
  const [filterStatus, setFilterStatus] = useState("all") // all, pending, delivered
  const [filterReason, setFilterReason] = useState("all")
  const [sortBy, setSortBy] = useState("due_date") // due_date, customer, amount
  const [markingAsDelivered, setMarkingAsDelivered] = useState<string | null>(null)
  
  // Dispatch dialog state
  const [dispatchDialog, setDispatchDialog] = useState<{ isOpen: boolean; itemId: string | null; customerName: string }>({
    isOpen: false,
    itemId: null,
    customerName: "",
  })
  const [isDispatchLoading, setIsDispatchLoading] = useState(false)

  // Drag to scroll state
  const [isDragging, setIsDragging] = useState(false)
  const [dragStart, setDragStart] = useState(0)
  const [scrollStart, setScrollStart] = useState(0)

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!tableContainerRef.current) return
    setIsDragging(true)
    setDragStart(e.clientX)
    setScrollStart(tableContainerRef.current.scrollLeft)
  }

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isDragging || !tableContainerRef.current) return
    e.preventDefault()
    
    const dragDistance = e.clientX - dragStart
    tableContainerRef.current.scrollLeft = scrollStart - dragDistance
  }

  const handleMouseUp = () => {
    setIsDragging(false)
  }

  const handleMouseLeave = () => {
    setIsDragging(false)
  }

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

  const handleMarkAsDispatched = async (itemId: string, customerName: string) => {
    setIsDispatchLoading(true)
    try {
      const response = await fetch(`/api/customers/due-stock/${itemId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dispatch_status: "dispatched",
          dispatch_date: new Date().toISOString(),
        }),
      })

      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.error)
      }

      // Update local state - add dispatch_date field
      setItems(
        items.map((item) =>
          item.id === itemId
            ? {
                ...item,
                dispatch_status: "dispatched",
                dispatch_date: new Date().toISOString().split("T")[0],
              }
            : item
        )
      )

      toast.success(`Marked as dispatched for ${customerName}`)
      setDispatchDialog({ isOpen: false, itemId: null, customerName: "" })
      router.refresh()
    } catch (error: any) {
      toast.error(error.message || "Failed to mark as dispatched")
    } finally {
      setIsDispatchLoading(false)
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
              .reduce((sum, item) => sum + Math.max((item.total_amount || 0) - (item.paid_amount || 0), 0), 0)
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
      <div className="relative">
        <div 
          ref={tableContainerRef}
          className={`max-h-[320px] overflow-x-scroll overflow-y-scroll w-full rounded-lg border bg-white transition-colors ${isDragging ? 'bg-slate-50' : ''}`}
          style={{
            scrollBehavior: 'smooth',
            WebkitOverflowScrolling: 'touch',
            cursor: isDragging ? 'grabbing' : 'grab',
            userSelect: 'none',
            WebkitUserSelect: 'none',
            msUserSelect: 'none',
          }}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseLeave}
        >
          <div style={{ minWidth: '1800px' }}>
            <table className="w-full caption-bottom text-sm border-collapse overflow-visible">
            <thead className="border-b-2 border-slate-300 bg-slate-100 sticky top-0 z-10">
              <tr>
                <th className="text-left font-semibold px-4 py-3 border-r border-slate-300">Status</th>
                <th className="text-left font-semibold px-4 py-3 border-r border-slate-300">Batch Ref</th>
                <th className="text-left font-semibold px-4 py-3 border-r border-slate-300">Customer</th>
                <th className="text-left font-semibold px-4 py-3 border-r border-slate-300">Product</th>
                <th className="text-right font-semibold px-4 py-3 border-r border-slate-300">Quantity</th>
                <th className="text-right font-semibold px-4 py-3 border-r border-slate-300">Total</th>
                <th className="text-right font-semibold px-4 py-3 border-r border-slate-300">Paid</th>
                <th className="text-right font-semibold px-4 py-3 border-r border-slate-300">Due</th>
                <th className="text-left font-semibold px-4 py-3 border-r border-slate-300">Due Date</th>
                <th className="text-left font-semibold px-4 py-3 border-r border-slate-300">Reason</th>
                <th className="text-left font-semibold px-4 py-3 border-r border-slate-300">Delivered</th>
                <th className="text-right font-semibold px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredAndSortedItems.length === 0 ? (
                <tr>
                  <td colSpan={12} className="text-center py-8 text-slate-600 border-t">
                    No due stock records found
                  </td>
                </tr>
              ) : (
                filteredAndSortedItems.map((item) => (
                  <tr key={item.id} className={`border-b border-slate-200 hover:bg-blue-50 transition-colors ${item.is_delivered ? "bg-green-50" : ""}`}>
                    <td className="px-4 py-3 border-r border-slate-200">{getStatusIcon(item)}</td>
                    <td className="px-4 py-3 border-r border-slate-200">
                      {item.batch_reference ? (
                        <Badge variant="secondary" className="font-mono text-xs">
                          {item.batch_reference}
                        </Badge>
                      ) : (
                        <span className="text-slate-400 text-xs">-</span>
                      )}
                    </td>
                    <td className="px-4 py-3 border-r border-slate-200">
                      <div>
                        <p className="font-medium text-slate-900">{item.customers.name}</p>
                        <p className="text-sm text-slate-600">{item.customers.mobile_number}</p>
                      </div>
                    </td>
                    <td className="px-4 py-3 border-r border-slate-200">
                      <div>
                        <p className="font-medium text-slate-900">{item.products.name}</p>
                        <p className="text-sm text-slate-600">{item.products.category}</p>
                      </div>
                    </td>
                    <td className="px-4 py-3 border-r border-slate-200 text-right">
                      {item.quantity} {item.products.unit}
                    </td>
                    <td className="px-4 py-3 border-r border-slate-200 text-right font-medium">₹{item.total_amount.toFixed(2)}</td>
                    <td className="px-4 py-3 border-r border-slate-200 text-right">₹{(item.paid_amount || 0).toFixed(2)}</td>
                    <td className="px-4 py-3 border-r border-slate-200 text-right font-semibold text-amber-700">
                      ₹{Math.max(item.total_amount - (item.paid_amount || 0), 0).toFixed(2)}
                    </td>
                    <td className="px-4 py-3 border-r border-slate-200">{new Date(item.due_date).toLocaleDateString()}</td>
                    <td className="px-4 py-3 border-r border-slate-200">
                      <Badge variant="outline">{reasonLabels[item.reason]}</Badge>
                    </td>
                    <td className="px-4 py-3 border-r border-slate-200">{getStatusBadge(item)}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex gap-2 justify-end flex-wrap">
                        {!item.is_delivered && !item.dispatch_status && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-xs gap-1"
                            onClick={() =>
                              setDispatchDialog({
                                isOpen: true,
                                itemId: item.id,
                                customerName: item.customers.name,
                              })
                            }
                          >
                            <Truck className="h-3 w-3" />
                            Dispatch
                          </Button>
                        )}
                        {item.dispatch_status === "dispatched" && !item.is_delivered && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-xs gap-1 text-green-600"
                            onClick={() =>
                              handleMarkAsDelivered(item.id, item.customers.name)
                            }
                            disabled={markingAsDelivered === item.id}
                          >
                            <CheckCheck className="h-3 w-3" />
                            {markingAsDelivered === item.id ? "Confirming..." : "Confirm Delivered"}
                          </Button>
                        )}
                        {item.is_delivered && (
                          <Badge className="bg-green-100 text-green-800 text-xs">Delivered</Badge>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
          </div>
        </div>
        <p className="text-sm text-slate-500 mt-4">
          Showing {filteredAndSortedItems.length} of {items.length} records
        </p>
        <p className="text-xs text-slate-500 mt-1">💡 Drag the table left/right or scroll to see all columns (Paid, Due amounts)</p>
      </div>

      {/* Dispatch Confirmation Dialog */}
      <Dialog open={dispatchDialog.isOpen} onOpenChange={(open) => setDispatchDialog({ ...dispatchDialog, isOpen: open })}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Truck className="h-5 w-5 text-orange-600" />
              Mark as Dispatched
            </DialogTitle>
            <DialogDescription>
              Confirm dispatching this order for {dispatchDialog.customerName}
            </DialogDescription>
          </DialogHeader>

          <div className="py-4 space-y-3 bg-orange-50 rounded-lg p-3">
            <p className="text-sm text-slate-600">
              This will update the status to <span className="font-semibold text-orange-700">Dispatched</span> and you can then confirm delivery once it arrives at the customer location.
            </p>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDispatchDialog({ isOpen: false, itemId: null, customerName: "" })}
            >
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (dispatchDialog.itemId) {
                  handleMarkAsDispatched(dispatchDialog.itemId, dispatchDialog.customerName)
                }
              }}
              disabled={isDispatchLoading}
              className="bg-orange-600 hover:bg-orange-700"
            >
              {isDispatchLoading ? "Marking..." : "Mark as Dispatched"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
