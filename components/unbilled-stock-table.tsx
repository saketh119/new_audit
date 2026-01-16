"use client"

import React, { useState, useMemo } from "react"
import { useRouter } from "next/navigation"
import type { UnbilledStock } from "@/lib/types"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Input } from "@/components/ui/input"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Search, Check, X, Eye, Calendar, Edit2, ClipboardList, Package, User, Phone, Wallet } from "lucide-react"
import { format } from "date-fns"
import { supabase } from "@/lib/supabase/client"
import { formatINR } from "@/lib/currency"
import { EditBillingDialog } from "@/components/edit-billing-dialog"
import { InvoiceNumberDialog } from "@/components/invoice-number-dialog"
import { BilledRecordViewDialog } from "@/components/billed-record-view-dialog"

interface UnbilledStockTableProps {
  data: (UnbilledStock & { products?: { id: string; name: string; category: string | null; unit: string } })[]
}

export function UnbilledStockTable({ data }: UnbilledStockTableProps) {
  const router = useRouter()
  const [search, setSearch] = useState("")
  const [loading, setLoading] = useState<string | null>(null)
  const [statusFilter, setStatusFilter] = useState<string>("all")
  const [selectedMonth, setSelectedMonth] = useState<string>("")  // YYYY-MM format
  const [editBillingOpen, setEditBillingOpen] = useState(false)
  const [selectedRecords, setSelectedRecords] = useState<(UnbilledStock & { products?: { id: string; name: string; category: string | null; unit: string } })[] | null>(null)
  const [previewRecord, setPreviewRecord] = useState<(UnbilledStock & { products?: { id: string; name: string; category: string | null; unit: string } }) | null>(null)
  const [invoiceDialogOpen, setInvoiceDialogOpen] = useState(false)
  const [recordToBill, setRecordToBill] = useState<(UnbilledStock & { products?: { id: string; name: string; category: string | null; unit: string } }) | null>(null)
  const [billedRecordView, setBilledRecordView] = useState<(UnbilledStock & { products?: { id: string; name: string; category: string | null; unit: string } }) | null>(null)

  // Calculate pending count per month
  const pendingCountByMonth = useMemo(() => {
    const counts: { [key: string]: number } = {}
    data.forEach(item => {
      if (item.status === "pending") {
        const monthKey = item.received_date.substring(0, 7)  // YYYY-MM
        counts[monthKey] = (counts[monthKey] || 0) + 1
      }
    })
    return counts
  }, [data])

  const filtered = useMemo(() => {
    return data.filter((item) => {
      const matchesSearch =
        (item.customer_name || "").toLowerCase().includes(search.toLowerCase()) ||
        (item.customer_mobile?.includes(search) || false) ||
        (item.reference_number?.toLowerCase().includes(search.toLowerCase()) || false)

      const matchesStatus = statusFilter === "all" || item.status === statusFilter

      const matchesMonth = !selectedMonth || item.received_date.substring(0, 7) === selectedMonth

      return matchesSearch && matchesStatus && matchesMonth
    })
  }, [data, search, statusFilter, selectedMonth])

  const getStatusColor = (status: string) => {
    switch (status) {
      case "pending":
        return "bg-yellow-100 text-yellow-800 border-yellow-300"
      case "billed":
        return "bg-green-100 text-green-800 border-green-300"
      case "closed":
        return "bg-blue-100 text-blue-800 border-blue-300"
      case "cancelled":
        return "bg-red-100 text-red-800 border-red-300"
      default:
        return "bg-gray-100 text-gray-800 border-gray-300"
    }
  }

  const handleBillClick = (record: UnbilledStock & { products?: { id: string; name: string; category: string | null; unit: string } }) => {
    setRecordToBill(record)
    setInvoiceDialogOpen(true)
  }

  const handleMarkBilled = async (invoiceNumber: string) => {
    if (!recordToBill) return

    setLoading(recordToBill.id)
    try {
      const { error } = await supabase
        .from("unbilled_stock")
        .update({
          status: "closed",
          billing_reference: invoiceNumber,
          settlement_status: "fully_settled",
          settlement_date: new Date().toISOString(),
        })
        .eq("id", recordToBill.id)

      if (error) throw error
      router.refresh()
    } catch (error) {
      console.error("Error marking as billed:", error)
      throw error
    } finally {
      setLoading(null)
      setRecordToBill(null)
    }
  }

  const handleStatusUpdate = async (recordId: string, status: "cancelled") => {
    if (!confirm(`Mark this record as returned?`)) return

    setLoading(recordId)
    try {
      const { error } = await supabase
        .from("unbilled_stock")
        .update({ status })
        .eq("id", recordId)

      if (error) throw error
      router.refresh()
    } catch (error) {
      console.error("Error updating status:", error)
      alert("Error updating status")
    } finally {
      setLoading(null)
    }
  }

  const handleEditBilling = (record: UnbilledStock & { products?: { id: string; name: string; category: string | null; unit: string } }) => {
    setSelectedRecords([record])
    setEditBillingOpen(true)
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            placeholder="Search by customer or phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>

        <div className="flex items-center gap-2">
          <Calendar className="h-4 w-4 text-slate-500" />
          <Input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="h-10 w-40"
          />
          {selectedMonth && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setSelectedMonth("")}
              className="h-10 px-2"
            >
              Clear
            </Button>
          )}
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
            Pending {pendingCountByMonth[selectedMonth] ? `(${pendingCountByMonth[selectedMonth]})` : ""}
          </Button>
          <Button
            variant={statusFilter === "billed" ? "default" : "outline"}
            onClick={() => setStatusFilter("billed")}
            className="min-w-25"
          >
            Billed
          </Button>
          <Button
            variant={statusFilter === "closed" ? "default" : "outline"}
            onClick={() => setStatusFilter("closed")}
            className="min-w-25"
          >
            Closed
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

      <div className="rounded-md border relative max-h-[320px] overflow-x-scroll overflow-y-scroll w-full">
        <div style={{ minWidth: '1800px' }}>
          <Table className="overflow-visible">
            <TableHeader className="sticky top-0 z-20 bg-white">
            <TableRow className="bg-slate-50">
              <TableHead className="sticky left-0 z-20 bg-slate-50">Customer</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Reference</TableHead>
              <TableHead>Item</TableHead>
              <TableHead>Amount Paid</TableHead>
              <TableHead>Due Amount</TableHead>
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
              filtered.map((record) => (
                <TableRow key={record.id} className="hover:bg-slate-50">
                  <TableCell className="sticky left-0 z-10 bg-white">
                    <div className="font-semibold text-blue-700 flex items-center gap-2">
                      <User className="h-4 w-4 text-blue-500" />
                      {record.customer_name || "Walk-in Customer"}
                    </div>
                    <div className="text-xs text-slate-500 flex items-center gap-1">
                      <Phone className="h-3 w-3" />
                      {record.customer_mobile || "—"}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1 text-sm">
                      <Calendar className="h-3 w-3 text-slate-400" />
                      {format(new Date(record.received_date), "MMM dd, yyyy")}
                    </div>
                  </TableCell>
                  <TableCell>
                    <span className="font-mono text-sm text-slate-800">{record.reference_number || "—"}</span>
                  </TableCell>
                  <TableCell>
                    <div className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                      <Package className="h-4 w-4 text-slate-500" />
                      {record.products?.name || "Item"}
                    </div>
                    <div className="text-xs text-slate-500">Qty: {record.quantity} {record.products?.unit || ""}</div>
                  </TableCell>
                  <TableCell>
                    <span className="font-semibold text-blue-600">{formatINR(record.amount_paid || 0)}</span>
                  </TableCell>
                  <TableCell>
                    <span className={`font-semibold ${record.due_amount && record.due_amount > 0 ? "text-orange-600" : "text-green-600"}`}>
                      {formatINR(record.due_amount || 0)}
                    </span>
                  </TableCell>
                  <TableCell>
                    <Badge className={getStatusColor(record.status)} variant="secondary">
                      {record.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="sticky right-0 z-10 bg-white">
                    <div className="flex items-center justify-end gap-1">
                      {record.status === "pending" ? (
                        <>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setPreviewRecord(record)}
                            className="h-8 w-8 p-0 hover:text-blue-600"
                            title="Preview"
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleEditBilling(record)}
                            disabled={loading === record.id}
                            className="h-8 w-8 p-0 text-blue-600 hover:bg-blue-50"
                            title="Edit / Partial Billing"
                          >
                            <Edit2 className="h-4 w-4" />
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleBillClick(record)}
                            disabled={loading === record.id}
                            className="gap-1 border-green-200 text-green-700 hover:bg-green-50 hover:text-green-800 hover:border-green-300 h-8"
                          >
                            <Check className="h-4 w-4" />
                            <span className="hidden sm:inline">Bill</span>
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleStatusUpdate(record.id, "cancelled")}
                            disabled={loading === record.id}
                            className="gap-1 border-red-200 text-red-700 hover:bg-red-50 hover:text-red-800 hover:border-red-300 h-8"
                            title="Returned"
                          >
                            <X className="h-4 w-4" />
                            <span className="hidden sm:inline">Returned</span>
                          </Button>
                        </>
                      ) : (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setBilledRecordView(record)}
                          className="h-8 px-2 hover:text-blue-600"
                          title="View Details"
                        >
                          <Eye className="h-4 w-4 mr-1" />
                          <span className="text-xs">View</span>
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
        </div>
      </div>

      {selectedRecords && (
        <EditBillingDialog
          isOpen={editBillingOpen}
          onClose={() => {
            setEditBillingOpen(false)
            setSelectedRecords(null)
          }}
          data={selectedRecords}
          groupLabel={selectedRecords[0]?.customer_name || "Customer"}
        />
      )}

      {previewRecord && (
        <Dialog open={!!previewRecord} onOpenChange={() => setPreviewRecord(null)}>
          <DialogContent className="max-w-3xl">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-lg">
                <ClipboardList className="h-5 w-5 text-blue-600" />
                Unbilled Stock Preview
              </DialogTitle>
            </DialogHeader>

            <div className="space-y-4">
              <div className="grid md:grid-cols-3 gap-3">
                <div className="p-3 rounded-lg border border-slate-200 bg-slate-50">
                  <div className="text-xs text-slate-500">Customer</div>
                  <div className="font-semibold text-slate-900 flex items-center gap-2">
                    <User className="h-4 w-4 text-blue-600" />
                    {previewRecord.customer_name || "Walk-in"}
                  </div>
                  <div className="text-xs text-slate-500">{previewRecord.customer_mobile || "—"}</div>
                </div>
                <div className="p-3 rounded-lg border border-slate-200 bg-slate-50">
                  <div className="text-xs text-slate-500">Date</div>
                  <div className="font-semibold text-slate-900 flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-slate-600" />
                    {format(new Date(previewRecord.received_date), "MMM dd, yyyy")}
                  </div>
                  <div className="text-xs text-slate-500">Ref: {previewRecord.reference_number || "—"}</div>
                </div>
                <div className="p-3 rounded-lg border border-slate-200 bg-slate-50">
                  <div className="text-xs text-slate-500">Payment</div>
                  <div className="font-semibold text-blue-700 flex items-center gap-2">
                    <Wallet className="h-4 w-4" />
                    {formatINR(previewRecord.amount_paid || 0)}
                  </div>
                  <div className="text-xs text-slate-500">Mode: {previewRecord.payment_mode || "—"}</div>
                  <div className={`text-xs ${previewRecord.due_amount && previewRecord.due_amount > 0 ? "text-orange-700" : "text-green-700"}`}>
                    Due: {formatINR(previewRecord.due_amount || 0)}
                  </div>
                </div>
              </div>

              <div className="border rounded-lg overflow-hidden">
                <div className="bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-700 flex items-center gap-2">
                  <Package className="h-4 w-4 text-slate-600" />
                  Products
                </div>
                <div className="p-3">
                  <div className="flex items-center justify-between text-sm">
                    <div>
                      <div className="font-semibold text-slate-900">{previewRecord.products?.name || "Item"}</div>
                      <div className="text-xs text-slate-500">{previewRecord.products?.category || "—"}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-semibold">Qty: {previewRecord.quantity} {previewRecord.products?.unit || ""}</div>
                      <div className="text-xs text-slate-500">Unit: {formatINR(previewRecord.cost_price)}</div>
                    </div>
                  </div>
                  <div className="mt-2 text-sm flex justify-between">
                    <span className="text-slate-600">Total Value</span>
                    <span className="font-semibold text-blue-700">{formatINR(previewRecord.total_value)}</span>
                  </div>
                </div>
              </div>

              <DialogFooter>
                <Button variant="outline" onClick={() => setPreviewRecord(null)}>
                  Close
                </Button>
              </DialogFooter>
            </div>
          </DialogContent>
        </Dialog>
      )}

      {/* Invoice Number Dialog */}
      {recordToBill && (
        <InvoiceNumberDialog
          isOpen={invoiceDialogOpen}
          onClose={() => {
            setInvoiceDialogOpen(false)
            setRecordToBill(null)
          }}
          onConfirm={handleMarkBilled}
          recordId={recordToBill.id}
          customerName={recordToBill.customer_name || "Walk-in Customer"}
        />
      )}

      {/* Billed Record View Dialog */}
      {billedRecordView && (
        <BilledRecordViewDialog
          isOpen={!!billedRecordView}
          onClose={() => setBilledRecordView(null)}
          record={billedRecordView}
          onUpdate={() => router.refresh()}
        />
      )}
    </div>
  )
}
