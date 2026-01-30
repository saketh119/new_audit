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
import { Eye, Package, Truck, Calendar, Search, CheckCircle2, Clock, AlertCircle, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { format } from "date-fns"

interface DynamicOrderProduct {
  id: string
  product_id: string
  product_code: string
  product_name: string
  quantity_ordered: number
  quantity_received: number
  quantity_pending: number
  unit_price: number
  total_amount: number
}

interface DynamicOrderRecord {
  id: string
  order_number: string
  warehouse_id: string
  warehouse_name: string
  order_date: string
  upload_date: string
  status: string
  received_quantity: number
  pending_quantity: number
  total_quantity: number
  total_amount: number
  // Alignment with vw_dynamic_orders_detail
  total_ordered_qty?: number
  total_received_qty?: number
  total_ordered_value?: number
  total_value?: number
  pending_qty?: number
  pending_value?: number
  notes: string | null
  dynamic_order_products?: DynamicOrderProduct[]
}

interface Props {
  data: DynamicOrderRecord[]
}

export function DynamicOrdersComprehensiveTable({ data }: Props) {
  const router = useRouter()
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [selectedOrder, setSelectedOrder] = useState<DynamicOrderRecord | null>(null)
  const [isViewSheetOpen, setIsViewSheetOpen] = useState(false)
  const [isReceiptDialogOpen, setIsReceiptDialogOpen] = useState(false)
  const [receiptValues, setReceiptValues] = useState<Record<string, string>>({})
  const [receiptType, setReceiptType] = useState("Courier")
  const [courierName, setCourierName] = useState("")
  const [receivedDate, setReceivedDate] = useState(format(new Date(), "yyyy-MM-dd"))
  const [receiptNotes, setReceiptNotes] = useState("")
  const [isSaving, setIsSaving] = useState(false)
  const [orderProducts, setOrderProducts] = useState<DynamicOrderProduct[]>([])
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const [orderToDelete, setOrderToDelete] = useState<DynamicOrderRecord | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  // View order details
  const handleViewOrder = async (order: DynamicOrderRecord) => {
    setSelectedOrder(order)

    // Load order products
    const { data, error } = await supabase
      .from("dynamic_order_products")
      .select(`
        *,
        products (
          name,
          product_code
        )
      `)
      .eq("order_id", order.id)
      .order("created_at", { ascending: true })

    if (!error && data) {
      const formattedProducts = data.map((p: any) => {
        const product = Array.isArray(p.products) ? p.products[0] : p.products
        return {
          ...p,
          product_name: product?.name || "Unknown Product",
          product_code: product?.product_code || ""
        }
      })
      setOrderProducts(formattedProducts)
    }

    setIsViewSheetOpen(true)
  }

  // Open receipt dialog
  const handleOpenReceiptDialog = async (order: DynamicOrderRecord) => {
    setSelectedOrder(order)

    // Load order products
    const { data, error } = await supabase
      .from("dynamic_order_products")
      .select(`
        *,
        products (
          name,
          product_code
        )
      `)
      .eq("order_id", order.id)
      .order("created_at", { ascending: true })

    if (!error && data) {
      const formattedProducts = data.map((p: any) => {
        const product = Array.isArray(p.products) ? p.products[0] : p.products
        return {
          ...p,
          product_name: product?.name || "Unknown Product",
          product_code: product?.product_code || ""
        }
      })
      setOrderProducts(formattedProducts)
      // Initialize receipt values with pending quantities
      const initialValues: Record<string, string> = {}
      formattedProducts.forEach((p: any) => {
        initialValues[p.id] = "0"
      })
      setReceiptValues(initialValues)
    }

    setIsReceiptDialogOpen(true)
  }

  // Update receipt quantity
  const updateReceiptQty = (productId: string, value: string) => {
    setReceiptValues(prev => ({ ...prev, [productId]: value }))
  }

  // Fill max for single product
  const fillMaxForProduct = (productId: string) => {
    const product = orderProducts.find(p => p.id === productId)
    if (product) {
      setReceiptValues(prev => ({ ...prev, [productId]: (product.quantity_pending || 0).toString() }))
    }
  }

  // Fill max for all products
  const fillMaxForAll = () => {
    const maxValues: Record<string, string> = {}
    orderProducts.forEach(p => {
      maxValues[p.id] = (p.quantity_pending || 0).toString()
    })
    setReceiptValues(maxValues)
  }

  // Save receipt
  const handleSaveReceipt = async () => {
    if (!selectedOrder) return

    // Validate at least one product has received quantity
    const hasReceivedQty = Object.values(receiptValues).some(val => Number(val) > 0)
    if (!hasReceivedQty) {
      toast.error("Please enter received quantity for at least one product")
      return
    }

    // Validate courier name if type is Courier
    if (receiptType === "Courier" && !courierName.trim()) {
      toast.error("Please enter courier name")
      return
    }

    setIsSaving(true)
    try {
      // 1. Filter products that have received quantity > 0
      const productsToReceive = orderProducts.filter(p => Number(receiptValues[p.id] || 0) > 0)

      if (productsToReceive.length === 0) {
        toast.error("Please enter received quantity for at least one product")
        setIsSaving(false)
        return
      }

      // 2. Prepare Receipt Logs (One per product to satisfy product_id NOT NULL constraint)
      const combinedNotes = `[Type: ${receiptType}] ${receiptType === "Courier" ? `[Courier: ${courierName}]` : ""} ${receiptNotes || ""}`.trim()

      const logInserts = productsToReceive.map(p => ({
        order_id: selectedOrder.id,
        product_id: p.product_id, // Use Master Product ID to satisfy FK constraint
        quantity_received: Number(receiptValues[p.id]),
        received_date: receivedDate,
        notes: combinedNotes, // Putting courier info here
        // We omit received_type/courier_name columns to avoid schema errors if they don't exist
      }))

      // 3. Insert Logs
      const { error: logError } = await supabase
        .from("dynamic_order_receipt_logs")
        .insert(logInserts)

      if (logError) {
        console.error("Receipt Log Error:", logError)
        throw new Error("Failed to save receipt logs: " + logError.message)
      }

      // 4. Update Product Quantities
      const updates = productsToReceive.map(async p => {
        const receivedQty = Number(receiptValues[p.id])
        const newTotalReceived = p.quantity_received + receivedQty
        // We let the trigger handle status updates ideally, but we update the qty here
        return supabase
          .from("dynamic_order_products")
          .update({
            quantity_received: newTotalReceived,
            updated_at: new Date().toISOString(),
          })
          .eq("id", p.id)
      })

      await Promise.all(updates)

      toast.success("Receipt recorded successfully")
      setIsReceiptDialogOpen(false)
      setReceiptValues({})
      setCourierName("")
      setReceiptNotes("")
      router.refresh()
    } catch (err: any) {
      toast.error(err.message || "Failed to save receipt")
    } finally {
      setIsSaving(false)
    }
  }

  // Handle delete order
  const handleDeleteOrder = (order: DynamicOrderRecord) => {
    setOrderToDelete(order)
    setIsDeleteDialogOpen(true)
  }

  const confirmDeleteOrder = async () => {
    if (!orderToDelete) return

    setIsDeleting(true)
    try {
      // Delete order products first (due to foreign key constraint)
      await supabase
        .from("dynamic_order_products")
        .delete()
        .eq("order_id", orderToDelete.id)

      // Delete the main order
      const { error } = await supabase
        .from("dynamic_warehouse_orders")
        .delete()
        .eq("id", orderToDelete.id)

      if (error) throw error

      toast.success("Order deleted successfully")
      setIsDeleteDialogOpen(false)
      setOrderToDelete(null)
      router.refresh()
    } catch (err: any) {
      toast.error(err.message || "Failed to delete order")
    } finally {
      setIsDeleting(false)
    }
  }

  // Filter orders
  const filteredData = useMemo(() => {
    const term = searchTerm.toLowerCase()
    return data.filter(order => {
      const orderNum = (order.order_number ?? "").toLowerCase()
      const warehouseName = (order.warehouse_name ?? "").toLowerCase()

      const matchesSearch =
        orderNum.includes(term) ||
        warehouseName.includes(term)

      const matchesStatus = statusFilter === "all" || (order.status ?? "") === statusFilter

      return matchesSearch && matchesStatus
    })
  }, [data, searchTerm, statusFilter])

  // Calculate stats
  const stats = useMemo(() => {
    const total = data.length
    const ordered = data.filter(o => o.status === "ordered").length
    const partial = data.filter(o => o.status === "partial").length
    const completed = data.filter(o => o.status === "completed").length
    const pendingValue = data.reduce((sum, o) => {
      if (o.status !== "completed") {
        const total = Number(o.total_ordered_qty || o.total_quantity || 0)
        const received = Number(o.total_received_qty || o.received_quantity || 0)
        const amount = Number(o.total_ordered_value || o.total_amount || 0)

        const percentage = total > 0 ? (received / total) : 0
        return sum + (amount - (percentage * amount))
      }
      return sum
    }, 0)

    return { total, ordered, partial, completed, pendingValue }
  }, [data])

  // Get status badge
  const getStatusBadge = (status: string) => {
    switch (status) {
      case "ordered":
        return <Badge className="bg-blue-100 text-blue-800 flex items-center gap-1"><Clock className="h-3 w-3" />Ordered</Badge>
      case "partial":
        return <Badge className="bg-amber-100 text-amber-800 flex items-center gap-1"><AlertCircle className="h-3 w-3" />Partial</Badge>
      case "completed":
        return <Badge className="bg-green-100 text-green-800 flex items-center gap-1"><CheckCircle2 className="h-3 w-3" />Completed</Badge>
      default:
        return <Badge variant="outline">{status}</Badge>
    }
  }

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-5">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Total Orders</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-slate-900">{stats.total}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-blue-600">Ordered</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-900">{stats.ordered}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-amber-600">Partial</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-900">{stats.partial}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-green-600">Completed</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-900">{stats.completed}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-red-600">Pending Value</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-900">{formatINR(stats.pendingValue)}</div>
          </CardContent>
        </Card>
      </div>

      {/* Search and Filter */}
      <div className="flex items-center gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            placeholder="Search by order number or warehouse..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </div>

        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Filter by status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="ordered">Ordered</SelectItem>
            <SelectItem value="partial">Partial</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <div className="rounded-lg border border-slate-200">
        <Table>
          <TableHeader>
            <TableRow className="bg-slate-50">
              <TableHead className="font-semibold">Order Number</TableHead>
              <TableHead className="font-semibold">Warehouse</TableHead>
              <TableHead className="font-semibold">Order Date</TableHead>
              <TableHead className="font-semibold">Upload Date</TableHead>
              <TableHead className="font-semibold text-right">Total Qty</TableHead>
              <TableHead className="font-semibold text-right">Received</TableHead>
              <TableHead className="font-semibold text-right">Pending</TableHead>
              <TableHead className="font-semibold text-right">Total Amount</TableHead>
              <TableHead className="font-semibold">Status</TableHead>
              <TableHead className="font-semibold">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredData.length === 0 ? (
              <TableRow>
                <TableCell colSpan={10} className="h-24 text-center text-slate-500">
                  No orders found.
                </TableCell>
              </TableRow>
            ) : (
              filteredData.map((order) => (
                <TableRow key={order.id} className="hover:bg-slate-50">
                  <TableCell className="font-medium">{order.order_number}</TableCell>
                  <TableCell>{order.warehouse_name || "N/A"}</TableCell>
                  <TableCell>{format(new Date(order.order_date), "dd MMM yyyy")}</TableCell>
                  <TableCell>{format(new Date(order.upload_date), "dd MMM yyyy")}</TableCell>
                  <TableCell className="text-right">{order.total_ordered_qty ?? order.total_quantity ?? 0}</TableCell>
                  <TableCell className="text-right text-green-700 font-medium">{order.total_received_qty ?? order.received_quantity ?? 0}</TableCell>
                  <TableCell className="text-right text-amber-700 font-medium">{order.pending_qty ?? order.pending_quantity ?? 0}</TableCell>
                  <TableCell className="text-right font-medium">{formatINR(order.total_ordered_value ?? order.total_value ?? order.total_amount ?? 0)}</TableCell>
                  <TableCell>{getStatusBadge(order.status)}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleViewOrder(order)}
                        className="h-8 w-8 p-0"
                        title="View Order"
                      >
                        <Eye className="h-4 w-4" />
                      </Button>
                      {order.status !== "completed" && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleOpenReceiptDialog(order)}
                          className="h-8 w-8 p-0 text-blue-600 hover:text-blue-700"
                          title="Record Receipt"
                        >
                          <Truck className="h-4 w-4" />
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDeleteOrder(order)}
                        className="h-8 w-8 p-0 text-red-600 hover:text-red-700 hover:bg-red-50"
                        title="Delete Order"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* View Order Sheet */}
      <Sheet open={isViewSheetOpen} onOpenChange={setIsViewSheetOpen}>
        <SheetContent className="sm:max-w-2xl overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Order Details</SheetTitle>
            <SheetDescription>Complete information about this order</SheetDescription>
          </SheetHeader>

          {selectedOrder && (
            <div className="mt-6 space-y-6">
              {/* Order Info */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-slate-600">Order Number</p>
                  <p className="font-medium">{selectedOrder.order_number}</p>
                </div>
                <div>
                  <p className="text-sm text-slate-600">Warehouse</p>
                  <p className="font-medium">{selectedOrder.warehouse_name || "N/A"}</p>
                </div>
                <div>
                  <p className="text-sm text-slate-600">Order Date</p>
                  <p className="font-medium">{format(new Date(selectedOrder.order_date), "dd MMM yyyy")}</p>
                </div>
                <div>
                  <p className="text-sm text-slate-600">Upload Date</p>
                  <p className="font-medium">{format(new Date(selectedOrder.upload_date), "dd MMM yyyy")}</p>
                </div>
                <div>
                  <p className="text-sm text-slate-600">Status</p>
                  <div className="mt-1">{getStatusBadge(selectedOrder.status)}</div>
                </div>
                <div>
                  <p className="text-sm text-slate-600">Total Amount</p>
                  <p className="font-medium text-lg">{formatINR(selectedOrder.total_ordered_value || selectedOrder.total_amount || 0)}</p>
                </div>
              </div>

              {/* Progress */}
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-slate-600">Progress</span>
                  <span className="font-medium">{selectedOrder.received_quantity} / {selectedOrder.total_quantity} items</span>
                </div>
                <div className="w-full bg-slate-200 rounded-full h-2">
                  <div
                    className="bg-green-600 h-2 rounded-full transition-all"
                    style={{
                      width: `${selectedOrder.total_quantity > 0 ? (selectedOrder.received_quantity / selectedOrder.total_quantity) * 100 : 0}%`
                    }}
                  />
                </div>
              </div>

              {/* Products */}
              <div>
                <h4 className="font-semibold mb-3">Products ({orderProducts.length})</h4>
                <div className="space-y-2">
                  {orderProducts.map((product) => (
                    <div key={product.id} className="p-3 border border-slate-200 rounded-lg">
                      <div className="flex justify-between items-start mb-2">
                        <div>
                          <p className="font-medium">{product.product_name}</p>
                          <p className="text-sm text-slate-600">{product.product_code}</p>
                        </div>
                        <Badge variant="outline" className={
                          product.quantity_pending === 0 ? "bg-green-50 text-green-700" :
                            product.quantity_received > 0 ? "bg-amber-50 text-amber-700" :
                              "bg-blue-50 text-blue-700"
                        }>
                          {product.quantity_pending === 0 ? "Complete" :
                            product.quantity_received > 0 ? "Partial" : "Pending"}
                        </Badge>
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-sm">
                        <div>
                          <p className="text-slate-600">Ordered</p>
                          <p className="font-medium">{product.quantity_ordered}</p>
                        </div>
                        <div>
                          <p className="text-slate-600">Received</p>
                          <p className="font-medium text-green-700">{product.quantity_received}</p>
                        </div>
                        <div>
                          <p className="text-slate-600">Pending</p>
                          <p className="font-medium text-amber-700">{product.quantity_pending}</p>
                        </div>
                      </div>
                      <div className="mt-2 text-sm">
                        <p className="text-slate-600">Unit Price: <span className="font-medium">{formatINR(product.unit_price)}</span></p>
                        <p className="text-slate-600">Total: <span className="font-medium">{formatINR(product.total_amount || (product.quantity_ordered * product.unit_price) || 0)}</span></p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {selectedOrder.notes && (
                <div>
                  <p className="text-sm text-slate-600">Notes</p>
                  <p className="mt-1">{selectedOrder.notes}</p>
                </div>
              )}
            </div>
          )}
        </SheetContent>
      </Sheet>

      {/* Receipt Dialog */}
      <Dialog open={isReceiptDialogOpen} onOpenChange={setIsReceiptDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader className="pb-4">
            <DialogTitle>Record Stock Receipt</DialogTitle>
          </DialogHeader>

          {selectedOrder && (
            <div className="space-y-6 px-1">
              <div className="p-4 bg-slate-50 rounded-lg">
                <p className="text-sm text-slate-600">Order: <span className="font-medium">{selectedOrder.order_number}</span></p>
                <p className="text-sm text-slate-600">Warehouse: <span className="font-medium">{selectedOrder.warehouse_name}</span></p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium mb-1.5 block">Receipt Type</label>
                  <Select value={receiptType} onValueChange={setReceiptType}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Courier">Courier</SelectItem>
                      <SelectItem value="Transport">Transport</SelectItem>
                      <SelectItem value="Other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {receiptType === "Courier" && (
                  <div>
                    <label className="text-sm font-medium mb-1.5 block">Courier Name</label>
                    <Input
                      value={courierName}
                      onChange={(e) => setCourierName(e.target.value)}
                      placeholder="Enter courier name"
                    />
                  </div>
                )}

                <div>
                  <label className="text-sm font-medium mb-1.5 block">Received Date</label>
                  <Input
                    type="date"
                    value={receivedDate}
                    onChange={(e) => setReceivedDate(e.target.value)}
                  />
                </div>
              </div>

              <div className="flex justify-between items-center">
                <h4 className="font-semibold">Products</h4>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={fillMaxForAll}
                >
                  Fill Max All
                </Button>
              </div>

              <div className="space-y-2 max-h-[300px] overflow-y-auto">
                {orderProducts.map((product) => (
                  <div key={product.id} className="p-3 border border-slate-200 rounded-lg">
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <p className="font-medium">{product.product_name}</p>
                        <p className="text-sm text-slate-600">{product.product_code}</p>
                        <p className="text-sm text-amber-700">Pending: {product.quantity_pending}</p>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => fillMaxForProduct(product.id)}
                      >
                        Fill Max
                      </Button>
                    </div>
                    <div>
                      <label className="text-sm font-medium mb-1 block">Received Quantity</label>
                      <Input
                        type="number"
                        min="0"
                        max={product.quantity_pending}
                        value={receiptValues[product.id] || "0"}
                        onChange={(e) => updateReceiptQty(product.id, e.target.value)}
                        placeholder="0"
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div>
                <label className="text-sm font-medium mb-1.5 block">Notes (Optional)</label>
                <Textarea
                  value={receiptNotes}
                  onChange={(e) => setReceiptNotes(e.target.value)}
                  placeholder="Add any notes about this receipt..."
                  rows={3}
                />
              </div>
            </div>
          )}

          <DialogFooter className="pt-6">
            <Button variant="outline" onClick={() => setIsReceiptDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSaveReceipt} disabled={isSaving}>
              {isSaving ? "Saving..." : "Save Receipt"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-600">
              <AlertCircle className="h-5 w-5" />
              Delete Order
            </DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <p className="text-sm text-slate-600 mb-4">
              Are you sure you want to delete this order? This action cannot be undone.
            </p>
            {orderToDelete && (
              <div className="bg-slate-50 p-3 rounded-lg">
                <div className="text-sm font-medium text-slate-900">
                  {orderToDelete.order_number}
                </div>
                <div className="text-sm text-slate-600">
                  {orderToDelete.warehouse_name} • {formatINR(orderToDelete.total_amount)}
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsDeleteDialogOpen(false)}
              disabled={isDeleting}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={confirmDeleteOrder}
              disabled={isDeleting}
              className="bg-red-600 hover:bg-red-700"
            >
              {isDeleting ? "Deleting..." : "Delete Order"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
