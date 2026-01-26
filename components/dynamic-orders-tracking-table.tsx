"use client"

import React, { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Search, ChevronDown, ChevronUp, Package, TrendingUp, Clock, CheckCircle } from "lucide-react"
import { supabase } from "@/lib/supabase/client"
import { toast } from "sonner"
import { formatINR } from "@/lib/currency"

interface DynamicOrder {
  id: string
  order_number: string
  warehouse_name: string
  order_date: string
  upload_date: string
  received_type: string | null
  courier_name: string | null
  received_date: string | null
  status: string
  total_products: number
  total_ordered_qty: number
  total_received_qty: number
  total_ordered_value: number
  total_received_value: number
  has_mismatch: boolean
  pending_qty: number
  pending_value: number
  receipt_percentage: number
  notes: string | null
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
  ordered_value: number
  received_value: number
  has_mismatch: boolean
}

export function DynamicOrdersTrackingTable() {
  const [orders, setOrders] = useState<DynamicOrder[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null)
  const [orderProducts, setOrderProducts] = useState<Record<string, OrderProduct[]>>({})

  useEffect(() => {
    loadOrders()
  }, [])

  const loadOrders = async () => {
    setIsLoading(true)

    const { data, error } = await supabase
      .from("vw_dynamic_orders_detail")
      .select("*")
      .order("order_date", { ascending: false })
      .order("created_at", { ascending: false })

    if (error) {
      toast.error("Failed to load orders")
      console.error("Error loading orders:", error?.message || JSON.stringify(error))
    } else {
      setOrders(data || [])
    }

    setIsLoading(false)
  }

  const loadOrderProducts = async (orderId: string) => {
    if (orderProducts[orderId]) return // Already loaded

    const { data, error } = await supabase
      .from("dynamic_order_products")
      .select(`
        id,
        product_id,
        quantity_ordered,
        quantity_received,
        quantity_pending,
        unit_price,
        ordered_value,
        received_value,
        has_mismatch,
        products (
          name,
          product_code
        )
      `)
      .eq("order_id", orderId)

    if (error) {
      toast.error("Failed to load order products")
      console.error("Error loading order products for", orderId, ":", error?.message || JSON.stringify(error))
      return
    }

    const formattedProducts: OrderProduct[] = (data || []).map(p => {
      const product = Array.isArray(p.products) ? p.products[0] : p.products
      return {
        id: p.id,
        product_id: p.product_id,
        product_name: product?.name || "",
        product_code: product?.product_code || "",
        quantity_ordered: p.quantity_ordered,
        quantity_received: p.quantity_received,
        quantity_pending: p.quantity_pending,
        unit_price: p.unit_price,
        ordered_value: p.ordered_value,
        received_value: p.received_value,
        has_mismatch: p.has_mismatch
      }
    })

    setOrderProducts(prev => ({ ...prev, [orderId]: formattedProducts }))
  }

  const toggleExpand = async (orderId: string) => {
    if (expandedOrderId === orderId) {
      setExpandedOrderId(null)
    } else {
      setExpandedOrderId(orderId)
      await loadOrderProducts(orderId)
    }
  }

  const getStatusBadge = (status: string) => {
    const config = {
      "Ordered": { variant: "secondary" as const, className: "bg-blue-100 text-blue-800" },
      "Partially Received": { variant: "secondary" as const, className: "bg-yellow-100 text-yellow-800" },
      "Fully Received": { variant: "secondary" as const, className: "bg-green-100 text-green-800" },
      "Cancelled": { variant: "secondary" as const, className: "bg-red-100 text-red-800" }
    }

    const { variant, className } = config[status as keyof typeof config] || config["Ordered"]

    return (
      <Badge variant={variant} className={className}>
        {status}
      </Badge>
    )
  }

  const filteredOrders = orders.filter(order => {
    const matchesSearch =
      order.order_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
      order.warehouse_name.toLowerCase().includes(searchQuery.toLowerCase())

    const matchesStatus = statusFilter === "all" || order.status === statusFilter

    return matchesSearch && matchesStatus
  })

  const stats = {
    totalOrders: orders.length,
    ordered: orders.filter(o => o.status === "Ordered").length,
    partiallyReceived: orders.filter(o => o.status === "Partially Received").length,
    fullyReceived: orders.filter(o => o.status === "Fully Received").length,
    totalPending: orders.reduce((sum, o) => sum + o.pending_value, 0)
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-12">
        <div className="text-center space-y-3">
          <div className="animate-spin h-8 w-8 border-4 border-blue-600 border-t-transparent rounded-full mx-auto"></div>
          <p className="text-slate-600">Loading orders...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <Package className="h-8 w-8 text-slate-400" />
              <div>
                <p className="text-sm text-slate-600">Total Orders</p>
                <p className="text-2xl font-bold">{stats.totalOrders}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <Clock className="h-8 w-8 text-blue-500" />
              <div>
                <p className="text-sm text-slate-600">Ordered</p>
                <p className="text-2xl font-bold text-blue-600">{stats.ordered}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <TrendingUp className="h-8 w-8 text-yellow-500" />
              <div>
                <p className="text-sm text-slate-600">Partial</p>
                <p className="text-2xl font-bold text-yellow-600">{stats.partiallyReceived}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <CheckCircle className="h-8 w-8 text-green-500" />
              <div>
                <p className="text-sm text-slate-600">Completed</p>
                <p className="text-2xl font-bold text-green-600">{stats.fullyReceived}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div>
              <p className="text-sm text-slate-600">Pending Value</p>
              <p className="text-xl font-bold text-orange-600">{formatINR(stats.totalPending)}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            placeholder="Search by order number or warehouse..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>

        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-full sm:w-64">
            <SelectValue placeholder="Filter by status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="Ordered">Ordered</SelectItem>
            <SelectItem value="Partially Received">Partially Received</SelectItem>
            <SelectItem value="Fully Received">Fully Received</SelectItem>
            <SelectItem value="Cancelled">Cancelled</SelectItem>
          </SelectContent>
        </Select>

        <Button onClick={loadOrders} variant="outline">
          Refresh
        </Button>
      </div>

      {/* Orders Table */}
      {filteredOrders.length === 0 ? (
        <Card>
          <CardContent className="p-12 text-center">
            <Package className="h-12 w-12 text-slate-300 mx-auto mb-3" />
            <p className="text-slate-600">No orders found</p>
          </CardContent>
        </Card>
      ) : (
        <div className="border rounded-lg overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-12"></TableHead>
                <TableHead>Order Number</TableHead>
                <TableHead>Warehouse</TableHead>
                <TableHead>Order Date</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Products</TableHead>
                <TableHead className="text-right">Ordered Qty</TableHead>
                <TableHead className="text-right">Received Qty</TableHead>
                <TableHead className="text-right">Progress</TableHead>
                <TableHead className="text-right">Pending Value</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredOrders.map((order) => (
                <React.Fragment key={order.id}>
                  <TableRow className="cursor-pointer hover:bg-slate-50" onClick={() => toggleExpand(order.id)}>
                    <TableCell>
                      {expandedOrderId === order.id ? (
                        <ChevronUp className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                    </TableCell>
                    <TableCell>
                      <div>
                        <p className="font-medium">{order.order_number}</p>
                        {order.received_date && (
                          <p className="text-xs text-slate-500">
                            Received: {new Date(order.received_date).toLocaleDateString()}
                          </p>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>{order.warehouse_name}</TableCell>
                    <TableCell>{new Date(order.order_date).toLocaleDateString()}</TableCell>
                    <TableCell>{getStatusBadge(order.status)}</TableCell>
                    <TableCell className="text-right">{order.total_products}</TableCell>
                    <TableCell className="text-right">{order.total_ordered_qty.toFixed(2)}</TableCell>
                    <TableCell className="text-right">{order.total_received_qty.toFixed(2)}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        <div className="w-20 bg-slate-200 rounded-full h-2">
                          <div
                            className="bg-blue-600 h-2 rounded-full"
                            style={{ width: `${Math.min(order.receipt_percentage, 100)}%` }}
                          />
                        </div>
                        <span className="text-sm text-slate-600 w-12 text-right">
                          {order.receipt_percentage.toFixed(0)}%
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-medium text-orange-600">
                      {formatINR(order.pending_value)}
                    </TableCell>
                  </TableRow>

                  {/* Expanded Row - Products */}
                  {expandedOrderId === order.id && orderProducts[order.id] && (
                    <TableRow>
                      <TableCell colSpan={10} className="bg-slate-50 p-0">
                        <div className="p-4">
                          <h4 className="font-semibold mb-3">Order Products</h4>
                          <div className="border rounded-lg overflow-hidden bg-white">
                            <Table>
                              <TableHeader>
                                <TableRow>
                                  <TableHead>Product</TableHead>
                                  <TableHead className="text-right">Unit Price</TableHead>
                                  <TableHead className="text-right">Ordered</TableHead>
                                  <TableHead className="text-right">Received</TableHead>
                                  <TableHead className="text-right">Pending</TableHead>
                                  <TableHead className="text-right">Ordered Value</TableHead>
                                  <TableHead className="text-right">Received Value</TableHead>
                                </TableRow>
                              </TableHeader>
                              <TableBody>
                                {orderProducts[order.id].map((product) => (
                                  <TableRow key={product.id}>
                                    <TableCell>
                                      <div>
                                        <p className="font-medium">{product.product_name}</p>
                                        <p className="text-sm text-slate-500">{product.product_code}</p>
                                      </div>
                                    </TableCell>
                                    <TableCell className="text-right">{formatINR(product.unit_price)}</TableCell>
                                    <TableCell className="text-right">{product.quantity_ordered.toFixed(2)}</TableCell>
                                    <TableCell className="text-right text-green-600 font-medium">
                                      {product.quantity_received.toFixed(2)}
                                    </TableCell>
                                    <TableCell className="text-right text-orange-600 font-medium">
                                      {product.quantity_pending.toFixed(2)}
                                    </TableCell>
                                    <TableCell className="text-right">{formatINR(product.ordered_value)}</TableCell>
                                    <TableCell className="text-right text-green-600 font-medium">
                                      {formatINR(product.received_value)}
                                    </TableCell>
                                  </TableRow>
                                ))}
                              </TableBody>
                            </Table>
                          </div>

                          {order.notes && (
                            <div className="mt-3 p-3 bg-blue-50 rounded-lg border border-blue-200">
                              <p className="text-sm text-slate-700">
                                <strong>Notes:</strong> {order.notes}
                              </p>
                            </div>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                </React.Fragment>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  )
}
