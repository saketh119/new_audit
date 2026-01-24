"use client"

import React, { useState, useMemo, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import {
  ChevronDown, ChevronRight, Eye, Truck, Search, Package,
  AlertCircle, History, User, CheckCircle2, Clock, FileText,
  Hash, Calendar, Phone, PackagePlus, Trash2
} from "lucide-react"
import { formatINR } from "@/lib/currency"
import { supabase } from "@/lib/supabase/client"
import { toast } from "sonner"
import { format } from "date-fns"
import { ProductAllocationDialog } from "@/components/product-allocation-dialog"

interface CustomerDueProduct {
  id: string
  product_id: string
  product_name: string
  product_code?: string
  quantity_due: number
  quantity_fulfilled: number
  quantity_remaining: number
  unit_price: number
  total_value: number
  fulfillment_status: "pending" | "partially_fulfilled" | "fully_fulfilled"
}

interface DeliveryHistoryItem {
  fulfillment_id: string
  product_name: string
  quantity_delivered: number
  value_delivered: number
  fulfillment_date: string
  delivery_time?: string
  delivery_person_name?: string
  delivery_person_relation?: string
  delivery_method: "manual" | "otp"
  otp_verified: boolean
  delivery_note?: string
  delivery_recorded_at: string
}

interface CustomerDueStockRecord {
  id: string
  record_number: string
  customer_id: string
  customer_name: string
  customer_mobile?: string
  invoice_number?: string
  invoice_date?: string
  invoice_amount?: number
  entry_mode: "product_wise" | "invoice_level"
  total_quantity: number
  total_value: number
  remaining_quantity: number
  remaining_value: number
  fulfilled_quantity: number
  fulfilled_value: number
  status: "pending" | "pending_allocation" | "partially_fulfilled" | "fully_fulfilled"
  reason: "zero_stock" | "dynamic_order" | "billing_adjustment"
  expected_delivery_date?: string
  notes?: string
  locked_for_audit: boolean
  created_at: string
  updated_at: string
  customer_due_products: CustomerDueProduct[]
}

interface CustomerHistory {
  customer_id: string
  customer_name: string
  customer_mobile?: string
  pending_records: number
  pending_quantity: number
  pending_value: number
  delivered_records: number
  total_delivered_quantity: number
  total_delivered_value: number
  total_records: number
  total_quantity: number
  total_value: number
  last_due_created?: string
  last_fulfilled_date?: string
}

interface Props {
  data: CustomerDueStockRecord[]
  isManager?: boolean
  highlightId?: string
}

export function DueStockCustomersRecordsPage({ data, isManager = false, highlightId }: Props) {
  const router = useRouter()
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set())

  // Delivery Dialog
  const [selectedRecord, setSelectedRecord] = useState<CustomerDueStockRecord | null>(null)
  const [isDeliveryDialogOpen, setIsDeliveryDialogOpen] = useState(false)
  const [deliveryUpdates, setDeliveryUpdates] = useState<Record<string, {
    quantity: string
    delivery_person_name: string
    delivery_person_relation: string
    delivery_note: string
  }>>({})
  const [deliveryMethod, setDeliveryMethod] = useState<"manual" | "otp">("manual")
  const [otpValue, setOtpValue] = useState("")
  const [isUpdating, setIsUpdating] = useState(false)

  // Customer History Dialog
  const [selectedCustomerHistory, setSelectedCustomerHistory] = useState<CustomerHistory | null>(null)
  const [isHistoryDialogOpen, setIsHistoryDialogOpen] = useState(false)
  const [deliveryHistory, setDeliveryHistory] = useState<DeliveryHistoryItem[]>([])
  const [loadingHistory, setLoadingHistory] = useState(false)

  // Product Allocation Dialog
  const [isAllocationDialogOpen, setIsAllocationDialogOpen] = useState(false)
  const [recordForAllocation, setRecordForAllocation] = useState<CustomerDueStockRecord | null>(null)

  // Delete Dialog
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const [recordToDelete, setRecordToDelete] = useState<CustomerDueStockRecord | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  // Highlight & auto-scroll to a specific record
  useEffect(() => {
    if (!highlightId) return
    setExpandedRows(prev => new Set(prev).add(highlightId))

    const el = document.getElementById(`due-record-${highlightId}`)
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" })
      el.classList.add("ring-2", "ring-amber-400", "bg-amber-50")
      const timeout = setTimeout(() => {
        el.classList.remove("ring-2", "ring-amber-400", "bg-amber-50")
      }, 3000)
      return () => clearTimeout(timeout)
    }
  }, [highlightId])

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
        (record.invoice_number?.toLowerCase() || "").includes(term) ||
        (record.record_number?.toLowerCase() || "").includes(term)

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
      partialCount: filteredData.filter(r => r.status === "partially_fulfilled").length,
      fulfilledCount: filteredData.filter(r => r.status === "fully_fulfilled").length,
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

  const handleOpenDeliveryDialog = (record: CustomerDueStockRecord) => {
    setSelectedRecord(record)
    const initial: Record<string, {
      quantity: string
      delivery_person_name: string
      delivery_person_relation: string
      delivery_note: string
    }> = {}

    record.customer_due_products?.forEach(p => {
      initial[p.id] = {
        quantity: String(p.quantity_remaining || 0),
        delivery_person_name: "",
        delivery_person_relation: "",
        delivery_note: ""
      }
    })

    setDeliveryUpdates(initial)
    setDeliveryMethod("manual")
    setOtpValue("")
    setIsDeliveryDialogOpen(true)
  }

  const handleViewCustomerHistory = async (record: CustomerDueStockRecord) => {
    if (!record.customer_id) {
      toast.error("Customer ID not available")
      return
    }

    setLoadingHistory(true)

    try {
      // Fetch customer history summary
      const { data: historyData, error: historyError } = await supabase
        .from("customer_due_history")
        .select("*")
        .eq("customer_id", record.customer_id)
        .single()

      if (historyError) throw historyError

      setSelectedCustomerHistory(historyData)

      // Fetch delivery history
      const { data: deliveries, error: deliveryError } = await supabase
        .rpc("get_customer_delivery_history", {
          p_customer_id: record.customer_id
        })

      if (deliveryError) {
        console.warn("Could not fetch delivery history:", deliveryError)
        setDeliveryHistory([])
      } else {
        setDeliveryHistory(deliveries || [])
      }

      setIsHistoryDialogOpen(true)
    } catch (err: any) {
      toast.error(err.message || "Failed to load customer history")
    } finally {
      setLoadingHistory(false)
    }
  }

  const handleDeleteRecord = async () => {
    if (!recordToDelete) return

    setIsDeleting(true)

    try {
      // Delete the record (products will be cascade deleted)
      const { error } = await supabase
        .from("customer_due_stock")
        .delete()
        .eq("id", recordToDelete.id)

      if (error) throw error

      toast.success("Record deleted successfully")
      setIsDeleteDialogOpen(false)
      setRecordToDelete(null)
      router.refresh()
    } catch (err: any) {
      toast.error(err.message || "Failed to delete record")
    } finally {
      setIsDeleting(false)
    }
  }

  const handleUpdateDelivery = async () => {
    if (!selectedRecord) return

    // Validate delivery method
    if (deliveryMethod === "otp" && !otpValue) {
      toast.error("Please enter OTP to verify delivery")
      return
    }

    setIsUpdating(true)

    try {
      const fulfillments: any[] = []

      // Create fulfillment records for each product with quantity > 0
      for (const product of selectedRecord.customer_due_products) {
        const update = deliveryUpdates[product.id]
        const deliveredQty = parseFloat(update?.quantity || "0")

        if (deliveredQty > 0) {
          if (deliveredQty > product.quantity_remaining) {
            throw new Error(`Quantity for ${product.product_name} exceeds remaining amount`)
          }

          fulfillments.push({
            due_stock_id: selectedRecord.id,
            due_product_id: product.id,
            quantity_delivered: deliveredQty,
            value_delivered: deliveredQty * product.unit_price,
            fulfillment_date: new Date().toISOString().split('T')[0],
            delivery_time: new Date().toTimeString().split(' ')[0],
            delivery_person_name: update.delivery_person_name || null,
            delivery_person_relation: update.delivery_person_relation || null,
            delivery_method: deliveryMethod,
            otp_required: deliveryMethod === "otp",
            otp_verified: deliveryMethod === "otp",
            otp_value: deliveryMethod === "otp" ? otpValue : null,
            delivery_note: update.delivery_note || null,
            received_by: update.delivery_person_name || "Customer",
          })

          // Update product fulfillment
          const newFulfilled = product.quantity_fulfilled + deliveredQty
          const { error: productError } = await supabase
            .from("customer_due_products")
            .update({
              quantity_fulfilled: newFulfilled,
              fulfillment_status: newFulfilled >= product.quantity_due ? "fully_fulfilled" : "partially_fulfilled",
              updated_at: new Date().toISOString(),
            })
            .eq("id", product.id)

          if (productError) throw productError
        }
      }

      if (fulfillments.length === 0) {
        toast.error("Please specify quantity for at least one product")
        setIsUpdating(false)
        return
      }

      // Insert fulfillment records
      const { error: fulfillmentError } = await supabase
        .from("customer_due_fulfillments")
        .insert(fulfillments)

      if (fulfillmentError) throw fulfillmentError

      // Recalculate header totals
      const { data: products, error: productsError } = await supabase
        .from("customer_due_products")
        .select("quantity_fulfilled, quantity_due, unit_price, fulfillment_status")
        .eq("due_stock_id", selectedRecord.id)

      if (productsError) throw productsError

      const totalDueQty = products.reduce((sum, p) => sum + p.quantity_due, 0)
      const totalDueValue = products.reduce((sum, p) => sum + (p.quantity_due * p.unit_price), 0)
      const totalFulfilledQty = products.reduce((sum, p) => sum + p.quantity_fulfilled, 0)
      const totalFulfilledValue = products.reduce((sum, p) => sum + (p.quantity_fulfilled * p.unit_price), 0)

      // Calculate remaining values
      const totalRemainingQty = totalDueQty - totalFulfilledQty
      const totalRemainingValue = totalDueValue - totalFulfilledValue

      const allFulfilled = products.every(p => p.fulfillment_status === "fully_fulfilled")
      const anyFulfilled = products.some(p => p.quantity_fulfilled > 0)

      let newStatus: string = "pending"
      if (allFulfilled) {
        newStatus = "fully_fulfilled"
      } else if (anyFulfilled) {
        newStatus = "partially_fulfilled"
      }

      // Update header with all calculated values
      const { error: headerError } = await supabase
        .from("customer_due_stock")
        .update({
          total_quantity: totalDueQty,
          total_value: totalDueValue,
          fulfilled_quantity: totalFulfilledQty,
          fulfilled_value: totalFulfilledValue,
          remaining_quantity: totalRemainingQty,
          remaining_value: totalRemainingValue,
          status: newStatus,
          fulfilled_date: allFulfilled ? new Date().toISOString().split('T')[0] : null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", selectedRecord.id)

      if (headerError) throw headerError

      toast.success("Delivery confirmed successfully")
      setIsDeliveryDialogOpen(false)
      router.refresh()
    } catch (err: any) {
      toast.error(err.message || "Failed to confirm delivery")
    } finally {
      setIsUpdating(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Due Stock to Customers</h1>
        <p className="text-slate-600 mt-1">
          Track stock owed to customers from store (Due from Store / Dynamic Orders / Billing Adjustments)
        </p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-6 gap-4">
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
            <p className="text-xs text-slate-500 mt-1">{stats.fulfilledCount} records</p>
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
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Partial</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-blue-600">{stats.partialCount}</p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            placeholder="Search by customer, mobile, invoice, or record number..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-56">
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
              <TableHead className="sticky top-0 bg-slate-50 w-[140px]">Record No.</TableHead>
              <TableHead className="sticky top-0 bg-slate-50 w-[200px]">Customer</TableHead>
              <TableHead className="sticky top-0 bg-slate-50 w-[120px]">Invoice</TableHead>
              <TableHead className="text-right sticky top-0 bg-slate-50 w-[90px]">Due Qty</TableHead>
              <TableHead className="text-right sticky top-0 bg-slate-50 w-[120px]">Due Value</TableHead>
              <TableHead className="text-right sticky top-0 bg-slate-50 w-[140px]">Remaining</TableHead>
              <TableHead className="sticky top-0 bg-slate-50 w-[120px]">Status</TableHead>
              <TableHead className="text-right sticky top-0 bg-slate-50 w-[200px]">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredData.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} className="text-center py-8 text-slate-500">
                  No customer due stock entries found
                </TableCell>
              </TableRow>
            ) : (
              filteredData.map((record) => (
                <React.Fragment key={record.id}>
                  <TableRow
                    id={`due-record-${record.id}`}
                    className={`hover:bg-slate-50 ${record.locked_for_audit ? "bg-slate-50" : ""} ${highlightId === record.id ? "ring-2 ring-amber-300 bg-amber-100 border-l-4 border-amber-400 animate-[highlightFade_1.5s]" : ""}`}
                  >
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
                      <div className="flex items-center gap-1.5">
                        <Hash className="h-3.5 w-3.5 text-slate-400" />
                        <p className="font-mono text-sm font-medium">{record.record_number}</p>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div>
                        <p className="font-medium">{record.customer_name}</p>
                        {record.customer_mobile && (
                          <div className="flex items-center gap-1 text-xs text-slate-500">
                            <Phone className="h-3 w-3" />
                            {record.customer_mobile}
                          </div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      {record.invoice_number ? (
                        <div className="flex items-center gap-1">
                          <FileText className="h-3.5 w-3.5 text-slate-400" />
                          <p className="text-sm">{record.invoice_number}</p>
                        </div>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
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
                        {record.status === "pending_allocation" && (
                          <Button
                            variant="default"
                            size="sm"
                            onClick={() => {
                              setRecordForAllocation(record)
                              setIsAllocationDialogOpen(true)
                            }}
                            disabled={record.locked_for_audit}
                            className="gap-1 bg-blue-600 hover:bg-blue-700"
                            title="Add products to invoice"
                          >
                            <PackagePlus className="h-4 w-4" />
                            Add Products
                          </Button>
                        )}
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleViewCustomerHistory(record)}
                          disabled={!record.customer_id || loadingHistory}
                          className="gap-1"
                          title="View customer history"
                        >
                          <History className="h-4 w-4" />
                          History
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleOpenDeliveryDialog(record)}
                          disabled={record.locked_for_audit || record.status === "fully_fulfilled" || record.status === "pending_allocation"}
                          className="gap-1"
                          title="Confirm delivery"
                        >
                          <Truck className="h-4 w-4" />
                          Deliver
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setRecordToDelete(record)
                            setIsDeleteDialogOpen(true)
                          }}
                          disabled={record.locked_for_audit}
                          className="gap-1 text-red-600 hover:text-red-700 hover:bg-red-50"
                          title="Delete record"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>

                  {/* Expanded Product Details */}
                  {expandedRows.has(record.id) && (
                    <TableRow className="bg-slate-50">
                      <TableCell colSpan={9}>
                        <div className="p-6">
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                            <div className="bg-white p-3 rounded-lg border">
                              <p className="text-xs text-slate-600 mb-1">Entry Mode</p>
                              <p className="font-medium">{record.entry_mode === "product_wise" ? "Product-Wise" : "Invoice-Level"}</p>
                            </div>
                            <div className="bg-white p-3 rounded-lg border">
                              <p className="text-xs text-slate-600 mb-1">Reason</p>
                              <p className="font-medium">{getReasonLabel(record.reason)}</p>
                            </div>
                            <div className="bg-white p-3 rounded-lg border">
                              <p className="text-xs text-slate-600 mb-1">Created</p>
                              <p className="font-medium">{format(new Date(record.created_at), "PPP")}</p>
                            </div>
                          </div>

                          <h4 className="font-semibold mb-4 flex items-center gap-2">
                            <Package className="h-4 w-4" />
                            Products ({record.customer_due_products?.length || 0})
                          </h4>
                          <div className="space-y-3">
                            {record.customer_due_products?.length > 0 ? (
                              record.customer_due_products.map((product, idx) => (
                                <div
                                  key={idx}
                                  className="p-3 bg-white border rounded-lg grid grid-cols-2 md:grid-cols-6 gap-4"
                                >
                                  <div className="md:col-span-2">
                                    <p className="text-xs text-slate-600">Product</p>
                                    <p className="font-medium">{product.product_name}</p>
                                    {product.product_code && (
                                      <p className="text-xs text-slate-500">{product.product_code}</p>
                                    )}
                                  </div>
                                  <div>
                                    <p className="text-xs text-slate-600">Due Qty</p>
                                    <p className="font-medium">{product.quantity_due}</p>
                                  </div>
                                  <div>
                                    <p className="text-xs text-slate-600">Fulfilled</p>
                                    <p className="font-medium text-green-600">{product.quantity_fulfilled}</p>
                                  </div>
                                  <div>
                                    <p className="text-xs text-slate-600">Remaining</p>
                                    <p className="font-medium text-amber-600">{product.quantity_remaining}</p>
                                  </div>
                                  <div>
                                    <p className="text-xs text-slate-600">Unit Price</p>
                                    <p className="font-medium">{formatINR(product.unit_price)}</p>
                                  </div>
                                </div>
                              ))
                            ) : (
                              <div className="p-6 bg-white border rounded-lg text-center">
                                <AlertCircle className="h-8 w-8 text-orange-500 mx-auto mb-2" />
                                <p className="text-sm text-slate-600">No products allocated yet</p>
                                <p className="text-xs text-slate-500 mt-1">
                                  Invoice-level entry - products need to be allocated
                                </p>
                              </div>
                            )}
                          </div>
                          {record.notes && (
                            <div className="mt-4 p-3 bg-white border rounded-lg">
                              <p className="text-xs text-slate-600 mb-1">Notes</p>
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

      {/* Delivery Confirmation Dialog */}
      <Dialog open={isDeliveryDialogOpen} onOpenChange={setIsDeliveryDialogOpen}>
        <DialogContent className="sm:max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Confirm Product Delivery</DialogTitle>
            <DialogDescription>
              Record delivery details for products being handed over to customer
            </DialogDescription>
          </DialogHeader>

          {selectedRecord && (
            <div className="space-y-6">
              {/* Customer & Record Info */}
              <div className="p-4 bg-slate-50 rounded-lg space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-slate-600">Customer</p>
                    <p className="font-semibold text-lg">{selectedRecord.customer_name}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-slate-600">Record Number</p>
                    <p className="font-mono font-medium">{selectedRecord.record_number}</p>
                  </div>
                </div>
                {selectedRecord.invoice_number && (
                  <div>
                    <p className="text-sm text-slate-600">Invoice</p>
                    <p className="font-medium">{selectedRecord.invoice_number}</p>
                  </div>
                )}
              </div>

              {/* Delivery Method Selection */}
              <div className="space-y-2">
                <Label>Delivery Confirmation Method</Label>
                <RadioGroup value={deliveryMethod} onValueChange={(v) => setDeliveryMethod(v as "manual" | "otp")}>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="manual" id="manual" />
                    <Label htmlFor="manual" className="font-normal cursor-pointer">
                      Manual Confirmation (Store Staff)
                    </Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="otp" id="otp" />
                    <Label htmlFor="otp" className="font-normal cursor-pointer">
                      OTP Verification (Customer Mobile)
                    </Label>
                  </div>
                </RadioGroup>
              </div>

              {/* OTP Field */}
              {deliveryMethod === "otp" && (
                <div className="space-y-2">
                  <Label htmlFor="otp-value">Enter OTP</Label>
                  <Input
                    id="otp-value"
                    type="text"
                    maxLength={6}
                    placeholder="6-digit OTP"
                    value={otpValue}
                    onChange={(e) => setOtpValue(e.target.value.replace(/\D/g, ""))}
                    className="text-center text-lg tracking-widest font-mono"
                  />
                  <p className="text-xs text-slate-500">
                    OTP sent to {selectedRecord.customer_mobile || "customer mobile"}
                  </p>
                </div>
              )}

              {/* Products to Deliver */}
              <div className="space-y-3">
                <h4 className="font-semibold">Products to Deliver</h4>
                {selectedRecord.customer_due_products
                  .filter(p => p.quantity_remaining > 0)
                  .map(product => (
                    <div key={product.id} className="p-4 bg-white border rounded-lg space-y-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="font-medium">{product.product_name}</p>
                          <p className="text-sm text-slate-500">
                            Remaining: {product.quantity_remaining} | Unit Price: {formatINR(product.unit_price)}
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                          <Label htmlFor={`qty-${product.id}`}>Quantity Delivered</Label>
                          <Input
                            id={`qty-${product.id}`}
                            type="number"
                            min={0}
                            max={product.quantity_remaining}
                            step="1"
                            value={deliveryUpdates[product.id]?.quantity || "0"}
                            onChange={(e) => setDeliveryUpdates({
                              ...deliveryUpdates,
                              [product.id]: {
                                ...deliveryUpdates[product.id],
                                quantity: e.target.value
                              }
                            })}
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label>Value Delivered</Label>
                          <div className="h-10 px-3 py-2 border rounded-md bg-slate-50 flex items-center">
                            <span className="font-medium text-green-600">
                              {formatINR((parseFloat(deliveryUpdates[product.id]?.quantity || "0") || 0) * product.unit_price)}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                          <Label htmlFor={`person-${product.id}`}>Collected By (Name)</Label>
                          <div className="relative">
                            <User className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                            <Input
                              id={`person-${product.id}`}
                              placeholder="Person's name"
                              className="pl-10"
                              value={deliveryUpdates[product.id]?.delivery_person_name || ""}
                              onChange={(e) => setDeliveryUpdates({
                                ...deliveryUpdates,
                                [product.id]: {
                                  ...deliveryUpdates[product.id],
                                  delivery_person_name: e.target.value
                                }
                              })}
                            />
                          </div>
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor={`relation-${product.id}`}>Relation to Customer</Label>
                          <Select
                            value={deliveryUpdates[product.id]?.delivery_person_relation || ""}
                            onValueChange={(v) => setDeliveryUpdates({
                              ...deliveryUpdates,
                              [product.id]: {
                                ...deliveryUpdates[product.id],
                                delivery_person_relation: v
                              }
                            })}
                          >
                            <SelectTrigger>
                              <SelectValue placeholder="Select relation" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="self">Self (Customer)</SelectItem>
                              <SelectItem value="spouse">Spouse</SelectItem>
                              <SelectItem value="son">Son</SelectItem>
                              <SelectItem value="daughter">Daughter</SelectItem>
                              <SelectItem value="parent">Parent</SelectItem>
                              <SelectItem value="sibling">Sibling</SelectItem>
                              <SelectItem value="relative">Other Relative</SelectItem>
                              <SelectItem value="authorized">Authorized Person</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor={`note-${product.id}`}>Delivery Note (Optional)</Label>
                        <Textarea
                          id={`note-${product.id}`}
                          placeholder="Any additional notes about this delivery..."
                          rows={2}
                          value={deliveryUpdates[product.id]?.delivery_note || ""}
                          onChange={(e) => setDeliveryUpdates({
                            ...deliveryUpdates,
                            [product.id]: {
                              ...deliveryUpdates[product.id],
                              delivery_note: e.target.value
                            }
                          })}
                        />
                      </div>
                    </div>
                  ))}
              </div>

              <DialogFooter>
                <Button variant="outline" onClick={() => setIsDeliveryDialogOpen(false)}>
                  Cancel
                </Button>
                <Button onClick={handleUpdateDelivery} disabled={isUpdating} className="gap-2">
                  {isUpdating ? (
                    <>Processing...</>
                  ) : (
                    <>
                      <CheckCircle2 className="h-4 w-4" />
                      Confirm Delivery
                    </>
                  )}
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Customer History Dialog */}
      <Dialog open={isHistoryDialogOpen} onOpenChange={setIsHistoryDialogOpen}>
        <DialogContent className="sm:max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Customer Due Stock History</DialogTitle>
            <DialogDescription>
              Complete history of pending and delivered products
            </DialogDescription>
          </DialogHeader>

          {selectedCustomerHistory && (
            <div className="space-y-6">
              {/* Customer Summary */}
              <div className="p-4 bg-slate-50 rounded-lg">
                <h3 className="font-semibold text-lg mb-3">{selectedCustomerHistory.customer_name}</h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div>
                    <p className="text-xs text-slate-600">Total Records</p>
                    <p className="text-xl font-bold">{selectedCustomerHistory.total_records}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-600">Pending Products</p>
                    <p className="text-xl font-bold text-amber-600">{selectedCustomerHistory.pending_quantity}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-600">Delivered Products</p>
                    <p className="text-xl font-bold text-green-600">{selectedCustomerHistory.total_delivered_quantity}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-600">Pending Value</p>
                    <p className="text-xl font-bold text-amber-600">{formatINR(selectedCustomerHistory.pending_value)}</p>
                  </div>
                </div>
              </div>

              {/* Delivery History */}
              <div>
                <h4 className="font-semibold mb-3 flex items-center gap-2">
                  <History className="h-4 w-4" />
                  Delivery History ({deliveryHistory.length})
                </h4>
                {deliveryHistory.length > 0 ? (
                  <div className="space-y-3 max-h-96 overflow-y-auto">
                    {deliveryHistory.map((item, idx) => (
                      <div key={idx} className="p-3 bg-white border rounded-lg">
                        <div className="flex items-start justify-between mb-2">
                          <div>
                            <p className="font-medium">{item.product_name}</p>
                            <p className="text-sm text-slate-500">Qty: {item.quantity_delivered}</p>
                          </div>
                          <div className="text-right">
                            <p className="font-medium text-green-600">{formatINR(item.value_delivered)}</p>
                            <div className="flex items-center gap-1 text-xs text-slate-500 mt-1">
                              <Calendar className="h-3 w-3" />
                              {format(new Date(item.fulfillment_date), "PP")}
                              {item.delivery_time && ` ${item.delivery_time}`}
                            </div>
                          </div>
                        </div>
                        {item.delivery_person_name && (
                          <div className="flex items-center gap-2 text-sm text-slate-600 mt-2 pt-2 border-t">
                            <User className="h-3.5 w-3.5" />
                            <span>{item.delivery_person_name}</span>
                            {item.delivery_person_relation && (
                              <Badge variant="outline" className="text-xs">{item.delivery_person_relation}</Badge>
                            )}
                            {item.otp_verified && (
                              <Badge className="text-xs bg-green-100 text-green-800 ml-auto">OTP Verified</Badge>
                            )}
                          </div>
                        )}
                        {item.delivery_note && (
                          <p className="text-sm text-slate-600 mt-2 italic">{item.delivery_note}</p>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-6 bg-slate-50 rounded-lg text-center">
                    <Clock className="h-8 w-8 text-slate-400 mx-auto mb-2" />
                    <p className="text-sm text-slate-600">No delivery history yet</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Product Allocation Dialog */}
      {recordForAllocation && (
        <ProductAllocationDialog
          isOpen={isAllocationDialogOpen}
          onClose={() => {
            setIsAllocationDialogOpen(false)
            setRecordForAllocation(null)
          }}
          recordId={recordForAllocation.id}
          recordNumber={recordForAllocation.record_number}
          customerName={recordForAllocation.customer_name}
          invoiceAmount={recordForAllocation.invoice_amount || recordForAllocation.total_value}
          currentProducts={recordForAllocation.customer_due_products.map(p => ({
            product_id: p.product_id,
            product_name: p.product_name,
            product_code: p.product_code || "",
            quantity_due: p.quantity_due,
            unit_price: p.unit_price,
            total_value: p.total_value
          }))}
          onProductsAllocated={() => {
            router.refresh()
          }}
        />
      )}

      {/* Delete Confirmation Dialog */}
      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete Due Stock Record</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this record? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>

          {recordToDelete && (
            <div className="space-y-4">
              <div className="p-4 bg-red-50 border border-red-200 rounded-lg space-y-2">
                <div className="flex items-center gap-2">
                  <AlertCircle className="h-5 w-5 text-red-600" />
                  <p className="font-semibold text-red-900">Warning</p>
                </div>
                <p className="text-sm text-red-800">
                  Deleting this record will permanently remove:
                </p>
                <ul className="text-sm text-red-800 list-disc list-inside ml-4 space-y-1">
                  <li>Record #{recordToDelete.record_number}</li>
                  <li>Customer: {recordToDelete.customer_name}</li>
                  <li>All associated products ({recordToDelete.customer_due_products?.length || 0} items)</li>
                  <li>All delivery history</li>
                  <li>Total value: {formatINR(recordToDelete.total_value)}</li>
                </ul>
              </div>

              <div className="p-3 bg-slate-50 rounded-lg">
                <p className="text-xs text-slate-600 mb-1">Record Details</p>
                <div className="space-y-1 text-sm">
                  <p><span className="font-medium">Status:</span> {recordToDelete.status}</p>
                  <p><span className="font-medium">Remaining Qty:</span> {recordToDelete.remaining_quantity}</p>
                  <p><span className="font-medium">Remaining Value:</span> {formatINR(recordToDelete.remaining_value)}</p>
                </div>
              </div>
            </div>
          )}

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={() => {
                setIsDeleteDialogOpen(false)
                setRecordToDelete(null)
              }}
              disabled={isDeleting}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteRecord}
              disabled={isDeleting}
              className="gap-2"
            >
              {isDeleting ? (
                <>Deleting...</>
              ) : (
                <>
                  <Trash2 className="h-4 w-4" />
                  Delete Record
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
