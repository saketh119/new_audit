"use client"

import { useState } from "react"
import type { CustomerDueStock } from "@/lib/types"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Eye, Package, FileText, Search, Truck, CheckCircle } from "lucide-react"
import { formatINR } from "@/lib/currency"
import { useRouter } from "next/navigation"
import { supabase } from "@/lib/supabase/client"
import { toast } from "sonner"

interface CustomerDueStockTableProps {
  data: CustomerDueStock[]
  isManager?: boolean
}

export function CustomerDueStockTable({ data, isManager = false }: CustomerDueStockTableProps) {
  const router = useRouter()
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState<string>("all")
  const [selectedEntry, setSelectedEntry] = useState<CustomerDueStock | null>(null)
  const [isMarkingDone, setIsMarkingDone] = useState(false)

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "pending":
        return <Badge className="bg-amber-100 text-amber-800 border-amber-300">Pending</Badge>
      case "pending_allocation":
        return <Badge className="bg-orange-100 text-orange-800 border-orange-300">Needs Allocation</Badge>
      case "partially_fulfilled":
        return <Badge className="bg-blue-100 text-blue-800 border-blue-300">Partial</Badge>
      case "fully_fulfilled":
        return <Badge className="bg-green-100 text-green-800 border-green-300">Fulfilled</Badge>
      default:
        return <Badge variant="outline">{status}</Badge>
    }
  }

  const handleMarkDelivered = async (entry: CustomerDueStock) => {
    try {
      setIsMarkingDone(true)
      const { error } = await supabase
        .from("customer_due_stock")
        .update({
          status: "fully_fulfilled",
          fulfilled_quantity: entry.total_quantity,
          fulfilled_value: entry.total_value,
          fulfilled_date: new Date().toISOString(),
        })
        .eq("id", entry.id)

      if (error) throw error

      toast.success("Delivery marked as complete!")
      router.refresh()
    } catch (err: any) {
      toast.error(err.message || "Failed to mark delivery as done")
    } finally {
      setIsMarkingDone(false)
    }
  }

  const getReasonLabel = (reason: string) => {
    switch (reason) {
      case "zero_stock":
        return "Zero Stock"
      case "dynamic_order":
        return "Dynamic Order"
      case "billing_adjustment":
        return "Billing Adjustment"
      default:
        return reason
    }
  }

  const getEntryModeIcon = (mode: string) => {
    return mode === "product_wise" ? (
      <Package className="h-4 w-4 text-blue-600" />
    ) : (
      <FileText className="h-4 w-4 text-purple-600" />
    )
  }

  const filteredData = data.filter((entry) => {
    const matchesSearch =
      entry.customer_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      entry.customer_mobile?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      entry.invoice_number?.toLowerCase().includes(searchTerm.toLowerCase())

    const matchesStatus = statusFilter === "all" || entry.status === statusFilter

    return matchesSearch && matchesStatus
  })

  // Calculate summary stats
  const totalPending = data.filter((e) => e.status === "pending" || e.status === "pending_allocation").length
  const totalValue = data.reduce((sum, e) => sum + (e.remaining_value || 0), 0)
  const totalQuantity = data.reduce((sum, e) => sum + (e.remaining_quantity || 0), 0)

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Total Entries</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{data.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Pending Delivery</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-amber-600">{totalPending}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Pending Quantity</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-blue-600">{totalQuantity.toFixed(0)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Pending Value</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-green-600">{formatINR(totalValue)}</p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Search by customer, mobile, or invoice..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-48">
            <SelectValue placeholder="Filter by status" />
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
      <div className="border rounded-lg max-h-[320px] overflow-x-scroll overflow-y-scroll w-full">
        <div style={{ minWidth: '1800px' }}>
          <Table className="overflow-visible">
            <TableHeader className="bg-slate-50">
            <TableRow className="bg-slate-50">
              <TableHead>Mode</TableHead>
              <TableHead>Customer</TableHead>
              <TableHead>Invoice</TableHead>
              <TableHead className="text-right">Due Qty</TableHead>
              <TableHead className="text-right">Due Value</TableHead>
              <TableHead className="text-right">Remaining</TableHead>
              <TableHead>Reason</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-center">Actions</TableHead>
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
              filteredData.map((entry) => (
                <TableRow key={entry.id} className={entry.locked_for_audit ? "bg-slate-50" : ""}>
                  <TableCell>
                    <div className="flex items-center gap-1" title={entry.entry_mode === "product_wise" ? "Product-wise" : "Invoice-level"}>
                      {getEntryModeIcon(entry.entry_mode)}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div>
                      <p className="font-medium">{entry.customer_name}</p>
                      <p className="text-xs text-slate-500">{entry.customer_mobile}</p>
                    </div>
                  </TableCell>
                  <TableCell>
                    <p className="text-sm">{entry.invoice_number || "-"}</p>
                  </TableCell>
                  <TableCell className="text-right font-medium">
                    {entry.total_quantity}
                  </TableCell>
                  <TableCell className="text-right">
                    {formatINR(entry.total_value)}
                  </TableCell>
                  <TableCell className="text-right">
                    <div>
                      <p className="font-medium text-amber-600">{entry.remaining_quantity}</p>
                      <p className="text-xs text-slate-500">{formatINR(entry.remaining_value)}</p>
                    </div>
                  </TableCell>
                  <TableCell>
                    <span className="text-sm">{getReasonLabel(entry.reason)}</span>
                  </TableCell>
                  <TableCell>{getStatusBadge(entry.status)}</TableCell>
                  <TableCell>
                    <div className="flex items-center justify-center gap-2">
                      <Dialog>
                        <DialogTrigger asChild>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setSelectedEntry(entry)}
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                        </DialogTrigger>
                        <DialogContent className="max-w-2xl">
                          <DialogHeader>
                            <DialogTitle>Customer Due Stock Details</DialogTitle>
                          </DialogHeader>
                          {selectedEntry && (
                            <div className="space-y-4">
                              <div className="grid grid-cols-2 gap-4">
                                <div className="p-3 bg-slate-50 rounded-lg">
                                  <p className="text-sm text-slate-600">Customer</p>
                                  <p className="font-medium">{selectedEntry.customer_name}</p>
                                  <p className="text-sm text-slate-500">{selectedEntry.customer_mobile}</p>
                                </div>
                                <div className="p-3 bg-slate-50 rounded-lg">
                                  <p className="text-sm text-slate-600">Entry Mode</p>
                                  <p className="font-medium capitalize">
                                    {selectedEntry.entry_mode.replace("_", " ")}
                                  </p>
                                </div>
                                <div className="p-3 bg-slate-50 rounded-lg">
                                  <p className="text-sm text-slate-600">Invoice</p>
                                  <p className="font-medium">{selectedEntry.invoice_number || "N/A"}</p>
                                </div>
                                <div className="p-3 bg-slate-50 rounded-lg">
                                  <p className="text-sm text-slate-600">Reason</p>
                                  <p className="font-medium">{getReasonLabel(selectedEntry.reason)}</p>
                                </div>
                              </div>
                              <div className="grid grid-cols-3 gap-4">
                                <div className="p-3 bg-blue-50 rounded-lg text-center">
                                  <p className="text-sm text-blue-600">Total Due</p>
                                  <p className="text-xl font-bold">{selectedEntry.total_quantity}</p>
                                  <p className="text-sm text-blue-600">{formatINR(selectedEntry.total_value)}</p>
                                </div>
                                <div className="p-3 bg-green-50 rounded-lg text-center">
                                  <p className="text-sm text-green-600">Fulfilled</p>
                                  <p className="text-xl font-bold">{selectedEntry.fulfilled_quantity}</p>
                                  <p className="text-sm text-green-600">{formatINR(selectedEntry.fulfilled_value)}</p>
                                </div>
                                <div className="p-3 bg-amber-50 rounded-lg text-center">
                                  <p className="text-sm text-amber-600">Remaining</p>
                                  <p className="text-xl font-bold">{selectedEntry.remaining_quantity}</p>
                                  <p className="text-sm text-amber-600">{formatINR(selectedEntry.remaining_value)}</p>
                                </div>
                              </div>
                              {selectedEntry.notes && (
                                <div className="p-3 bg-slate-50 rounded-lg">
                                  <p className="text-sm text-slate-600">Notes</p>
                                  <p className="text-sm">{selectedEntry.notes}</p>
                                </div>
                              )}
                              <div className="flex justify-between items-center text-sm text-slate-500">
                                <span>Created: {new Date(selectedEntry.created_at).toLocaleDateString()}</span>
                                {selectedEntry.locked_for_audit && (
                                  <Badge variant="outline" className="bg-red-50 text-red-700">
                                    Locked for Audit
                                  </Badge>
                                )}
                              </div>
                            </div>
                          )}
                        </DialogContent>
                      </Dialog>
                      {isManager && entry.status !== "fully_fulfilled" && !entry.locked_for_audit && (
                        <div className="flex gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-green-600 hover:text-green-700"
                            title="Mark as Delivered"
                            onClick={() => handleMarkDelivered(entry)}
                            disabled={isMarkingDone}
                          >
                            <CheckCircle className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-blue-600 hover:text-blue-700"
                            title="Partial Fulfillment"
                            onClick={() => router.push(`/dashboard/due-stock/${entry.id}/fulfill`)}
                          >
                            <Truck className="h-4 w-4" />
                          </Button>
                        </div>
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
    </div>
  )
}
