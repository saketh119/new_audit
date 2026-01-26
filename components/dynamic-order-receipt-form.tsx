"use client"

import React, { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Search, Package, AlertTriangle, CheckCircle2, Save } from "lucide-react"
import { supabase } from "@/lib/supabase/client"
import { toast } from "sonner"
import { formatINR } from "@/lib/currency"

interface PendingOrder {
  id: string
  order_number: string
  warehouse_name: string
  order_date: string
  total_products: number
  total_ordered_qty: number
  total_ordered_value: number
  pending_qty: number
  pending_value: number
}

interface OrderProduct {
  id: string
  product_id: string
  product_name: string
  product_code: string
  quantity_ordered: number
  quantity_received: number
  quantity_pending: number
  unit_price: number
  received_qty_input: number
}

export function DynamicOrderReceiptForm() {
  const [pendingOrders, setPendingOrders] = useState<PendingOrder[]>([])
  const [selectedOrderId, setSelectedOrderId] = useState("")
  const [orderProducts, setOrderProducts] = useState<OrderProduct[]>([])

  // Receipt details
  const [receivedType, setReceivedType] = useState<string>("")
  const [courierName, setCourierName] = useState("")
  const [lrToiNumber, setLrToiNumber] = useState("")
  const [dispatchDate, setDispatchDate] = useState("")
  const [receivedDate, setReceivedDate] = useState(new Date().toISOString().split("T")[0])
  const [stockCheckedDate, setStockCheckedDate] = useState(new Date().toISOString().split("T")[0])
  const [notes, setNotes] = useState("")
  const [hasShortage, setHasShortage] = useState(false)

  const [isSaving, setIsSaving] = useState(false)
  const [isLoadingProducts, setIsLoadingProducts] = useState(false)

  useEffect(() => {
    loadPendingOrders()
  }, [])

  useEffect(() => {
    if (selectedOrderId) {
      loadOrderProducts(selectedOrderId)
    } else {
      setOrderProducts([])
    }
  }, [selectedOrderId])

  const loadPendingOrders = async () => {
    const { data, error } = await supabase
      .from("vw_dynamic_orders_detail")
      .select("*")
      .in("status", ["Ordered", "Partially Received"])
      .order("order_date", { ascending: false })

    if (error) {
      toast.error("Failed to load pending orders")
      console.error(error)
      return
    }

    setPendingOrders(data || [])
  }

  const loadOrderProducts = async (orderId: string) => {
    setIsLoadingProducts(true)

    const { data, error } = await supabase
      .from("dynamic_order_products")
      .select(`
        id,
        product_id,
        quantity_ordered,
        quantity_received,
        quantity_pending,
        unit_price,
        products (
          name,
          product_code
        )
      `)
      .eq("order_id", orderId)
      .gt("quantity_pending", 0) // Only show products with pending quantity

    if (error) {
      toast.error("Failed to load order products")
      console.error("Load products error:", error)
      setIsLoadingProducts(false)
      return
    }

    if (!data) {
      console.error("No data returned from query")
      setOrderProducts([])
      setIsLoadingProducts(false)
      return
    }

    const formattedProducts: OrderProduct[] = data.map((p: any) => {
      // Handle both possible data structures (Supabase joins can return object or array)
      const productData = Array.isArray(p.products) ? p.products[0] : p.products
      const productName = productData?.name || productData?.product_name || "Unknown Product"
      const productCode = productData?.product_code || ""

      return {
        id: p.id,
        product_id: p.product_id,
        product_name: productName,
        product_code: productCode,
        quantity_ordered: p.quantity_ordered || 0,
        quantity_received: p.quantity_received || 0,
        quantity_pending: p.quantity_pending || 0,
        unit_price: p.unit_price || 0,
        received_qty_input: 0 // Default to 0 for manual entry
      }
    })

    setOrderProducts(formattedProducts)
    setIsLoadingProducts(false)
  }

  const updateReceivedQty = (productId: string, qty: number) => {
    setOrderProducts(prev => prev.map(p => {
      if (p.id === productId) {
        // Prevent negative and over-receipt
        const maxQty = p.quantity_pending
        const validQty = Math.max(0, Math.min(qty, maxQty))
        return { ...p, received_qty_input: validQty }
      }
      return p
    }))
  }

  const fillMaxForProduct = (productId: string) => {
    setOrderProducts(prev => prev.map(p => {
      if (p.id === productId) {
        return { ...p, received_qty_input: p.quantity_pending }
      }
      return p
    }))
  }

  const fillMaxForAll = () => {
    setOrderProducts(prev => prev.map(p => ({
      ...p,
      received_qty_input: p.quantity_pending
    })))
  }

  // Check if there's a shortage (receiving less than pending)
  const checkForShortage = () => {
    return orderProducts.some(p => p.received_qty_input > 0 && p.received_qty_input < p.quantity_pending)
  }

  const handleSaveReceipt = async () => {
    if (!selectedOrderId) {
      toast.error("Please select an order")
      return
    }

    if (!receivedType) {
      toast.error("Please select received type")
      return
    }

    if (!receivedDate) {
      toast.error("Please enter received date")
      return
    }

    const productsToUpdate = orderProducts.filter(p => p.received_qty_input > 0)

    if (productsToUpdate.length === 0) {
      toast.error("Please enter received quantities")
      return
    }

    setIsSaving(true)

    try {
      const user = (await supabase.auth.getUser()).data.user
      const selectedOrder = pendingOrders.find(o => o.id === selectedOrderId)

      // 1. Update each product's received quantity
      for (const product of productsToUpdate) {
        const newReceivedQty = product.quantity_received + product.received_qty_input

        const { error: updateError } = await supabase
          .from("dynamic_order_products")
          .update({
            quantity_received: newReceivedQty,
            has_mismatch: newReceivedQty !== product.quantity_ordered
          })
          .eq("id", product.id)

        if (updateError) throw updateError

        // 2. Log the receipt
        const { error: logError } = await supabase
          .from("dynamic_order_receipt_logs")
          .insert({
            order_id: selectedOrderId,
            product_id: product.product_id,
            quantity_received: product.received_qty_input,
            received_date: receivedDate,
            received_by: user?.id,
            notes: notes
          })

        if (logError) throw logError
      }

      // 3. Check for shortages and create Warehouse Due entries automatically
      const shortageProducts = orderProducts.filter(p =>
        p.received_qty_input > 0 && p.received_qty_input < p.quantity_pending
      )

      if (shortageProducts.length > 0) {
        // Create a Warehouse Due entry for the shortage
        const totalShortageQty = shortageProducts.reduce((sum, p) => sum + (p.quantity_pending - p.received_qty_input), 0)
        const totalShortageValue = shortageProducts.reduce((sum, p) => sum + ((p.quantity_pending - p.received_qty_input) * p.unit_price), 0)

        const { data: dueEntry, error: dueError } = await supabase
          .from("warehouse_due")
          .insert({
            due_type: "shortage_after_receive_loose",
            warehouse_name: selectedOrder?.warehouse_name || "Unknown",
            dispatch_date: dispatchDate || receivedDate,
            stock_received_date: receivedDate,
            stock_checked_date: stockCheckedDate,
            toi_number: lrToiNumber || null,
            courier_name: courierName || null,
            total_quantity: totalShortageQty,
            total_value: totalShortageValue,
            recovery_status: "pending",
            audit_classification: "warehouse_due",
            included_in_audit: true,
            notes: `Auto-created from Order ${selectedOrder?.order_number}. Shortage during receipt.`,
            created_by: user?.id
          })
          .select("id")
          .single()

        if (dueError) {
          console.error("Warehouse due creation error:", dueError)
          // Don't throw - continue with receipt even if due entry fails
          toast.warning("Shortage detected but failed to create due entry. Please add manually.")
        } else if (dueEntry) {
          // Add shortage products to warehouse_due_products
          const shortageProductInserts = shortageProducts.map(p => ({
            warehouse_due_id: dueEntry.id,
            product_id: p.product_id,
            product_name: p.product_name,
            product_code: p.product_code,
            quantity: p.quantity_pending - p.received_qty_input,
            unit_price: p.unit_price
          }))

          const { error: productsError } = await supabase
            .from("warehouse_due_products")
            .insert(shortageProductInserts)

          if (productsError) {
            console.error("Shortage products insert error:", productsError)
          } else {
            toast.info(`Shortage of ${totalShortageQty} units recorded in Warehouse Due for audit`)
          }
        }
      }

      // 4. Update order header with receipt details
      const { error: orderError } = await supabase
        .from("dynamic_warehouse_orders")
        .update({
          received_type: receivedType,
          courier_name: (receivedType === "Courier" || receivedType === "Transport") ? courierName : null,
          lr_toi_number: lrToiNumber || null,
          dispatch_date: dispatchDate || null,
          received_date: receivedDate,
          stock_checked_date: stockCheckedDate
        })
        .eq("id", selectedOrderId)

      if (orderError) throw orderError

      toast.success("Stock receipt recorded successfully")

      // Reset form
      setSelectedOrderId("")
      setReceivedType("")
      setCourierName("")
      setLrToiNumber("")
      setDispatchDate("")
      setReceivedDate(new Date().toISOString().split("T")[0])
      setStockCheckedDate(new Date().toISOString().split("T")[0])
      setNotes("")
      setOrderProducts([])

      await loadPendingOrders()

    } catch (err: any) {
      console.error("Save receipt error:", err)
      toast.error(err.message || "Failed to save receipt")
    } finally {
      setIsSaving(false)
    }
  }

  const selectedOrder = pendingOrders.find(o => o.id === selectedOrderId)

  const totals = {
    totalReceiving: orderProducts.reduce((sum, p) => sum + p.received_qty_input, 0),
    totalValue: orderProducts.reduce((sum, p) => sum + (p.received_qty_input * p.unit_price), 0),
    totalPending: orderProducts.reduce((sum, p) => sum + (p.quantity_pending - p.received_qty_input), 0)
  }

  return (
    <div className="space-y-6">
      {/* Order Selection */}
      <Card>
        <CardHeader>
          <CardTitle>Select Order</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Pending Order *</Label>
            <Select value={selectedOrderId} onValueChange={setSelectedOrderId}>
              <SelectTrigger>
                <SelectValue placeholder="Select order to record receipt" />
              </SelectTrigger>
              <SelectContent>
                {pendingOrders.map(order => (
                  <SelectItem key={order.id} value={order.id}>
                    {order.order_number} - {order.warehouse_name} ({new Date(order.order_date).toLocaleDateString()}) - Pending: {formatINR(order.pending_value)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {selectedOrder && (
            <div className="p-4 bg-slate-50 rounded-lg border border-slate-200 grid grid-cols-2 md:grid-cols-4 gap-4">
              <div>
                <p className="text-sm text-slate-600">Order Number</p>
                <p className="font-semibold">{selectedOrder.order_number}</p>
              </div>
              <div>
                <p className="text-sm text-slate-600">Warehouse</p>
                <p className="font-semibold">{selectedOrder.warehouse_name}</p>
              </div>
              <div>
                <p className="text-sm text-slate-600">Pending Qty</p>
                <p className="font-semibold text-orange-600">{selectedOrder.pending_qty.toFixed(2)}</p>
              </div>
              <div>
                <p className="text-sm text-slate-600">Pending Value</p>
                <p className="font-semibold text-orange-600">{formatINR(selectedOrder.pending_value)}</p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Receipt Details */}
      {selectedOrderId && (
        <Card>
          <CardHeader>
            <CardTitle>Receipt Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label>Received Type *</Label>
                <Select value={receivedType} onValueChange={setReceivedType}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Courier">Courier</SelectItem>
                    <SelectItem value="Transport">Transport</SelectItem>
                    <SelectItem value="Direct Pickup">Direct Pickup</SelectItem>
                    <SelectItem value="Other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {(receivedType === "Courier" || receivedType === "Transport") && (
                <div className="space-y-2">
                  <Label>{receivedType === "Courier" ? "Courier Name" : "Transport Name"}</Label>
                  <Input
                    placeholder={`Enter ${receivedType.toLowerCase()} name`}
                    value={courierName}
                    onChange={(e) => setCourierName(e.target.value)}
                  />
                </div>
              )}

              {(receivedType === "Courier" || receivedType === "Transport") && (
                <div className="space-y-2">
                  <Label>LR / TOI Number</Label>
                  <Input
                    placeholder="Enter LR or TOI number"
                    value={lrToiNumber}
                    onChange={(e) => setLrToiNumber(e.target.value)}
                  />
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label>Dispatch Date</Label>
                <Input
                  type="date"
                  value={dispatchDate}
                  onChange={(e) => setDispatchDate(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label>Received Date *</Label>
                <Input
                  type="date"
                  value={receivedDate}
                  onChange={(e) => setReceivedDate(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label>Stock Checked Date *</Label>
                <Input
                  type="date"
                  value={stockCheckedDate}
                  onChange={(e) => setStockCheckedDate(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Notes</Label>
              <Textarea
                placeholder="Optional notes about this receipt..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={2}
              />
            </div>
          </CardContent>
        </Card>
      )}

      {/* Products Receipt Entry */}
      {selectedOrderId && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Products to Receive</CardTitle>
              <Button variant="outline" size="sm" onClick={fillMaxForAll}>
                Fill Max for All
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {isLoadingProducts ? (
              <div className="flex items-center justify-center p-12">
                <div className="text-center space-y-3">
                  <div className="animate-spin h-8 w-8 border-4 border-blue-600 border-t-transparent rounded-full mx-auto"></div>
                  <p className="text-slate-600">Loading products...</p>
                </div>
              </div>
            ) : orderProducts.length === 0 ? (
              <div className="p-12 text-center">
                <Package className="h-12 w-12 text-slate-300 mx-auto mb-3" />
                <p className="text-slate-600">All products have been fully received</p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="border rounded-lg overflow-hidden">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Product</TableHead>
                        <TableHead className="text-right">Ordered</TableHead>
                        <TableHead className="text-right">Already Received</TableHead>
                        <TableHead className="text-right">Pending</TableHead>
                        <TableHead className="w-40">Receiving Now</TableHead>
                        <TableHead className="text-right">Unit Price</TableHead>
                        <TableHead className="text-right">Value</TableHead>
                        <TableHead className="w-24"></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {orderProducts.map((product) => (
                        <TableRow key={product.id}>
                          <TableCell>
                            <div>
                              <p className="font-medium">{product.product_name}</p>
                              <p className="text-sm text-slate-500">{product.product_code}</p>
                            </div>
                          </TableCell>
                          <TableCell className="text-right">{product.quantity_ordered.toFixed(2)}</TableCell>
                          <TableCell className="text-right text-green-600">{product.quantity_received.toFixed(2)}</TableCell>
                          <TableCell className="text-right text-orange-600 font-medium">
                            {product.quantity_pending.toFixed(2)}
                          </TableCell>
                          <TableCell>
                            <Input
                              type="number"
                              min="0"
                              max={product.quantity_pending}
                              step="0.01"
                              value={product.received_qty_input}
                              onChange={(e) => updateReceivedQty(product.id, parseFloat(e.target.value) || 0)}
                              className="w-full"
                            />
                          </TableCell>
                          <TableCell className="text-right">{formatINR(product.unit_price)}</TableCell>
                          <TableCell className="text-right font-medium text-blue-600">
                            {formatINR(product.received_qty_input * product.unit_price)}
                          </TableCell>
                          <TableCell>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => fillMaxForProduct(product.id)}
                            >
                              Fill Max
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                {/* Totals */}
                <div className="p-4 bg-slate-50 rounded-lg border border-slate-200">
                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <p className="text-sm text-slate-600">Total Receiving Now</p>
                      <p className="text-xl font-bold text-blue-600">{totals.totalReceiving.toFixed(2)}</p>
                    </div>
                    <div>
                      <p className="text-sm text-slate-600">Receiving Value</p>
                      <p className="text-xl font-bold text-blue-600">{formatINR(totals.totalValue)}</p>
                    </div>
                    <div>
                      <p className="text-sm text-slate-600">Will Remain Pending</p>
                      <p className="text-xl font-bold text-orange-600">{totals.totalPending.toFixed(2)}</p>
                    </div>
                  </div>
                </div>

                {totals.totalPending > 0 && (
                  <div className="flex items-start gap-3 p-4 bg-yellow-50 rounded-lg border border-yellow-200">
                    <AlertTriangle className="h-5 w-5 text-yellow-600 mt-0.5" />
                    <div className="flex-1">
                      <p className="font-medium text-yellow-900">Partial Receipt</p>
                      <p className="text-sm text-yellow-700">
                        This will be a partial receipt. Remaining quantity will be tracked as pending.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Actions */}
      {selectedOrderId && orderProducts.length > 0 && (
        <div className="flex justify-end gap-3">
          <Button
            variant="outline"
            onClick={() => {
              setSelectedOrderId("")
              setReceivedType("")
              setCourierName("")
              setNotes("")
            }}
          >
            Cancel
          </Button>
          <Button
            onClick={handleSaveReceipt}
            disabled={isSaving || !receivedType || totals.totalReceiving === 0}
          >
            <Save className="h-4 w-4 mr-2" />
            {isSaving ? "Saving Receipt..." : "Save Receipt"}
          </Button>
        </div>
      )}
    </div>
  )
}
