"use client"

import React, { useState } from "react"
import { useRouter } from "next/navigation"
import type { UnbilledStock } from "@/lib/types"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Input } from "@/components/ui/input"
import { Search, Check, X, Eye, Trash2, Package, User, Calendar } from "lucide-react"
import { format } from "date-fns"
import { supabase } from "@/lib/supabase/client"
import { formatINR } from "@/lib/currency"

interface UnbilledStockTableProps {
  data: (UnbilledStock & { products?: { id: string; name: string; category: string | null; unit: string } })[]
}

export function UnbilledStockTable({ data }: UnbilledStockTableProps) {
  const router = useRouter()
  const [search, setSearch] = useState("")
  const [loading, setLoading] = useState<string | null>(null)
  const [statusFilter, setStatusFilter] = useState<string>("all")
  const [expandedRow, setExpandedRow] = useState<string | null>(null)

  const filtered = data.filter((item) => {
    const matchesSearch =
      item.products?.name.toLowerCase().includes(search.toLowerCase()) ||
      item.supplier?.toLowerCase().includes(search.toLowerCase()) ||
      (item as any).customer_name?.toLowerCase().includes(search.toLowerCase())
    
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

  const handleStatusUpdate = async (id: string, status: "billed" | "cancelled") => {
    if (!confirm(`Mark this entry as ${status}?`)) return
    
    setLoading(id)
    try {
      const { error } = await supabase.from("unbilled_stock").update({ status }).eq("id", id)
      if (error) throw error
      router.refresh()
    } catch (error) {
      console.error("Error updating status:", error)
    } finally {
      setLoading(null)
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this entry?")) return
    
    setLoading(id)
    try {
      const { error } = await supabase.from("unbilled_stock").delete().eq("id", id)
      if (error) throw error
      router.refresh()
    } catch (error) {
      console.error("Error deleting:", error)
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
            placeholder="Search by product or supplier..."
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
              <TableHead className="sticky left-0 z-20 bg-slate-50">Product</TableHead>
              <TableHead>Supplier/Customer</TableHead>
              <TableHead>Quantity</TableHead>
              <TableHead>Price/Unit</TableHead>
              <TableHead>Total Value</TableHead>
              <TableHead>Received Date</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="sticky right-0 z-20 bg-slate-50 text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center py-8 text-slate-500">
                  No unbilled stock records found
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((item: any) => (
                <React.Fragment key={item.id}>
                  <TableRow className="hover:bg-slate-50">
                    <TableCell className="sticky left-0 z-10 bg-white">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <Package className="h-4 w-4 text-slate-400" />
                          <span className="font-medium">{item.products?.name}</span>
                        </div>
                        <p className="text-sm text-slate-500">{item.products?.category}</p>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="space-y-1">
                        {item.supplier && (
                          <div className="flex items-center gap-1">
                            <User className="h-3 w-3 text-slate-400" />
                            <span className="text-sm font-medium">{item.supplier}</span>
                          </div>
                        )}
                        {item.customer_name && (
                          <div>
                            <p className="text-sm font-medium text-blue-700">{item.customer_name}</p>
                            {item.customer_mobile && (
                              <p className="text-xs text-slate-500">{item.customer_mobile}</p>
                            )}
                          </div>
                        )}
                        {!item.supplier && !item.customer_name && <span className="text-slate-400">N/A</span>}
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="font-semibold">{item.quantity}</span>
                      <span className="text-slate-500 ml-1">{item.products?.unit}</span>
                    </TableCell>
                    <TableCell>
                      <span className="font-medium">{formatINR(item.cost_price)}</span>
                    </TableCell>
                    <TableCell>
                      <div className="space-y-0.5">
                        <p className="font-semibold text-green-900">{formatINR(item.total_value)}</p>
                        {item.pv_total && (
                          <p className="text-xs text-slate-500">PV: ₹{item.pv_total}</p>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1 text-sm">
                        <Calendar className="h-3 w-3 text-slate-400" />
                        {format(new Date(item.received_date), "MMM dd, yyyy")}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge className={getStatusColor(item.status)} variant="secondary">
                        {item.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="sticky right-0 z-10 bg-white">
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setExpandedRow(expandedRow === item.id ? null : item.id)}
                          className="h-8 w-8 p-0"
                          title="View Details"
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                        {item.status === "pending" && (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleStatusUpdate(item.id, "billed")}
                              disabled={loading === item.id}
                              className="gap-2 border-green-200 text-green-700 hover:bg-green-50 hover:text-green-800 hover:border-green-300"
                            >
                              <Check className="h-4 w-4" />
                              Billed
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleStatusUpdate(item.id, "cancelled")}
                              disabled={loading === item.id}
                              className="gap-2 border-red-200 text-red-700 hover:bg-red-50 hover:text-red-800 hover:border-red-300"
                            >
                              <X className="h-4 w-4" />
                              Cancel
                            </Button>
                          </>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                  {expandedRow === item.id && (
                    <TableRow className="bg-slate-50">
                      <TableCell colSpan={8}>
                        <div className="p-4 space-y-3">
                          <h4 className="font-semibold text-sm text-slate-900">Additional Details</h4>
                          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                            <div>
                              <p className="text-slate-500">Cost Price</p>
                              <p className="font-medium">{formatINR(item.cost_price)}</p>
                            </div>
                            <div>
                              <p className="text-slate-500">Total Quantity</p>
                              <p className="font-medium">{item.quantity} {item.products?.unit}</p>
                            </div>
                            {item.pv_total && (
                              <div>
                                <p className="text-slate-500">Total PV</p>
                                <p className="font-medium">₹{item.pv_total}</p>
                              </div>
                            )}
                            <div>
                              <p className="text-slate-500">Created</p>
                              <p className="font-medium">{format(new Date(item.created_at), "MMM dd, yyyy HH:mm")}</p>
                            </div>
                          </div>
                          {item.notes && (
                            <div>
                              <p className="text-slate-500 text-sm">Notes</p>
                              <p className="text-sm bg-white p-2 rounded border">{item.notes}</p>
                            </div>
                          )}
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
    </div>
  )
}
