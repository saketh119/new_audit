"use client"

import React, { useState, useMemo } from "react"
import { useRouter } from "next/navigation"
import type { UnbilledStock } from "@/lib/types"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Input } from "@/components/ui/input"
import { Search, Check, X, Eye, Trash2, Package, User, Calendar, Edit2 } from "lucide-react"
import { format } from "date-fns"
import { supabase } from "@/lib/supabase/client"
import { formatINR } from "@/lib/currency"
import { EditBillingDialog } from "@/components/edit-billing-dialog"

interface UnbilledStockTableProps {
  data: (UnbilledStock & { products?: { id: string; name: string; category: string | null; unit: string } })[]
}

interface AggregatedRow {
  customerKey: string
  customerName: string
  customerMobile: string | null
  receivedDate: string
  status: string
  totalItems: number
  totalQuantity: number
  totalValue: number
  totalAmountPaid: number
  totalDueAmount: number
  records: (UnbilledStock & { products?: { id: string; name: string; category: string | null; unit: string } })[]
}

export function UnbilledStockTable({ data }: UnbilledStockTableProps) {
  const router = useRouter()
  const [search, setSearch] = useState("")
  const [loading, setLoading] = useState<string | null>(null)
  const [statusFilter, setStatusFilter] = useState<string>("all")
  const [expandedRow, setExpandedRow] = useState<string | null>(null)
  const [editBillingOpen, setEditBillingOpen] = useState(false)
  const [selectedCustomerKey, setSelectedCustomerKey] = useState<string | null>(null)

  // Aggregate data by customer + date
  const aggregatedData = useMemo(() => {
    const grouped = new Map<string, AggregatedRow>()

    data.forEach((item: any) => {
      const customerName = item.customer_name || "Walk-in Customer"
      const receivedDate = item.received_date
      const key = `${item.customer_id || "walk-in"}|${customerName}|${receivedDate}`

      if (!grouped.has(key)) {
        grouped.set(key, {
          customerKey: key,
          customerName,
          customerMobile: item.customer_mobile || null,
          receivedDate,
          status: item.status,
          totalItems: 0,
          totalQuantity: 0,
          totalValue: 0,
          totalAmountPaid: 0,
          totalDueAmount: 0,
          records: [],
        })
      }

      const row = grouped.get(key)!
      row.totalItems++
      row.totalQuantity += item.quantity
      row.totalValue += item.total_value
      row.totalAmountPaid += item.amount_paid || 0
      row.totalDueAmount += item.due_amount || 0
      row.records.push(item)
    })

    return Array.from(grouped.values())
  }, [data])

  const filtered = aggregatedData.filter((item) => {
    const matchesSearch =
      item.customerName.toLowerCase().includes(search.toLowerCase()) ||
      (item.customerMobile?.includes(search) || false)

    const matchesStatus = statusFilter === "all" || item.status === statusFilter

    return matchesSearch && matchesStatus
  })

  const getStatusColor = (status: string) => {
    switch (status) {
      case "pending":
        return "bg-yellow-100 text-yellow-800 border-yellow-300"
      case "billed":
        return "bg-green-100 text-green-800 border-green-300"
      case "cancelled":
        return "bg-red-100 text-red-800 border-red-300"
      default:
        return "bg-gray-100 text-gray-800 border-gray-300"
    }
  }

  const handleStatusUpdate = async (customerKey: string, status: "billed" | "cancelled") => {
    if (!confirm(`Mark all items in this group as ${status}?`)) return

    setLoading(customerKey)
    try {
      const row = aggregatedData.find((r) => r.customerKey === customerKey)
      if (!row) return

      const { error } = await supabase
        .from("unbilled_stock")
        .update({ status })
        .in(
          "id",
          row.records.map((r: any) => r.id)
        )

      if (error) throw error
      router.refresh()
    } catch (error) {
      console.error("Error updating status:", error)
      alert("Error updating status")
    } finally {
      setLoading(null)
    }
  }

  const handleEditBilling = (customerKey: string) => {
    setSelectedCustomerKey(customerKey)
    setEditBillingOpen(true)
  }

  const handleDeleteAll = async (customerKey: string) => {
    if (!confirm("Delete all records in this group? This cannot be undone.")) return

    setLoading(customerKey)
    try {
      const row = aggregatedData.find((r) => r.customerKey === customerKey)
      if (!row) return

      const { error } = await supabase.from("unbilled_stock").delete().in(
        "id",
        row.records.map((r: any) => r.id)
      )

      if (error) throw error
      router.refresh()
    } catch (error) {
      console.error("Error deleting:", error)
      alert("Error deleting records")
    } finally {
      setLoading(null)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            placeholder="Search by customer or phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>

        <div className="flex gap-2">
          <Button
            variant={statusFilter === "all" ? "default" : "outline"}
            onClick={() => setStatusFilter("all")}
            className="min-w-25"
          >
            All
          </Button>
          <Button
            variant={statusFilter === "pending" ? "default" : "outline"}
            onClick={() => setStatusFilter("pending")}
            className="min-w-25"
          >
            Pending
          </Button>
          <Button
            variant={statusFilter === "billed" ? "default" : "outline"}
            onClick={() => setStatusFilter("billed")}
            className="min-w-25"
          >
            Billed
          </Button>
          <Button
            variant={statusFilter === "cancelled" ? "default" : "outline"}
            onClick={() => setStatusFilter("cancelled")}
            className="min-w-25"
          >
            Cancelled
          </Button>
        </div>
      </div>

      <div className="rounded-md border relative max-h-[65vh] overflow-auto">
        <Table>
          <TableHeader className="sticky top-0 z-20 bg-white">
            <TableRow className="bg-slate-50">
              <TableHead className="sticky left-0 z-20 bg-slate-50">Customer</TableHead>
              <TableHead>Contact</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Items</TableHead>
              <TableHead>Total Qty</TableHead>
              <TableHead>Total Value</TableHead>
              <TableHead>Amount Paid</TableHead>
              <TableHead>Due Amount</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="sticky right-0 z-20 bg-slate-50 text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={10} className="text-center py-8 text-slate-500">
                  No unbilled stock records found
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((row) => (
                <React.Fragment key={row.customerKey}>
                  <TableRow className="hover:bg-slate-50">
                    <TableCell className="sticky left-0 z-10 bg-white">
                      <div className="space-y-1">
                        <div className="text-sm text-blue-700 font-semibold">{row.customerName}</div>
                      </div>
                    </TableCell>
                    <TableCell>
                      {row.customerMobile ? (
                        <span className="text-sm font-medium">{row.customerMobile}</span>
                      ) : (
                        <span className="text-slate-400 text-sm">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1 text-sm">
                        <Calendar className="h-3 w-3 text-slate-400" />
                        {format(new Date(row.receivedDate), "MMM dd, yyyy")}
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="font-semibold text-slate-900">{row.totalItems}</span>
                    </TableCell>
                    <TableCell>
                      <span className="font-semibold">{row.totalQuantity.toFixed(2)}</span>
                    </TableCell>
                    <TableCell>
                      <span className="font-semibold text-green-900">{formatINR(row.totalValue)}</span>
                    </TableCell>
                    <TableCell>
                      <span className="font-semibold text-blue-600">{formatINR(row.totalAmountPaid)}</span>
                    </TableCell>
                    <TableCell>
                      <span className={`font-semibold ${row.totalDueAmount > 0 ? "text-orange-600" : "text-green-600"}`}>
                        {formatINR(row.totalDueAmount)}
                      </span>
                    </TableCell>
                    <TableCell>
                      <Badge className={getStatusColor(row.status)} variant="secondary">
                        {row.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="sticky right-0 z-10 bg-white">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setExpandedRow(expandedRow === row.customerKey ? null : row.customerKey)}
                          className="h-8 w-8 p-0"
                          title="View Details"
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                        {row.status === "pending" && (
                          <>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleEditBilling(row.customerKey)}
                              disabled={loading === row.customerKey}
                              className="h-8 w-8 p-0 text-blue-600 hover:bg-blue-50"
                              title="Edit Billing"
                            >
                              <Edit2 className="h-4 w-4" />
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleStatusUpdate(row.customerKey, "billed")}
                              disabled={loading === row.customerKey}
                              className="gap-1 border-green-200 text-green-700 hover:bg-green-50 hover:text-green-800 hover:border-green-300 h-8"
                            >
                              <Check className="h-4 w-4" />
                              <span className="hidden sm:inline">Bill</span>
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleDeleteAll(row.customerKey)}
                              disabled={loading === row.customerKey}
                              className="gap-1 border-red-200 text-red-700 hover:bg-red-50 hover:text-red-800 hover:border-red-300 h-8"
                              title="Cancel All"
                            >
                              <X className="h-4 w-4" />
                              <span className="hidden sm:inline">Cancel</span>
                            </Button>
                          </>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                  {expandedRow === row.customerKey && (
                    <TableRow className="bg-slate-50">
                      <TableCell colSpan={10}>
                        <div className="p-4 space-y-4">
                          <h4 className="font-semibold text-sm text-slate-900">Product Details</h4>
                          <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                              <thead className="bg-white border-b">
                                <tr>
                                  <th className="text-left p-2 font-semibold text-slate-700">Product</th>
                                  <th className="text-left p-2 font-semibold text-slate-700">Qty</th>
                                  <th className="text-left p-2 font-semibold text-slate-700">Unit Price</th>
                                  <th className="text-left p-2 font-semibold text-slate-700">Total</th>
                                  <th className="text-left p-2 font-semibold text-slate-700">Paid</th>
                                  <th className="text-left p-2 font-semibold text-slate-700">Due</th>
                                </tr>
                              </thead>
                              <tbody>
                                {row.records.map((record: any) => (
                                  <tr key={record.id} className="border-b hover:bg-white">
                                    <td className="p-2">
                                      <div className="font-medium">{record.products?.name}</div>
                                      <div className="text-xs text-slate-500">{record.products?.category}</div>
                                    </td>
                                    <td className="p-2">{record.quantity}</td>
                                    <td className="p-2">{formatINR(record.cost_price)}</td>
                                    <td className="p-2 font-medium">{formatINR(record.total_value)}</td>
                                    <td className="p-2 text-blue-600">{formatINR(record.amount_paid || 0)}</td>
                                    <td className="p-2 text-orange-600">{formatINR(record.due_amount || 0)}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                </React.Fragment>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {selectedCustomerKey && (
        <EditBillingDialog
          isOpen={editBillingOpen}
          onClose={() => {
            setEditBillingOpen(false)
            setSelectedCustomerKey(null)
          }}
          data={aggregatedData.find((r) => r.customerKey === selectedCustomerKey)?.records || []}
          groupLabel={aggregatedData.find((r) => r.customerKey === selectedCustomerKey)?.customerName || "Customer"}
        />
      )}
    </div>
  )
}
