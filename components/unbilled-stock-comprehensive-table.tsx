"use client"

import React, { useState, useMemo } from "react"
import { useRouter } from "next/navigation"
import { supabase } from "@/lib/supabase/client"
import { formatINR } from "@/lib/currency"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ChevronDown, ChevronRight, Eye, Edit2, Check, X, Wallet, Package, User, Calendar, Search } from "lucide-react"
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
  unbilled_stock_products: Product[]
}

interface Props {
  data: UnbilledStockRecord[]
}

export function UnbilledStockComprehensiveTable({ data }: Props) {
  const router = useRouter()
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set())
  const [selectedRecord, setSelectedRecord] = useState<UnbilledStockRecord | null>(null)
  const [isUpdateDialogOpen, setIsUpdateDialogOpen] = useState(false)
  const [updateStatus, setUpdateStatus] = useState("pending")
  const [updateAmount, setUpdateAmount] = useState("")
  const [isUpdating, setIsUpdating] = useState(false)
  const [isReturnDialogOpen, setIsReturnDialogOpen] = useState(false)
  const [returnValues, setReturnValues] = useState<Record<string, string>>({})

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
      const newAmountPaid = updateStatus === "billed" 
        ? selectedRecord.total_bill_value 
        : parseFloat(updateAmount)
      
      const newRemainingDue = Math.max(0, selectedRecord.total_bill_value - newAmountPaid)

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
      pendingCount: filteredData.filter(r => r.billing_status === "pending").length,
    }
  }, [filteredData])

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Total Records</CardTitle>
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
            <CardTitle className="text-sm font-medium text-slate-600">Total Due</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-amber-600">{formatINR(stats.totalDue)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Advance Paid</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-green-600">{formatINR(stats.totalAdvance)}</p>
          </CardContent>
        </Card>
        <Card>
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
            className="pl-10"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="billed">Billed</SelectItem>
            <SelectItem value="returned">Returned</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <div className="border rounded-lg overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-slate-50">
              <TableHead className="w-12"></TableHead>
              <TableHead>Customer/Order</TableHead>
              <TableHead>Date</TableHead>
              <TableHead className="text-right">Total Value</TableHead>
              <TableHead className="text-right">Advance</TableHead>
              <TableHead className="text-right">Due</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredData.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center py-8 text-slate-500">
                  No records found
                </TableCell>
              </TableRow>
            ) : (
              filteredData.map((record) => (
                <React.Fragment key={record.id}>
                  <TableRow className="hover:bg-slate-50">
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
                        <p className="font-medium text-slate-900">{record.customer_name}</p>
                        <p className="text-sm text-slate-500">{record.reference_number}</p>
                        <p className="text-xs text-slate-400">{record.customer_mobile}</p>
                      </div>
                    </TableCell>
                    <TableCell>
                      <p className="text-sm">{format(new Date(record.given_date), "MMM dd, yyyy")}</p>
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      {formatINR(record.total_bill_value)}
                    </TableCell>
                    <TableCell className="text-right">
                      <p className="font-medium text-green-600">{formatINR(record.advance_amount)}</p>
                    </TableCell>
                    <TableCell className="text-right">
                      <p className={`font-medium ${record.remaining_due > 0 ? "text-amber-600" : "text-green-600"}`}>
                        {formatINR(record.remaining_due)}
                      </p>
                    </TableCell>
                    <TableCell>
                      {getStatusBadge(record.billing_status, record.remaining_due)}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex gap-2 justify-end">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setSelectedRecord(record)
                            setIsUpdateDialogOpen(true)
                          }}
                        >
                          <Edit2 className="h-3 w-3" />
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setSelectedRecord(record)
                            const initial: Record<string, string> = {}
                            record.unbilled_stock_products?.forEach(p => {
                              initial[p.id] = String(p.quantity_returned ?? 0)
                            })
                            setReturnValues(initial)
                            setIsReturnDialogOpen(true)
                          }}
                        >
                          Return Items
                        </Button>
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => handleDeleteRecord(record.id)}
                          disabled={isUpdating}
                        >
                          <X className="h-3 w-3" />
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
                            Items ({record.unbilled_stock_products?.length || 0})
                          </h4>
                          <div className="space-y-3">
                            {record.unbilled_stock_products?.map((product, idx) => (
                              <div
                                key={idx}
                                className="p-3 bg-white border rounded-lg grid grid-cols-2 md:grid-cols-4 gap-4"
                              >
                                <div>
                                  <p className="text-xs text-slate-600">Product</p>
                                  <p className="font-medium text-slate-900">{product.product_name}</p>
                                  <p className="text-xs text-slate-500">{product.product_code}</p>
                                </div>
                                <div>
                                  <p className="text-xs text-slate-600">Quantity</p>
                                  <div className="flex gap-4">
                                    <div>
                                      <p className="text-xs text-slate-600">Given</p>
                                      <p className="font-medium">{product.quantity_given}</p>
                                    </div>
                                    <div>
                                      <p className="text-xs text-slate-600">Sold</p>
                                      <p className="font-medium text-blue-600">{product.quantity_sold}</p>
                                    </div>
                                    <div>
                                      <p className="text-xs text-slate-600">Returned</p>
                                      <p className="font-medium text-red-600">{product.quantity_returned}</p>
                                    </div>
                                  </div>
                                </div>
                                <div>
                                  <p className="text-xs text-slate-600">Unit Price</p>
                                  <p className="font-medium">{formatINR(product.unit_price)}</p>
                                  {product.unit_mrp && (
                                    <p className="text-xs text-slate-500">MRP: {formatINR(product.unit_mrp)}</p>
                                  )}
                                </div>
                                <div>
                                  <p className="text-xs text-slate-600">Item Total</p>
                                  <p className="font-bold text-green-600">
                                    {formatINR((product.quantity_given - (product.quantity_returned ?? 0)) * product.unit_price)}
                                  </p>
                                </div>
                              </div>
                            ))}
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

      {/* Update Billing Status Dialog */}
      <Dialog open={isUpdateDialogOpen} onOpenChange={setIsUpdateDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Update Billing Status</DialogTitle>
          </DialogHeader>

          {selectedRecord && (
            <div className="space-y-4">
              <div className="p-3 bg-slate-50 rounded-lg">
                <p className="text-sm text-slate-600">Customer</p>
                <p className="font-medium">{selectedRecord.customer_name}</p>
                <p className="text-sm text-slate-500">{selectedRecord.reference_number}</p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="p-3 bg-blue-50 rounded-lg">
                  <p className="text-xs text-blue-600 font-medium">Total Value</p>
                  <p className="font-bold">{formatINR(selectedRecord.total_bill_value)}</p>
                </div>
                <div className="p-3 bg-amber-50 rounded-lg">
                  <p className="text-xs text-amber-600 font-medium">Due Amount</p>
                  <p className="font-bold">{formatINR(selectedRecord.remaining_due)}</p>
                </div>
              </div>

              <div className="space-y-2">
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
                    step="0.01"
                    value={updateAmount}
                    onChange={(e) => setUpdateAmount(e.target.value)}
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
                <Button variant="outline" onClick={() => setIsUpdateDialogOpen(false)}>
                  Cancel
                </Button>
                <Button onClick={handleUpdateBillingStatus} disabled={isUpdating}>
                  {isUpdating ? "Updating..." : "Update"}
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Manage Returns Dialog */}
      <Dialog open={isReturnDialogOpen} onOpenChange={setIsReturnDialogOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Manage Returns</DialogTitle>
          </DialogHeader>

          {selectedRecord && (
            <div className="space-y-4">
              <div className="p-3 bg-slate-50 rounded-lg">
                <p className="text-sm text-slate-600">Customer</p>
                <p className="font-medium">{selectedRecord.customer_name}</p>
                <p className="text-sm text-slate-500">{selectedRecord.reference_number}</p>
              </div>

              <div className="space-y-3">
                {selectedRecord.unbilled_stock_products.map(p => (
                  <div key={p.id} className="p-3 bg-white border rounded-lg grid grid-cols-1 md:grid-cols-5 gap-4 items-center">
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
                <Button variant="outline" onClick={() => setIsReturnDialogOpen(false)}>Cancel</Button>
                <Button onClick={handleUpdateReturns} disabled={isUpdating}>{isUpdating ? "Updating..." : "Update Returns"}</Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
