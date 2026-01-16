"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import type { WarehouseDue } from "@/lib/types"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Input } from "@/components/ui/input"
import { Search, Check, X, Package, ArrowRight, Edit2, Trash2 } from "lucide-react"
import { format, isPast, isToday } from "date-fns"
import { supabase } from "@/lib/supabase/client"
import { toast } from "sonner"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

interface WarehouseDueTableProps {
  data: (WarehouseDue & { products?: { id: string; name: string; category: string | null; unit: string } })[]
}

export function WarehouseDueTable({ data }: WarehouseDueTableProps) {
  const router = useRouter()
  const [search, setSearch] = useState("")
  const [loading, setLoading] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editData, setEditData] = useState<{
    quantity: number
    unit_price?: number
    expected_date: string
    supplier?: string
    notes?: string
  } | null>(null)

  const filtered = data.filter(
    (item) =>
      item.products?.name.toLowerCase().includes(search.toLowerCase()) ||
      item.supplier?.toLowerCase().includes(search.toLowerCase()) ||
      item.order_reference?.toLowerCase().includes(search.toLowerCase()) ||
      item.courier_name?.toLowerCase().includes(search.toLowerCase()) ||
      item.toi_number?.toLowerCase().includes(search.toLowerCase()) ||
      item.due_type?.toLowerCase().includes(search.toLowerCase()),
  )

  const getStatusColor = (status: string) => {
    switch (status) {
      case "pending":
        return "bg-yellow-100 text-yellow-800"
      case "received":
        return "bg-green-100 text-green-800"
      case "cancelled":
        return "bg-red-100 text-red-800"
      default:
        return "bg-gray-100 text-gray-800"
    }
  }

  const formatDueType = (dueType?: string | null) => {
    if (!dueType) return "—"
    switch (dueType) {
      case "shortage_after_receive":
        return "Shortage after receive"
      case "full_box_shortage":
        return "Full box shortage"
      case "damage_in_transit":
        return "Damage in transit"
      default:
        return dueType
    }
  }

  const getDateColor = (date: string, status: string) => {
    if (status !== "pending") return ""
    const deliveryDate = new Date(date)
    if (isPast(deliveryDate) && !isToday(deliveryDate)) return "text-red-600 font-semibold"
    if (isToday(deliveryDate)) return "text-orange-600 font-semibold"
    return ""
  }

  const handleStatusUpdate = async (id: string, status: "received" | "cancelled") => {
    setLoading(id)

    try {
      const { error } = await supabase.from("warehouse_due").update({ status }).eq("id", id)

      if (error) throw error
      toast.success(`Order ${status}`)
      router.refresh()
    } catch (error) {
      toast.error("Failed to update order")
      console.error("Error updating status:", error)
    } finally {
      setLoading(null)
    }
  }

  const handleConvertToDispatch = async (item: any) => {
    if (!item.quantity || !item.product_id) {
      toast.error("Invalid order data")
      return
    }

    setLoading(item.id)
    try {
      const warehouseName = `Order-${item.order_reference || item.id.slice(0, 8)}`

      const { data: dispatch, error: dispatchError } = await supabase
        .from("warehouse_dispatch")
        .insert({
          warehouse_name: warehouseName,
          dispatch_date: new Date().toISOString().split("T")[0],
          status: "open",
          all_returned: false,
          notes: `Converted from order ${item.order_reference || item.id}. ${item.notes || ""}`,
        })
        .select()
        .single()

      if (dispatchError) throw dispatchError

      const { error: itemError } = await supabase.from("warehouse_dispatch_items").insert({
        dispatch_id: dispatch.id,
        product_id: item.product_id,
        qty_given: item.quantity,
        qty_returned: 0,
        unit_price: item.unit_price || 0,
        notes: `From warehouse order: ${item.order_reference || item.id}`,
      })

      if (itemError) throw itemError

      await supabase.from("warehouse_due").update({ status: "received" }).eq("id", item.id)

      toast.success("Order converted to dispatch")
      router.refresh()
    } catch (error: any) {
      toast.error(error.message || "Failed to convert order")
      console.error("Error converting to dispatch:", error)
    } finally {
      setLoading(null)
    }
  }

  const handleEditOrder = async (id: string) => {
    if (!editData) return

    setLoading(id)
    try {
      const { error } = await supabase.from("warehouse_due").update(editData).eq("id", id)

      if (error) throw error
      toast.success("Order updated")
      setEditingId(null)
      setEditData(null)
      router.refresh()
    } catch (error: any) {
      toast.error(error.message || "Failed to update order")
    } finally {
      setLoading(null)
    }
  }

  const handleDeleteOrder = async (id: string) => {
    if (!confirm("Delete this order?")) return

    setLoading(id)
    try {
      const { error } = await supabase.from("warehouse_due").delete().eq("id", id)

      if (error) throw error
      toast.success("Order deleted")
      router.refresh()
    } catch (error: any) {
      toast.error(error.message || "Failed to delete order")
    } finally {
      setLoading(null)
    }
  }

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <Input
          placeholder="Search by product, supplier, or order reference..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-10"
        />
      </div>

      <div className="rounded-md border max-h-[320px] overflow-x-scroll overflow-y-scroll w-full">
        <div style={{ minWidth: '1800px' }}>
          <Table className="overflow-visible">
            <TableHeader>
            <TableRow>
              <TableHead>Product</TableHead>
              <TableHead>Customer</TableHead>
              <TableHead>Warehouse</TableHead>
              <TableHead>Due Type</TableHead>
              <TableHead>Packaging</TableHead>
              <TableHead>Qty</TableHead>
              <TableHead>Unit Price</TableHead>
              <TableHead>Stock Value</TableHead>
              <TableHead>Dispatch</TableHead>
              <TableHead>Received</TableHead>
              <TableHead>Checked</TableHead>
              <TableHead>Courier / TOI</TableHead>
              <TableHead>Mailed</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={15} className="text-center py-8 text-slate-500">
                  No warehouse orders found
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="font-medium">
                    <div>
                      <p>{item.products?.name}</p>
                      <p className="text-xs text-slate-500">{item.products?.category}</p>
                    </div>
                  </TableCell>
                  <TableCell className="text-sm">
                    {item.customer_id ? "✓ Linked" : "—"}
                  </TableCell>
                  <TableCell className="text-sm">
                    {item.warehouse_id ? "✓ Linked" : "—"}
                  </TableCell>
                  <TableCell className="text-sm">{formatDueType(item.due_type)}</TableCell>
                  <TableCell className="text-sm">{item.packaging_type ? (item.packaging_type === "full_box" ? "Full Box" : "Loose Stock") : "—"}</TableCell>
                  <TableCell>
                    {item.quantity} {item.products?.unit}
                  </TableCell>
                  <TableCell>
                    {item.unit_price ? `₹${Number(item.unit_price).toFixed(2)}` : "—"}
                  </TableCell>
                  <TableCell>
                    {item.stock_value
                      ? `₹${Number(item.stock_value).toFixed(2)}`
                      : item.quantity && item.unit_price
                        ? `₹${(Number(item.quantity) * Number(item.unit_price)).toFixed(2)}`
                        : "—"}
                  </TableCell>
                  <TableCell className={item.dispatch_date ? "" : "text-slate-400"}>
                    {item.dispatch_date ? format(new Date(item.dispatch_date), "MMM dd, yyyy") : "—"}
                  </TableCell>
                  <TableCell className={item.stock_received_date ? "" : "text-slate-400"}>
                    {item.stock_received_date ? format(new Date(item.stock_received_date), "MMM dd, yyyy") : "—"}
                  </TableCell>
                  <TableCell className={item.stock_checked_date ? "" : "text-slate-400"}>
                    {item.stock_checked_date ? format(new Date(item.stock_checked_date), "MMM dd, yyyy") : "—"}
                  </TableCell>
                  <TableCell className="text-sm">
                    <div>{item.courier_name || "—"}</div>
                    <div className="text-xs text-slate-500">{item.toi_number || ""}</div>
                  </TableCell>
                  <TableCell className="text-sm">
                    {item.mailed_date ? format(new Date(item.mailed_date), "MMM dd, yyyy") : "—"}
                  </TableCell>
                  <TableCell>
                    <Badge className={getStatusColor(item.status)} variant="secondary">
                      {item.status}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-1">
                      {item.status === "pending" && (
                        <>
                          <Dialog>
                            <DialogTrigger asChild>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() =>
                                  setEditData({
                                    quantity: item.quantity,
                                    unit_price: item.unit_price ?? undefined,
                                    expected_date: item.expected_date,
                                    supplier: item.supplier || undefined,
                                    notes: item.notes || undefined,
                                  })
                                }
                                className="text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                                title="Edit order"
                              >
                                <Edit2 className="h-4 w-4" />
                              </Button>
                            </DialogTrigger>
                            <DialogContent>
                              <DialogHeader>
                                <DialogTitle>Edit Order</DialogTitle>
                              </DialogHeader>
                              {editData && (
                                <div className="space-y-4">
                                  <div>
                                    <Label>Quantity</Label>
                                    <Input
                                      type="number"
                                      step="0.01"
                                      value={editData.quantity}
                                      onChange={(e) =>
                                        setEditData({ ...editData, quantity: Number(e.target.value) })
                                      }
                                    />
                                  </div>
                                  <div>
                                    <Label>Unit Price</Label>
                                    <Input
                                      type="number"
                                      step="0.01"
                                      value={editData.unit_price || ""}
                                      onChange={(e) =>
                                        setEditData({ ...editData, unit_price: Number(e.target.value) || 0 })
                                      }
                                    />
                                  </div>
                                  <div>
                                    <Label>Expected Date</Label>
                                    <Input
                                      type="date"
                                      value={editData.expected_date}
                                      onChange={(e) =>
                                        setEditData({ ...editData, expected_date: e.target.value })
                                      }
                                    />
                                  </div>
                                  <div>
                                    <Label>Supplier</Label>
                                    <Input
                                      value={editData.supplier || ""}
                                      onChange={(e) =>
                                        setEditData({ ...editData, supplier: e.target.value })
                                      }
                                    />
                                  </div>
                                  <div>
                                    <Label>Notes</Label>
                                    <Textarea
                                      value={editData.notes || ""}
                                      onChange={(e) =>
                                        setEditData({ ...editData, notes: e.target.value })
                                      }
                                      rows={2}
                                    />
                                  </div>
                                  <Button
                                    onClick={() => handleEditOrder(item.id)}
                                    disabled={loading === item.id}
                                    className="w-full"
                                  >
                                    Save Changes
                                  </Button>
                                </div>
                              )}
                            </DialogContent>
                          </Dialog>

                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleConvertToDispatch(item)}
                            disabled={loading === item.id}
                            className="text-green-600 hover:text-green-700 hover:bg-green-50"
                            title="Convert to dispatch"
                          >
                            <ArrowRight className="h-4 w-4" />
                          </Button>

                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleStatusUpdate(item.id, "received")}
                            disabled={loading === item.id}
                            className="text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50"
                            title="Mark received"
                          >
                            <Check className="h-4 w-4" />
                          </Button>

                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleStatusUpdate(item.id, "cancelled")}
                            disabled={loading === item.id}
                            className="text-red-600 hover:text-red-700 hover:bg-red-50"
                            title="Cancel"
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </>
                      )}
                      {item.status === "pending" && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleDeleteOrder(item.id)}
                          disabled={loading === item.id}
                          className="text-slate-600 hover:text-slate-700 hover:bg-slate-100"
                          title="Delete order"
                        >
                          <Trash2 className="h-4 w-4" />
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
    </div>
  )
}
