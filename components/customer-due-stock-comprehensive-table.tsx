"use client"

import React, { useState, useMemo } from "react"
import { useRouter } from "next/navigation"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { ChevronDown, ChevronRight, Eye, Truck, Search, Package, AlertCircle } from "lucide-react"
import { formatINR } from "@/lib/currency"
import { supabase } from "@/lib/supabase/client"
import { toast } from "sonner"
import { format } from "date-fns"

interface CustomerDueProduct {
  id: string
  product_id: string
  product_name: string
  quantity_due: number
  quantity_delivered: number
  unit_price: number
  delivery_status: "pending" | "delivered" | "partial" | "canceled"
}

interface CustomerDueStockRecord {
  id: string
  customer_id: string
  customer_name: string
  customer_mobile?: string
  invoice_number?: string
  total_quantity: number
  total_value: number
  remaining_quantity: number
  remaining_value: number
  fulfilled_quantity: number
  fulfilled_value: number
  status: "pending" | "pending_allocation" | "partially_fulfilled" | "fully_fulfilled"
  reason: string
  entry_mode: string
  expected_delivery_date?: string
  notes?: string
  locked_for_audit: boolean
  created_at: string
  customer_due_products: CustomerDueProduct[]
}

interface Props {
  data: CustomerDueStockRecord[]
  isManager?: boolean
}

export function CustomerDueStockComprehensiveTable({ data, isManager = false }: Props) {
  const router = useRouter()
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set())
  const [selectedRecord, setSelectedRecord] = useState<CustomerDueStockRecord | null>(null)
  const [isDeliveryDialogOpen, setIsDeliveryDialogOpen] = useState(false)
  const [deliveryUpdates, setDeliveryUpdates] = useState<Record<string, { status: string; quantity: string }>>({})
  const [isUpdating, setIsUpdating] = useState(false)

  // Toggle row expansion
  const toggleRowExpansion = (id: string) => {
    setExpandedRows(prev => {
      const newSet = new Set(prev)
      if (newSet.has(id)) {
        newSet.delete(id)
      } else {
        newSet.add(id)
      }
      return newSet
    })
  }

  // Filter records
  const filteredData = useMemo(() => {
    const term = search.toLowerCase()
    return data.filter(record => {
      const matchesSearch =
        (record.customer_name?.toLowerCase() || "").includes(term) ||
        (record.customer_mobile?.toLowerCase() || "").includes(term) ||
        (record.invoice_number?.toLowerCase() || "").includes(term)

      const matchesStatus = statusFilter === "all" || record.status === statusFilter

      return matchesSearch && matchesStatus
    })
  }, [data, search, statusFilter])

  // Calculate summary stats
  const stats = useMemo(() => {
    return {
      totalRecords: filteredData.length,
      totalValue: filteredData.reduce((sum, r) => sum + r.total_value, 0),
      fulfilledValue: filteredData.reduce((sum, r) => sum + r.fulfilled_value, 0),
      remainingValue: filteredData.reduce((sum, r) => sum + r.remaining_value, 0),
      pendingCount: filteredData.filter(r => r.status === "pending" || r.status === "pending_allocation").length,
    }
  }, [filteredData])

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "pending":
        return <Badge className="bg-amber-100 text-amber-800">Pending</Badge>
      case "pending_allocation":
        return <Badge className="bg-orange-100 text-orange-800">Needs Allocation</Badge>
      case "partially_fulfilled":
        return <Badge className="bg-blue-100 text-blue-800">Partial</Badge>
      case "fully_fulfilled":
        return <Badge className="bg-green-100 text-green-800">Fulfilled</Badge>
      default:
        return <Badge variant="outline">{status}</Badge>
    }
  }

  const getReasonLabel = (reason: string) => {
    const labels: Record<string, string> = {
      zero_stock: "Zero Stock",
      dynamic_order: "Dynamic Order",
      billing_adjustment: "Billing Adjustment",
    }
    return labels[reason] || reason
  }

  const getDeliveryBadge = (status: string) => {
    switch (status) {
      case "pending":
        return <Badge className="bg-amber-100 text-amber-800">Pending</Badge>
      case "partial":
        return <Badge className="bg-blue-100 text-blue-800">Partial</Badge>
      case "delivered":
        return <Badge className="bg-green-100 text-green-800">Delivered</Badge>
      case "canceled":
        return <Badge className="bg-red-100 text-red-800">Canceled</Badge>
      default:
        return <Badge variant="outline">{status}</Badge>
    }
  }

  const handleOpenDeliveryDialog = (record: CustomerDueStockRecord) => {
    setSelectedRecord(record)
    const initial: Record<string, { status: string; quantity: string }> = {}
    record.customer_due_products?.forEach(p => {
      initial[p.id] = {
        status: p.delivery_status || "pending",
        quantity: String(p.quantity_delivered || 0)
      }
    })
    setDeliveryUpdates(initial)
    setIsDeliveryDialogOpen(true)
  }

  const handleUpdateDelivery = async () => {
    if (!selectedRecord) return
    setIsUpdating(true)

    try {
      // Update each product's delivery status
      await Promise.all(
        selectedRecord.customer_due_products.map(p => {
          const update = deliveryUpdates[p.id] || { status: "pending", quantity: "0" }
          return supabase
            .from("customer_due_products")
            .update({
              delivery_status: update.status,
              quantity_delivered: parseFloat(update.quantity) || 0,
            })
            .eq("id", p.id)
        })
      )

      // Recalculate header totals based on all products
      const totalDelivered = selectedRecord.customer_due_products.reduce((sum, p) => {
        const delivered = parseFloat(deliveryUpdates[p.id]?.quantity || "0") || 0
        return sum + delivered * p.unit_price
      }, 0)

      const newStatus = selectedRecord.customer_due_products.every(p => 
        deliveryUpdates[p.id]?.status === "delivered" || deliveryUpdates[p.id]?.status === "canceled"
      ) ? "fully_fulfilled" : "partially_fulfilled"

      const { error } = await supabase
        .from("customer_due_stock")
        .update({
          fulfilled_value: totalDelivered,
          fulfilled_quantity: selectedRecord.customer_due_products.reduce((sum, p) => {
            return sum + (parseFloat(deliveryUpdates[p.id]?.quantity || "0") || 0)
          }, 0),
          remaining_value: Math.max(0, selectedRecord.total_value - totalDelivered),
          remaining_quantity: Math.max(0, selectedRecord.total_quantity - selectedRecord.customer_due_products.reduce((sum, p) => {
            return sum + (parseFloat(deliveryUpdates[p.id]?.quantity || "0") || 0)
          }, 0)),
          status: newStatus,
          updated_at: new Date().toISOString(),
        })
        .eq("id", selectedRecord.id)

      if (error) throw error

      toast.success("Delivery updated successfully")
      setIsDeliveryDialogOpen(false)
      router.refresh()
    } catch (err: any) {
      toast.error(err.message || "Failed to update delivery")
    } finally {
      setIsUpdating(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Total Entries</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{stats.totalRecords}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Total Value</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-blue-600">{formatINR(stats.totalValue)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Fulfilled</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-green-600">{formatINR(stats.fulfilledValue)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Remaining</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-amber-600">{formatINR(stats.remainingValue)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Pending</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-orange-600">{stats.pendingCount}</p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            placeholder="Search by customer, mobile, or invoice..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="pending_allocation">Needs Allocation</SelectItem>
            <SelectItem value="partially_fulfilled">Partially Fulfilled</SelectItem>
            <SelectItem value="fully_fulfilled">Fully Fulfilled</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <div className="border rounded-lg overflow-auto max-h-[600px] w-full">
        <Table className="relative">
          <TableHeader className="sticky top-0 z-10 bg-white">
            <TableRow className="bg-slate-50">
              <TableHead className="w-10 sticky top-0 bg-slate-50"></TableHead>
              <TableHead className="sticky top-0 bg-slate-50 w-[200px]">Customer</TableHead>
              <TableHead className="sticky top-0 bg-slate-50 w-[120px]">Invoice</TableHead>
              <TableHead className="text-right sticky top-0 bg-slate-50 w-[90px]">Due Qty</TableHead>
              <TableHead className="text-right sticky top-0 bg-slate-50 w-[120px]">Due Value</TableHead>
              <TableHead className="text-right sticky top-0 bg-slate-50 w-[140px]">Remaining</TableHead>
              <TableHead className="sticky top-0 bg-slate-50 w-[120px]">Status</TableHead>
              <TableHead className="text-right sticky top-0 bg-slate-50">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredData.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center py-8 text-slate-500">
                  No customer due stock entries found
                </TableCell>
              </TableRow>
            ) : (
              filteredData.map((record) => (
                <React.Fragment key={record.id}>
                  <TableRow className={`hover:bg-slate-50 ${record.locked_for_audit ? "bg-slate-50" : ""}`}>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 w-8 p-0"
                        onClick={() => toggleRowExpansion(record.id)}
                      >
                        {expandedRows.has(record.id) ? (
                          <ChevronDown className="h-4 w-4" />
                        ) : (
                          <ChevronRight className="h-4 w-4" />
                        )}
                      </Button>
                    </TableCell>
                    <TableCell>
                      <div>
                        <p className="font-medium">{record.customer_name}</p>
                        <p className="text-xs text-slate-500">{record.customer_mobile || "N/A"}</p>
                      </div>
                    </TableCell>
                    <TableCell>
                      <p className="text-sm">{record.invoice_number || "-"}</p>
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      {record.total_quantity}
                    </TableCell>
                    <TableCell className="text-right">
                      {formatINR(record.total_value)}
                    </TableCell>
                    <TableCell className="text-right">
                      <div>
                        <p className="font-medium text-amber-600">{record.remaining_quantity}</p>
                        <p className="text-xs text-slate-500">{formatINR(record.remaining_value)}</p>
                      </div>
                    </TableCell>
                    <TableCell>
                      {getStatusBadge(record.status)}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex gap-2 justify-end">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleOpenDeliveryDialog(record)}
                          disabled={record.locked_for_audit}
                          className="gap-1"
                          title="Update delivery status"
                        >
                          <Truck className="h-4 w-4" />
                          Deliver
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>

                  {/* Expanded Product Details */}
                  {expandedRows.has(record.id) && (
                    <TableRow className="bg-slate-50">
                      <TableCell colSpan={8}>
                        <div className="p-6">
                          <h4 className="font-semibold mb-4 flex items-center gap-2">
                            <Package className="h-4 w-4" />
                            Items ({record.customer_due_products?.length || 0})
                          </h4>
                          <div className="space-y-3">
                            {record.customer_due_products?.map((product, idx) => (
                              <div
                                key={idx}
                                className="p-3 bg-white border rounded-lg grid grid-cols-2 md:grid-cols-6 gap-4"
                              >
                                <div className="md:col-span-2">
                                  <p className="text-xs text-slate-600">Product</p>
                                  <p className="font-medium">{product.product_name}</p>
                                </div>
                                <div>
                                  <p className="text-xs text-slate-600">Due Qty</p>
                                  <p className="font-medium">{product.quantity_due}</p>
                                </div>
                                <div>
                                  <p className="text-xs text-slate-600">Delivered</p>
                                  <p className="font-medium text-green-600">{product.quantity_delivered}</p>
                                </div>
                                <div>
                                  <p className="text-xs text-slate-600">Unit Price</p>
                                  <p className="font-medium">{formatINR(product.unit_price)}</p>
                                </div>
                                <div>
                                  <p className="text-xs text-slate-600">Status</p>
                                  {getDeliveryBadge(product.delivery_status)}
                                </div>
                              </div>
                            ))}
                          </div>
                          {record.notes && (
                            <div className="mt-4 p-3 bg-white border rounded-lg">
                              <p className="text-xs text-slate-600">Notes</p>
                              <p className="text-sm">{record.notes}</p>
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

      {/* Delivery Update Dialog */}
      <Dialog open={isDeliveryDialogOpen} onOpenChange={setIsDeliveryDialogOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Update Delivery Status</DialogTitle>
          </DialogHeader>

          {selectedRecord && (
            <div className="space-y-4">
              <div className="p-3 bg-slate-50 rounded-lg">
                <p className="text-sm text-slate-600">Customer</p>
                <p className="font-medium">{selectedRecord.customer_name}</p>
                <p className="text-sm text-slate-500">{selectedRecord.invoice_number || "N/A"}</p>
              </div>

              <div className="space-y-3">
                {selectedRecord.customer_due_products.map(p => (
                  <div key={p.id} className="p-3 bg-white border rounded-lg grid grid-cols-1 md:grid-cols-5 gap-4 items-end">
                    <div className="md:col-span-2">
                      <p className="text-xs text-slate-600">Product</p>
                      <p className="font-medium">{p.product_name}</p>
                      <p className="text-xs text-slate-500">Due: {p.quantity_due}</p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-600 mb-1">Delivered Qty</p>
                      <Input
                        type="number"
                        min={0}
                        max={p.quantity_due}
                        step="1"
                        value={deliveryUpdates[p.id]?.quantity || "0"}
                        onChange={(e) => setDeliveryUpdates({
                          ...deliveryUpdates,
                          [p.id]: { ...deliveryUpdates[p.id], quantity: e.target.value }
                        })}
                        disabled={deliveryUpdates[p.id]?.status === "delivered" || deliveryUpdates[p.id]?.status === "canceled"}
                      />
                    </div>
                    <div>
                      <p className="text-xs text-slate-600 mb-1">Status</p>
                      <Select
                        value={deliveryUpdates[p.id]?.status || "pending"}
                        onValueChange={(value) => {
                          const newQuantity = value === "delivered" ? String(p.quantity_due) : 
                                            value === "canceled" ? "0" :
                                            deliveryUpdates[p.id]?.quantity || "0"
                          setDeliveryUpdates({
                            ...deliveryUpdates,
                            [p.id]: { ...deliveryUpdates[p.id], status: value, quantity: newQuantity }
                          })
                        }}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="pending">Pending</SelectItem>
                          <SelectItem value="partial">Partial</SelectItem>
                          <SelectItem value="delivered">Delivered</SelectItem>
                          <SelectItem value="canceled">Canceled</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <p className="text-xs text-slate-600">Value</p>
                      <p className="font-medium">
                        {formatINR((parseFloat(deliveryUpdates[p.id]?.quantity || "0") || 0) * p.unit_price)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              <DialogFooter>
                <Button variant="outline" onClick={() => setIsDeliveryDialogOpen(false)}>
                  Cancel
                </Button>
                <Button onClick={handleUpdateDelivery} disabled={isUpdating}>
                  {isUpdating ? "Updating..." : "Update Delivery"}
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
