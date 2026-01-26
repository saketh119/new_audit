"use client"

import React, { useState, useMemo } from "react"
import { useRouter } from "next/navigation"
import { supabase } from "@/lib/supabase/client"
import { formatINR } from "@/lib/currency"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Eye, Edit2, Check, X, Wallet, Package, User, Calendar, Search, Hash, Phone, IndianRupee } from "lucide-react"
import { toast } from "sonner"
import { format } from "date-fns"

interface Product {
  id: string
  product_name: string
  product_code?: string
  quantity_given: number
  quantity_sold: number
  quantity_returned: number
  unit_price: number
  unit_mrp?: number
}

interface UnbilledStockRecord {
  id: string
  reference_number: string
  customer_id: string
  customer_name: string
  customer_mobile: string
  given_date: string
  total_quantity: number
  total_bill_value: number
  advance_amount: number
  amount_paid: number
  remaining_due: number
  billing_status: string
  staff_name: string
  unbilled_stock_products: Product[]
  unbilled_stock_payments: Array<{
    id: string
    payment_mode: string
    amount: number
    payment_date: string
    payment_reference?: string
    notes?: string
  }>
}

interface Props {
  data: UnbilledStockRecord[]
}

export function UnbilledStockComprehensiveTable({ data }: Props) {
  const router = useRouter()
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [selectedRecord, setSelectedRecord] = useState<UnbilledStockRecord | null>(null)
  const [isViewSheetOpen, setIsViewSheetOpen] = useState(false)
  const [isUpdateDialogOpen, setIsUpdateDialogOpen] = useState(false)
  const [updateStatus, setUpdateStatus] = useState("pending")
  const [updateAmount, setUpdateAmount] = useState("")
  const [isUpdating, setIsUpdating] = useState(false)
  const [isReturnDialogOpen, setIsReturnDialogOpen] = useState(false)
  const [returnValues, setReturnValues] = useState<Record<string, string>>({})

  // View record details in side sheet
  const handleViewRecord = (record: UnbilledStockRecord) => {
    setSelectedRecord(record)
    setIsViewSheetOpen(true)
  }

  // Filter records
  const filteredData = useMemo(() => {
    const term = searchTerm.toLowerCase()
    return data.filter(record => {
      const name = (record.customer_name ?? "").toLowerCase()
      const mobile = record.customer_mobile ?? ""
      const ref = (record.reference_number ?? "").toLowerCase()

      const matchesSearch =
        name.includes(term) ||
        mobile.includes(searchTerm) ||
        ref.includes(term)

      const matchesStatus = statusFilter === "all" || (record.billing_status ?? "") === statusFilter

      return matchesSearch && matchesStatus
    })
  }, [data, searchTerm, statusFilter])

  // Get status badge
  const getStatusBadge = (status: string, dueAmount: number) => {
    if (status === "billed") {
      return <Badge className="bg-green-100 text-green-800">Billed</Badge>
    } else if (status === "returned") {
      return <Badge className="bg-red-100 text-red-800">Returned</Badge>
    } else if (dueAmount === 0 && status !== "pending") {
      return <Badge className="bg-blue-100 text-blue-800">Fully Settled</Badge>
    } else if (dueAmount > 0) {
      return <Badge className="bg-amber-100 text-amber-800">Pending {formatINR(dueAmount)}</Badge>
    }
    return <Badge variant="outline">Open</Badge>
  }

  // Handle update billing status
  const handleUpdateBillingStatus = async () => {
    if (!selectedRecord) return

    setIsUpdating(true)
    try {
      // Log current values for debugging
      console.log("=== UPDATE BILLING STATUS DEBUG ===")
      console.log("Selected Status:", updateStatus)
      console.log("Current record values:", {
        total_bill_value: selectedRecord.total_bill_value,
        advance_amount: selectedRecord.advance_amount,
        amount_paid: selectedRecord.amount_paid,
        remaining_due: selectedRecord.remaining_due,
      })
      console.log("Amount entered:", updateAmount)

      let newAmountPaid = selectedRecord.amount_paid || 0
      let newRemainingDue = selectedRecord.remaining_due || 0

      if (updateStatus === "billed") {
        // Fully billed - pay off everything remaining
        newAmountPaid = selectedRecord.total_bill_value - selectedRecord.advance_amount
        newRemainingDue = 0
      } else if (updateStatus === "partial") {
        // Partial payment - add the new payment to existing amount_paid
        const additionalPayment = parseFloat(updateAmount) || 0
        newAmountPaid = (selectedRecord.amount_paid || 0) + additionalPayment
        // Remaining = Total - Advance - Amount Paid
        newRemainingDue = Math.max(0, selectedRecord.total_bill_value - selectedRecord.advance_amount - newAmountPaid)
      } else if (updateStatus === "returned") {
        // Returned - reset
        newAmountPaid = selectedRecord.amount_paid || 0
        newRemainingDue = 0
      } else {
        // Pending - recalculate based on current state
        newRemainingDue = Math.max(0, selectedRecord.total_bill_value - selectedRecord.advance_amount - newAmountPaid)
      }

      console.log("New values to save:", {
        newAmountPaid,
        newRemainingDue,
        billing_status: updateStatus,
      })
      console.log("===================================")

      const { error } = await supabase
        .from("unbilled_stock")
        .update({
          billing_status: updateStatus,
          amount_paid: newAmountPaid,
          remaining_due: newRemainingDue,
          updated_at: new Date().toISOString(),
        })
        .eq("id", selectedRecord.id)

      if (error) throw error

      toast.success(`Updated to ${updateStatus}`)
      setIsUpdateDialogOpen(false)
      setUpdateAmount("")
      router.refresh()
    } catch (err: any) {
      toast.error(err.message || "Failed to update")
    } finally {
      setIsUpdating(false)
    }
  }

  // Handle returns update per product line
  const handleUpdateReturns = async () => {
    if (!selectedRecord) return
    setIsUpdating(true)
    try {
      const updates = selectedRecord.unbilled_stock_products.map(p => {
        const newReturned = Math.max(0, Math.min(Number(returnValues[p.id] ?? 0), p.quantity_given))
        return { id: p.id, quantity_returned: newReturned, quantity_given: p.quantity_given, unit_price: p.unit_price }
      })

      await Promise.all(
        updates.map(u =>
          supabase
            .from("unbilled_stock_products")
            .update({ quantity_returned: u.quantity_returned })
            .eq("id", u.id)
        )
      )

      const totalQuantity = updates.reduce((sum, u) => sum + (u.quantity_given - u.quantity_returned), 0)
      const totalValue = updates.reduce((sum, u) => sum + (u.quantity_given - u.quantity_returned) * u.unit_price, 0)
      const remainingDue = Math.max(0, totalValue - selectedRecord.amount_paid)

      const { error } = await supabase
        .from("unbilled_stock")
        .update({
          total_quantity: totalQuantity,
          total_bill_value: totalValue,
          remaining_due: remainingDue,
          updated_at: new Date().toISOString(),
        })
        .eq("id", selectedRecord.id)

      if (error) throw error

      toast.success("Returns updated")
      setIsReturnDialogOpen(false)
      router.refresh()
    } catch (err: any) {
      toast.error(err.message || "Failed to update returns")
    } finally {
      setIsUpdating(false)
    }
  }

  // Handle delete unbilled stock record
  const handleDeleteRecord = async (recordId: string) => {
    if (!confirm("Are you sure you want to delete this unbilled stock record? This action cannot be undone.")) {
      return
    }

    setIsUpdating(true)
    try {
      const { error } = await supabase
        .from("unbilled_stock")
        .delete()
        .eq("id", recordId)

      if (error) throw error

      toast.success("Record deleted successfully")
      router.refresh()
    } catch (err: any) {
      toast.error(err.message || "Failed to delete record")
    } finally {
      setIsUpdating(false)
    }
  }

  // Calculate summary stats
  const stats = useMemo(() => {
    return {
      totalRecords: filteredData.length,
      totalValue: filteredData.reduce((sum, r) => sum + r.total_bill_value, 0),
      totalDue: filteredData.reduce((sum, r) => sum + r.remaining_due, 0),
      totalAdvance: filteredData.reduce((sum, r) => sum + r.advance_amount, 0),
      pendingCount: filteredData.filter(r => r.remaining_due > 0).length,
    }
  }, [filteredData])

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        <Card className="rounded-xl shadow-sm hover:shadow-md transition-shadow">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Total Records</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{stats.totalRecords}</p>
          </CardContent>
        </Card>
        <Card className="rounded-xl shadow-sm hover:shadow-md transition-shadow">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Total Value</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-blue-600">{formatINR(stats.totalValue)}</p>
          </CardContent>
        </Card>
        <Card className="rounded-xl shadow-sm hover:shadow-md transition-shadow">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Total Due</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-amber-600">{formatINR(stats.totalDue)}</p>
          </CardContent>
        </Card>
        <Card className="rounded-xl shadow-sm hover:shadow-md transition-shadow">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Advance Paid</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-green-600">{formatINR(stats.totalAdvance)}</p>
          </CardContent>
        </Card>
        <Card className="rounded-xl shadow-sm hover:shadow-md transition-shadow">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Pending</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-red-600">{stats.pendingCount}</p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex gap-4">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Search by name, mobile, or reference..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10 rounded-xl"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-40 rounded-xl">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="rounded-xl">
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="billed">Billed</SelectItem>
            <SelectItem value="returned">Returned</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <div className="border rounded-xl overflow-hidden shadow-sm">
        <div className="overflow-auto max-h-[calc(100vh-32rem)]">
          <Table>
            <TableHeader className="sticky top-0 bg-slate-50 z-10">
              <TableRow>
                <TableHead className="w-[140px]">Reference #</TableHead>
                <TableHead className="w-[200px]">Customer</TableHead>
                <TableHead className="w-[120px]">Date</TableHead>
                <TableHead className="w-[100px] text-right">Qty</TableHead>
                <TableHead className="w-[130px] text-right">Total Value</TableHead>
                <TableHead className="w-[130px] text-right">Advance</TableHead>
                <TableHead className="w-[130px] text-right">Due</TableHead>
                <TableHead className="w-[140px]">Status</TableHead>
                <TableHead className="w-[200px] text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredData.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="text-center py-12 text-slate-500">
                    No records found
                  </TableCell>
                </TableRow>
              ) : (
                filteredData.map((record) => (
                  <TableRow key={record.id} className="hover:bg-slate-50">
                    <TableCell>
                      <div className="flex items-center gap-1 text-sm font-mono text-blue-600">
                        <Hash className="h-3 w-3" />
                        {record.reference_number}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="max-w-[180px]">
                        <p className="font-medium text-slate-900 truncate">{record.customer_name}</p>
                        <div className="flex flex-col gap-0.5 mt-1">
                          <p className="text-xs text-slate-500 flex items-center gap-1">
                            <Phone className="h-3 w-3" />
                            {record.customer_mobile}
                          </p>
                          <p className="text-[10px] text-blue-600 flex items-center gap-1">
                            <User className="h-3 w-3" />
                            Staff: {record.staff_name || "N/A"}
                          </p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <p className="text-sm">{format(new Date(record.given_date), "MMM dd, yyyy")}</p>
                    </TableCell>
                    <TableCell className="text-right">
                      <Badge variant="outline" className="font-mono">
                        {record.total_quantity}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-semibold text-slate-900">
                      {formatINR(record.total_bill_value)}
                    </TableCell>
                    <TableCell className="text-right">
                      <p className="font-medium text-green-600">{formatINR(record.advance_amount)}</p>
                    </TableCell>
                    <TableCell className="text-right">
                      <p className={`font-semibold ${record.remaining_due > 0 ? "text-amber-600" : "text-green-600"}`}>
                        {formatINR(record.remaining_due)}
                      </p>
                    </TableCell>
                    <TableCell>
                      {getStatusBadge(record.billing_status, record.remaining_due)}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex gap-1 justify-end">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 w-8 p-0 hover:bg-blue-50 hover:text-blue-600"
                          onClick={() => handleViewRecord(record)}
                          title="View Details"
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 w-8 p-0 hover:bg-amber-50 hover:text-amber-600"
                          onClick={() => {
                            setSelectedRecord(record)
                            setIsUpdateDialogOpen(true)
                          }}
                          title="Update Status"
                        >
                          <Edit2 className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 w-8 p-0 hover:bg-red-50 hover:text-red-600"
                          onClick={() => handleDeleteRecord(record.id)}
                          disabled={isUpdating}
                          title="Delete"
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      {/* View Details Sheet (Side Panel) */}
      <Sheet open={isViewSheetOpen} onOpenChange={setIsViewSheetOpen}>
        <SheetContent side="right" className="w-full sm:max-w-2xl overflow-y-auto rounded-l-2xl p-6">
          {selectedRecord && (
            <>
              <SheetHeader className="mb-2">
                <SheetTitle className="flex items-center gap-2">
                  <Package className="h-5 w-5 text-blue-600" />
                  Transaction Details
                </SheetTitle>
                <SheetDescription>
                  Reference: {selectedRecord.reference_number}
                </SheetDescription>
              </SheetHeader>

              {/* Action Buttons */}
              <div className="flex gap-3 py-4 border-b mb-6">
                <Button
                  variant="outline"
                  className="flex-1 rounded-xl"
                  onClick={() => {
                    setIsViewSheetOpen(false)
                    setIsUpdateDialogOpen(true)
                  }}
                >
                  <Edit2 className="h-4 w-4 mr-2" />
                  Update Status
                </Button>
                <Button
                  variant="outline"
                  className="flex-1 rounded-xl"
                  onClick={() => {
                    const initial: Record<string, string> = {}
                    selectedRecord.unbilled_stock_products?.forEach(p => {
                      initial[p.id] = (p.quantity_returned ?? 0).toString()
                    })
                    setReturnValues(initial)
                    setIsViewSheetOpen(false)
                    setIsReturnDialogOpen(true)
                  }}
                >
                  <Package className="h-4 w-4 mr-2" />
                  Manage Returns
                </Button>
              </div>

              <div className="space-y-6">
                {/* Customer Info */}
                <div className="p-5 bg-slate-50 rounded-xl border">
                  <h4 className="text-sm font-semibold text-slate-700 mb-4 flex items-center gap-2">
                    <User className="h-4 w-4" />
                    Customer Information
                  </h4>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-xs text-slate-600 font-semibold text-blue-700">For Customer</p>
                      <p className="font-medium text-slate-900">{selectedRecord.customer_name}</p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-600">Mobile</p>
                      <p className="font-medium text-slate-900">{selectedRecord.customer_mobile}</p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-600">Transaction Date</p>
                      <p className="font-medium text-slate-900">
                        {format(new Date(selectedRecord.given_date), "MMM dd, yyyy")}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-600">Status</p>
                      <div>{getStatusBadge(selectedRecord.billing_status, selectedRecord.remaining_due)}</div>
                    </div>
                    <div>
                      <p className="text-xs text-slate-600">Facilitated By (Staff)</p>
                      <p className="font-medium text-slate-900">{selectedRecord.staff_name || "N/A"}</p>
                    </div>
                  </div>
                </div>

                {/* Financial Summary */}
                <div className="grid grid-cols-3 gap-4">
                  <div className="p-5 bg-blue-50 rounded-xl border border-blue-200">
                    <p className="text-xs text-blue-700 font-medium mb-2">Total Value</p>
                    <p className="text-xl font-bold text-blue-900">
                      {formatINR(selectedRecord.total_bill_value)}
                    </p>
                  </div>
                  <div className="p-5 bg-green-50 rounded-xl border border-green-200">
                    <p className="text-xs text-green-700 font-medium mb-2">Advance Paid</p>
                    <p className="text-xl font-bold text-green-900">
                      {formatINR(selectedRecord.advance_amount)}
                    </p>
                    {selectedRecord.unbilled_stock_payments && selectedRecord.unbilled_stock_payments.length > 0 && (
                      <div className="mt-2 pt-2 border-t border-green-200/50 space-y-1">
                        {selectedRecord.unbilled_stock_payments.map((p) => (
                          <div key={p.id} className="flex justify-between items-center text-[10px]">
                            <span className="uppercase font-mono text-green-700">{p.payment_mode}</span>
                            <span className="font-bold text-green-800">{formatINR(p.amount)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="p-5 bg-amber-50 rounded-xl border border-amber-200">
                    <p className="text-xs text-amber-700 font-medium mb-2">Due Amount</p>
                    <p className="text-xl font-bold text-amber-900">
                      {formatINR(selectedRecord.remaining_due)}
                    </p>
                  </div>
                </div>

                {/* Payment Breakdown */}
                {selectedRecord.unbilled_stock_payments && selectedRecord.unbilled_stock_payments.length > 0 && (
                  <div className="p-5 bg-white border rounded-xl">
                    <h4 className="text-sm font-semibold text-slate-700 mb-4 flex items-center gap-2">
                      <Wallet className="h-4 w-4 text-blue-600" />
                      Payment Breakdown
                    </h4>
                    <div className="space-y-2">
                      {selectedRecord.unbilled_stock_payments.map((payment) => (
                        <div key={payment.id} className="flex items-center justify-between text-sm py-2 border-b last:border-0 border-slate-100">
                          <div className="flex items-center gap-2">
                            <Badge variant="outline" className="uppercase font-mono text-[10px]">
                              {payment.payment_mode}
                            </Badge>
                            <span className="text-slate-500">{format(new Date(payment.payment_date), "MMM dd, yyyy")}</span>
                          </div>
                          <span className="font-bold text-slate-900">{formatINR(payment.amount)}</span>
                        </div>
                      ))}
                      <div className="flex items-center justify-between pt-2 border-t mt-2 font-bold text-slate-900">
                        <span>Total Records Paid</span>
                        <span>{formatINR(selectedRecord.unbilled_stock_payments.reduce((sum, p) => sum + p.amount, 0))}</span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Products List */}
                <div>
                  <h4 className="text-sm font-semibold text-slate-700 mb-4 flex items-center gap-2">
                    <Package className="h-4 w-4" />
                    Products ({selectedRecord.unbilled_stock_products?.length || 0} items)
                  </h4>
                  <div className="space-y-4">
                    {selectedRecord.unbilled_stock_products?.map((product, idx) => (
                      <div
                        key={idx}
                        className="p-5 bg-white border rounded-xl hover:shadow-md transition-all"
                      >
                        <div className="flex items-start justify-between mb-4">
                          <div className="flex-1">
                            <p className="font-semibold text-slate-900">{product.product_name}</p>
                            <p className="text-xs text-slate-500 font-mono">{product.product_code}</p>
                          </div>
                          <Badge variant="outline" className="font-mono">
                            #{idx + 1}
                          </Badge>
                        </div>

                        <div className="grid grid-cols-3 gap-4 mb-3">
                          <div>
                            <p className="text-xs text-slate-600">Quantity Given</p>
                            <p className="text-lg font-bold text-blue-600">{product.quantity_given}</p>
                          </div>
                          <div>
                            <p className="text-xs text-slate-600">Quantity Sold</p>
                            <p className="text-lg font-bold text-green-600">{product.quantity_sold}</p>
                          </div>
                          <div>
                            <p className="text-xs text-slate-600">Returned</p>
                            <p className="text-lg font-bold text-red-600">{product.quantity_returned}</p>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4 pt-3 border-t">
                          <div>
                            <p className="text-xs text-slate-600">Unit Price (DP)</p>
                            <p className="font-semibold text-slate-900">{formatINR(product.unit_price)}</p>
                          </div>
                          <div className="text-right">
                            <p className="text-xs text-slate-600">Line Total</p>
                            <p className="text-lg font-bold text-emerald-600">
                              {formatINR((product.quantity_given - (product.quantity_returned ?? 0)) * product.unit_price)}
                            </p>
                          </div>
                        </div>

                        {product.unit_mrp && (
                          <div className="mt-2 pt-2 border-t">
                            <p className="text-xs text-slate-600">
                              MRP: {formatINR(product.unit_mrp)} |
                              Potential MRP Value: {formatINR((product.quantity_given - (product.quantity_returned ?? 0)) * product.unit_mrp)}
                            </p>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>

      {/* Update Billing Status Dialog */}
      <Dialog open={isUpdateDialogOpen} onOpenChange={setIsUpdateDialogOpen}>
        <DialogContent className="sm:max-w-md rounded-2xl p-6">
          <DialogHeader className="mb-2">
            <DialogTitle>Update Billing Status</DialogTitle>
          </DialogHeader>

          {selectedRecord && (
            <div className="space-y-6">
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                <p className="text-sm text-slate-600">Customer</p>
                <p className="font-medium">{selectedRecord.customer_name}</p>
                <p className="text-sm text-slate-500">{selectedRecord.reference_number}</p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 bg-blue-50 rounded-xl">
                  <p className="text-xs text-blue-600 font-medium">Total Value</p>
                  <p className="font-bold">{formatINR(selectedRecord.total_bill_value)}</p>
                </div>
                <div className="p-4 bg-amber-50 rounded-xl">
                  <p className="text-xs text-amber-600 font-medium">Due Amount</p>
                  <p className="font-bold">{formatINR(selectedRecord.remaining_due)}</p>
                </div>
              </div>

              <div className="space-y-3">
                <label className="text-sm font-medium">Status</label>
                <Select value={updateStatus} onValueChange={setUpdateStatus}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="billed">Billed (Fully Settled)</SelectItem>
                    <SelectItem value="partial">Partial Billing</SelectItem>
                    <SelectItem value="returned">Returned</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {updateStatus === "partial" && (
                <div className="space-y-2">
                  <label className="text-sm font-medium">Amount Paid</label>
                  <Input
                    type="number"
                    step="1"
                    min="0"
                    value={updateAmount}
                    onChange={(e) => {
                      const val = e.target.value
                      const parsed = val ? Math.max(0, Math.floor(parseFloat(val))).toString() : ""
                      setUpdateAmount(parsed)
                    }}
                    onWheel={(e) => e.currentTarget.blur()}
                    placeholder="Enter amount paid"
                  />
                  {updateAmount && (
                    <p className="text-sm text-slate-600">
                      Remaining Due: {formatINR(Math.max(0, selectedRecord.remaining_due - parseFloat(updateAmount)))}
                    </p>
                  )}
                </div>
              )}

              {updateStatus === "returned" && (
                <div className="space-y-2">
                  <label className="text-sm font-medium">Return Notes</label>
                  <Textarea placeholder="Reason for return..." rows={3} />
                </div>
              )}

              <DialogFooter>
                <Button variant="outline" className="rounded-xl" onClick={() => setIsUpdateDialogOpen(false)}>
                  Cancel
                </Button>
                <Button className="rounded-xl" onClick={handleUpdateBillingStatus} disabled={isUpdating}>
                  {isUpdating ? "Updating..." : "Update"}
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Manage Returns Dialog */}
      <Dialog open={isReturnDialogOpen} onOpenChange={setIsReturnDialogOpen}>
        <DialogContent className="sm:max-w-2xl rounded-2xl p-6">
          <DialogHeader className="mb-2">
            <DialogTitle>Manage Returns</DialogTitle>
          </DialogHeader>

          {selectedRecord && (
            <div className="space-y-4">
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                <p className="text-sm text-slate-600">Customer</p>
                <p className="font-medium">{selectedRecord.customer_name}</p>
                <p className="text-sm text-slate-500">{selectedRecord.reference_number}</p>
              </div>

              <div className="space-y-3">
                {selectedRecord.unbilled_stock_products.map(p => (
                  <div key={p.id} className="p-3 bg-white border rounded-xl grid grid-cols-1 md:grid-cols-5 gap-4 items-center shadow-sm">
                    <div className="md:col-span-2">
                      <p className="text-xs text-slate-600">Product</p>
                      <p className="font-medium">{p.product_name}</p>
                      <p className="text-xs text-slate-500">Code: {p.product_code}</p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-600">Given</p>
                      <p className="font-medium">{p.quantity_given}</p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-600">Already Returned</p>
                      <p className="font-medium text-red-600">{p.quantity_returned}</p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-600">Return Now</p>
                      <Input
                        type="number"
                        min={0}
                        max={p.quantity_given}
                        step="1"
                        value={returnValues[p.id] ?? "0"}
                        onChange={(e) => setReturnValues({ ...returnValues, [p.id]: e.target.value })}
                      />
                      <p className="text-xs text-slate-500 mt-1">Max: {p.quantity_given}</p>
                    </div>
                  </div>
                ))}
              </div>

              <DialogFooter>
                <Button variant="outline" className="rounded-xl" onClick={() => setIsReturnDialogOpen(false)}>Cancel</Button>
                <Button className="rounded-xl" onClick={handleUpdateReturns} disabled={isUpdating}>{isUpdating ? "Updating..." : "Update Returns"}</Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
