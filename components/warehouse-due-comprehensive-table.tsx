"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import type { WarehouseDueEntry, WarehouseDueProduct } from "@/lib/types"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog"
import { Search, Eye, CheckCircle, XCircle, Clock, AlertTriangle, Package, Truck, FileText, RefreshCw } from "lucide-react"
import { format } from "date-fns"
import { supabase } from "@/lib/supabase/client"
import { toast } from "sonner"
import { formatINR } from "@/lib/currency"

interface WarehouseDueComprehensiveTableProps {
  data: (WarehouseDueEntry & {
    warehouse_due_products?: WarehouseDueProduct[]
  })[]
  isManager?: boolean
}

export function WarehouseDueComprehensiveTable({ data, isManager = false }: WarehouseDueComprehensiveTableProps) {
  const router = useRouter()
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState<string>("all")
  const [typeFilter, setTypeFilter] = useState<string>("all")
  const [loading, setLoading] = useState<string | null>(null)
  const [selectedEntry, setSelectedEntry] = useState<WarehouseDueEntry | null>(null)
  const [recoveryDialogOpen, setRecoveryDialogOpen] = useState(false)
  const [recoveryData, setRecoveryData] = useState({
    recovery_status: "",
    recovery_date: new Date().toISOString().split("T")[0],
    recovery_reference: "",
    recovery_remarks: "",
  })

  // Filter data
  const filteredData = data.filter((entry) => {
    const matchesSearch =
      entry.entry_number?.toLowerCase().includes(search.toLowerCase()) ||
      entry.warehouse_name?.toLowerCase().includes(search.toLowerCase()) ||
      entry.courier_name?.toLowerCase().includes(search.toLowerCase()) ||
      entry.toi_number?.toLowerCase().includes(search.toLowerCase())

    const matchesStatus = statusFilter === "all" || entry.recovery_status === statusFilter
    const matchesType = typeFilter === "all" || entry.due_type === typeFilter

    return matchesSearch && matchesStatus && matchesType
  })

  // Get due type label
  const getDueTypeLabel = (type: string) => {
    switch (type) {
      case "shortage_after_receive_loose":
        return "Shortage - Loose"
      case "shortage_after_receive_box":
        return "Shortage - Full Box"
      case "full_box_shortage":
        return "Full Box Missing"
      case "damage_in_transit":
        return "Damage in Transit"
      default:
        return type
    }
  }

  // Get due type badge color
  const getDueTypeBadge = (type: string) => {
    switch (type) {
      case "shortage_after_receive_loose":
      case "shortage_after_receive_box":
        return <Badge className="bg-amber-100 text-amber-800 border-amber-300">{getDueTypeLabel(type)}</Badge>
      case "full_box_shortage":
        return <Badge className="bg-orange-100 text-orange-800 border-orange-300">{getDueTypeLabel(type)}</Badge>
      case "damage_in_transit":
        return <Badge className="bg-red-100 text-red-800 border-red-300">{getDueTypeLabel(type)}</Badge>
      default:
        return <Badge variant="outline">{type}</Badge>
    }
  }

  // Get recovery status badge
  const getRecoveryStatusBadge = (status: string) => {
    switch (status) {
      case "pending":
        return <Badge className="bg-amber-100 text-amber-800 border-amber-300"><Clock className="h-3 w-3 mr-1" />Pending</Badge>
      case "recovered_warehouse":
        return <Badge className="bg-green-100 text-green-800 border-green-300"><CheckCircle className="h-3 w-3 mr-1" />Recovered (WH)</Badge>
      case "recovered_courier":
        return <Badge className="bg-green-100 text-green-800 border-green-300"><Truck className="h-3 w-3 mr-1" />Recovered (Courier)</Badge>
      case "written_off":
        return <Badge className="bg-red-100 text-red-800 border-red-300"><XCircle className="h-3 w-3 mr-1" />Written Off</Badge>
      default:
        return <Badge variant="outline">{status}</Badge>
    }
  }

  // Get audit classification badge
  const getAuditBadge = (classification: string) => {
    switch (classification) {
      case "due":
        return <Badge variant="outline" className="text-amber-600 border-amber-300">Due</Badge>
      case "cleared":
        return <Badge variant="outline" className="text-green-600 border-green-300">Cleared</Badge>
      case "loss":
        return <Badge variant="outline" className="text-red-600 border-red-300">Loss</Badge>
      default:
        return <Badge variant="outline">{classification}</Badge>
    }
  }

  // Handle recovery status update
  const handleRecoveryUpdate = async () => {
    if (!selectedEntry || !recoveryData.recovery_status) {
      toast.error("Please select a recovery status")
      return
    }

    setLoading(selectedEntry.id)
    try {
      const { error } = await supabase
        .from("warehouse_due")
        .update({
          recovery_status: recoveryData.recovery_status,
          recovery_date: recoveryData.recovery_date || null,
          recovery_reference: recoveryData.recovery_reference || null,
          recovery_remarks: recoveryData.recovery_remarks || null,
        })
        .eq("id", selectedEntry.id)

      if (error) throw error

      // Log the recovery action
      await supabase.from("warehouse_due_recovery_log").insert({
        warehouse_due_id: selectedEntry.id,
        action: recoveryData.recovery_status === "written_off" ? "written_off" : "full_recovery",
        previous_status: selectedEntry.recovery_status,
        new_status: recoveryData.recovery_status,
        reference_number: recoveryData.recovery_reference,
        remarks: recoveryData.recovery_remarks,
      })

      toast.success("Recovery status updated")
      setRecoveryDialogOpen(false)
      setSelectedEntry(null)
      setRecoveryData({
        recovery_status: "",
        recovery_date: new Date().toISOString().split("T")[0],
        recovery_reference: "",
        recovery_remarks: "",
      })
      router.refresh()
    } catch (err: any) {
      toast.error(err.message || "Failed to update recovery status")
    } finally {
      setLoading(null)
    }
  }

  // Calculate summary stats
  const pendingCount = data.filter((e) => e.recovery_status === "pending").length
  const recoveredCount = data.filter((e) => e.recovery_status === "recovered_warehouse" || e.recovery_status === "recovered_courier").length
  const writtenOffCount = data.filter((e) => e.recovery_status === "written_off").length
  const totalPendingValue = data
    .filter((e) => e.recovery_status === "pending")
    .reduce((sum, e) => sum + (e.total_value || 0), 0)

  return (
    <div className="space-y-4">
      {/* Summary Cards */}
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-slate-50 rounded-lg p-3 border border-slate-200">
          <p className="text-xs font-medium text-slate-600 mb-1">Total Entries</p>
          <p className="text-2xl font-bold text-slate-900">{data.length}</p>
        </div>
        <div className="bg-orange-50 rounded-lg p-3 border border-orange-200">
          <p className="text-xs font-medium text-orange-700 mb-1">Pending Recovery</p>
          <p className="text-2xl font-bold text-orange-600">{pendingCount}</p>
          <p className="text-xs text-orange-600">{formatINR(totalPendingValue)}</p>
        </div>
        <div className="bg-green-50 rounded-lg p-3 border border-green-200">
          <p className="text-xs font-medium text-green-700 mb-1">Recovered</p>
          <p className="text-2xl font-bold text-green-600">{recoveredCount}</p>
        </div>
        <div className="bg-red-50 rounded-lg p-3 border border-red-200">
          <p className="text-xs font-medium text-red-700 mb-1">Written Off</p>
          <p className="text-2xl font-bold text-red-600">{writtenOffCount}</p>
        </div>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
        <Input
          placeholder="Search by entry #, warehouse, courier, TOI..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-10 text-sm"
        />
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-2">
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="text-sm">
            <SelectValue placeholder="All Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="recovered_warehouse">Recovered (Warehouse)</SelectItem>
            <SelectItem value="recovered_courier">Recovered (Courier)</SelectItem>
            <SelectItem value="written_off">Written Off</SelectItem>
          </SelectContent>
        </Select>
        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className="text-sm">
            <SelectValue placeholder="All Types" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Types</SelectItem>
            <SelectItem value="shortage_after_receive_loose">Shortage - Loose</SelectItem>
            <SelectItem value="shortage_after_receive_box">Shortage - Full Box</SelectItem>
            <SelectItem value="full_box_shortage">Full Box Missing</SelectItem>
            <SelectItem value="damage_in_transit">Damage in Transit</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      {filteredData.length > 0 ? (
        <div className="border rounded-lg max-h-[320px] overflow-x-scroll overflow-y-scroll w-full">
          <div style={{ minWidth: '1800px' }}>
            <Table className="overflow-visible">
              <TableHeader>
                <TableRow className="bg-slate-50">
                  <TableHead>Entry #</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Warehouse / Courier</TableHead>
                  <TableHead>Received Invoice</TableHead>
                  <TableHead>Dispatch Date</TableHead>
                  <TableHead className="text-right">Qty</TableHead>
                  <TableHead className="text-right">Value</TableHead>
                  <TableHead>Recovery Status</TableHead>
                  <TableHead>Audit</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredData.map((entry) => (
                  <TableRow key={entry.id}>
                    <TableCell className="font-medium">{entry.entry_number || entry.id.slice(0, 8)}</TableCell>
                    <TableCell>{getDueTypeBadge(entry.due_type)}</TableCell>
                    <TableCell>
                      <div className="text-sm">{entry.warehouse_name || "—"}</div>
                      {entry.courier_name && (
                        <div className="text-xs text-slate-500">{entry.courier_name}</div>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="text-sm">{(entry as any).stock_received_invoice || "—"}</div>
                      {(entry as any).received_with_other_stock === "yes" && (
                        <div className="text-xs text-amber-600">With other stock</div>
                      )}
                    </TableCell>
                    <TableCell>
                      {entry.dispatch_date ? format(new Date(entry.dispatch_date), "dd MMM yyyy") : "—"}
                    </TableCell>
                    <TableCell className="text-right font-medium">{entry.total_quantity}</TableCell>
                    <TableCell className="text-right font-medium">{formatINR(entry.total_value)}</TableCell>
                    <TableCell>{getRecoveryStatusBadge(entry.recovery_status)}</TableCell>
                    <TableCell>{getAuditBadge(entry.audit_classification)}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        {/* View Dialog */}
                        <Dialog>
                          <DialogTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8">
                              <Eye className="h-4 w-4" />
                            </Button>
                          </DialogTrigger>
                          <DialogContent className="max-w-2xl">
                            <DialogHeader>
                              <DialogTitle>Warehouse Due Entry Details</DialogTitle>
                              <DialogDescription>
                                Entry #{entry.entry_number || entry.id.slice(0, 8)}
                              </DialogDescription>
                            </DialogHeader>
                            <div className="space-y-4">
                              {/* Entry Info */}
                              <div className="grid grid-cols-2 gap-4 text-sm">
                                <div>
                                  <div className="text-slate-500">Type</div>
                                  <div className="font-medium">{getDueTypeLabel(entry.due_type)}</div>
                                </div>
                                <div>
                                  <div className="text-slate-500">Warehouse</div>
                                  <div className="font-medium">{entry.warehouse_name || "—"}</div>
                                </div>
                                <div>
                                  <div className="text-slate-500">Dispatch Date</div>
                                  <div className="font-medium">
                                    {entry.dispatch_date ? format(new Date(entry.dispatch_date), "dd MMM yyyy") : "—"}
                                  </div>
                                </div>
                                <div>
                                  <div className="text-slate-500">Received Date</div>
                                  <div className="font-medium">
                                    {entry.stock_received_date ? format(new Date(entry.stock_received_date), "dd MMM yyyy") : "—"}
                                  </div>
                                </div>
                                <div>
                                  <div className="text-slate-500">Courier</div>
                                  <div className="font-medium">{entry.courier_name || "—"}</div>
                                </div>
                                <div>
                                  <div className="text-slate-500">TOI Number</div>
                                  <div className="font-medium">{entry.toi_number || "—"}</div>
                                </div>
                                <div>
                                  <div className="text-slate-500">Received With Other Stock</div>
                                  <div className="font-medium">
                                    {(entry as any).received_with_other_stock === "yes" ? "Yes, with other stock" : "No, received separately"}
                                  </div>
                                </div>
                                <div>
                                  <div className="text-slate-500">Stock Received Invoice</div>
                                  <div className="font-medium">{(entry as any).stock_received_invoice || "—"}</div>
                                </div>
                              </div>

                              {/* Products */}
                              {entry.warehouse_due_products && entry.warehouse_due_products.length > 0 && (
                                <div>
                                  <div className="text-sm font-medium mb-2">Products Affected</div>
                                  <Table className="overflow-visible">
                                    <TableHeader>
                                      <TableRow>
                                        <TableHead>Product</TableHead>
                                        <TableHead className="text-right">Qty</TableHead>
                                        <TableHead className="text-right">DP</TableHead>
                                        <TableHead className="text-right">Value</TableHead>
                                      </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                      {entry.warehouse_due_products.map((product) => (
                                        <TableRow key={product.id}>
                                          <TableCell>
                                            <div className="font-medium text-sm">{product.product_name}</div>
                                            <div className="text-xs text-slate-500">{product.product_code}</div>
                                          </TableCell>
                                          <TableCell className="text-right">{product.quantity}</TableCell>
                                          <TableCell className="text-right">{formatINR(product.unit_price)}</TableCell>
                                          <TableCell className="text-right">{formatINR(product.stock_value)}</TableCell>
                                        </TableRow>
                                      ))}
                                    </TableBody>
                                  </Table>
                                </div>
                              )}

                              {/* Totals */}
                              <div className="flex justify-end gap-6 pt-4 border-t">
                                <div className="text-right">
                                  <div className="text-sm text-slate-500">Total Quantity</div>
                                  <div className="text-lg font-bold">{entry.total_quantity}</div>
                                </div>
                                <div className="text-right">
                                  <div className="text-sm text-slate-500">Total Value</div>
                                  <div className="text-lg font-bold text-blue-600">{formatINR(entry.total_value)}</div>
                                </div>
                              </div>

                              {/* Recovery Info */}
                              {entry.recovery_status !== "pending" && (
                                <div className="bg-slate-50 rounded-lg p-4">
                                  <div className="text-sm font-medium mb-2">Recovery Information</div>
                                  <div className="grid grid-cols-2 gap-4 text-sm">
                                    <div>
                                      <div className="text-slate-500">Status</div>
                                      <div>{getRecoveryStatusBadge(entry.recovery_status)}</div>
                                    </div>
                                    <div>
                                      <div className="text-slate-500">Recovery Date</div>
                                      <div className="font-medium">
                                        {entry.recovery_date ? format(new Date(entry.recovery_date), "dd MMM yyyy") : "—"}
                                      </div>
                                    </div>
                                    {entry.recovery_reference && (
                                      <div className="col-span-2">
                                        <div className="text-slate-500">Reference</div>
                                        <div className="font-medium">{entry.recovery_reference}</div>
                                      </div>
                                    )}
                                    {entry.recovery_remarks && (
                                      <div className="col-span-2">
                                        <div className="text-slate-500">Remarks</div>
                                        <div className="font-medium">{entry.recovery_remarks}</div>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              )}

                              {entry.notes && (
                                <div>
                                  <div className="text-sm font-medium mb-1">Notes</div>
                                  <div className="text-sm text-slate-600">{entry.notes}</div>
                                </div>
                              )}
                            </div>
                          </DialogContent>
                        </Dialog>

                        {/* Recovery Update Button - Only for pending entries and managers */}
                        {entry.recovery_status === "pending" && isManager && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setSelectedEntry(entry)
                              setRecoveryDialogOpen(true)
                            }}
                            className="h-8"
                          >
                            <RefreshCw className="h-3 w-3 mr-1" />
                            Update Recovery
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      ) : (
        <div className="text-center py-12 text-slate-500">
          <AlertTriangle className="h-12 w-12 mx-auto mb-3 text-slate-300" />
          <p>No warehouse due entries found</p>
          <p className="text-sm">Create a new entry to track shortages or damages</p>
        </div>
      )}

      {/* Recovery Update Dialog */}
      <Dialog open={recoveryDialogOpen} onOpenChange={setRecoveryDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Update Recovery Status</DialogTitle>
            <DialogDescription>
              Update the recovery status for entry #{selectedEntry?.entry_number || selectedEntry?.id?.slice(0, 8)}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Recovery Status *</Label>
              <Select
                value={recoveryData.recovery_status}
                onValueChange={(value) => setRecoveryData({ ...recoveryData, recovery_status: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select recovery status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="recovered_warehouse">Recovered from Warehouse</SelectItem>
                  <SelectItem value="recovered_courier">Recovered from Courier</SelectItem>
                  <SelectItem value="written_off">Written Off (Approved Loss)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Recovery Date</Label>
              <Input
                type="date"
                value={recoveryData.recovery_date}
                onChange={(e) => setRecoveryData({ ...recoveryData, recovery_date: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label>Reference Number</Label>
              <Input
                value={recoveryData.recovery_reference}
                onChange={(e) => setRecoveryData({ ...recoveryData, recovery_reference: e.target.value })}
                placeholder="Credit note, replacement order, etc."
              />
            </div>

            <div className="space-y-2">
              <Label>Remarks</Label>
              <Textarea
                value={recoveryData.recovery_remarks}
                onChange={(e) => setRecoveryData({ ...recoveryData, recovery_remarks: e.target.value })}
                placeholder="Additional details about the recovery..."
                rows={3}
              />
            </div>

            {recoveryData.recovery_status === "written_off" && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
                <strong>Warning:</strong> Writing off this entry will mark it as an approved loss. This action will update the audit classification to "Loss".
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRecoveryDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleRecoveryUpdate}
              disabled={!recoveryData.recovery_status || loading === selectedEntry?.id}
            >
              {loading === selectedEntry?.id ? "Updating..." : "Update Status"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
