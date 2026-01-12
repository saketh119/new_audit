"use client"

import { useEffect, useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { formatINR } from "@/lib/currency"
import { Loader2, CheckCircle2, AlertTriangle, TrendingDown, TrendingUp, X, Info } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Search } from "lucide-react"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"

interface AuditDetailViewProps {
  auditId: string
  open: boolean
  onOpenChange: (open: boolean) => void
}

interface AuditHeader {
  id: string
  audit_date: string
  financial_year: string
  audit_period: string
  total_system_stock_qty: number
  total_physical_stock_qty: number
  total_system_value: number
  total_physical_value: number
  shortage_qty: number
  shortage_value: number
  excess_qty: number
  excess_value: number
  net_loss: number
  audit_status: string
  notes: string | null
}

interface ProductDetail {
  id: string
  product_id: string
  product_name: string
  product_code: string | null
  category: string | null
  system_qty: number
  physical_qty: number
  unbilled_qty: number
  staff_usage_qty: number
  warehouse_due_qty: number
  dynamic_qty: number
  courier_qty: number
  expired_damaged_qty: number
  variance_qty: number
  variance_value: number
  distributor_price: number
  variance_type: "shortage" | "excess" | "match"
}

interface AuditStatistics {
  total_products: number
  audited_items: number
  zero_loss_items: number
  mischievous_items: number
  shortage_items: number
  excess_items: number
  total_variance_value: number
  total_shortage_value: number
  total_excess_value: number
  mischievous_products: Array<{
    product_id: string
    product_name: string
    product_code: string | null
    variance_qty: number
    variance_value: number
    variance_type: string
  }>
}

export function AuditDetailView({ auditId, open, onOpenChange }: AuditDetailViewProps) {
  const [loading, setLoading] = useState(true)
  const [header, setHeader] = useState<AuditHeader | null>(null)
  const [products, setProducts] = useState<ProductDetail[]>([])
  const [statistics, setStatistics] = useState<AuditStatistics | null>(null)
  const [searchTerm, setSearchTerm] = useState("")
  const [varianceFilter, setVarianceFilter] = useState<"all" | "shortage" | "excess" | "match">("all")
  const [showMischievousProducts, setShowMischievousProducts] = useState(false)

  useEffect(() => {
    if (open && auditId) {
      fetchAuditDetails()
      fetchStatistics()
    }
  }, [open, auditId])

  const fetchAuditDetails = async () => {
    setLoading(true)
    try {
      const response = await fetch(`/api/audit/details/${auditId}`)
      const data = await response.json()
      if (data.success) {
        setHeader(data.data.header)
        setProducts(data.data.products || [])
      }
    } catch (error) {
      console.error("Failed to fetch audit details:", error)
    } finally {
      setLoading(false)
    }
  }

  const fetchStatistics = async () => {
    try {
      const response = await fetch(`/api/audit/statistics?audit_id=${auditId}`)
      const data = await response.json()
      if (data.success) {
        setStatistics(data.data)
      }
    } catch (error) {
      console.error("Failed to fetch statistics:", error)
    }
  }

  const filteredProducts = products.filter((p) => {
    const matchesSearch =
      p.product_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.product_code?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.category?.toLowerCase().includes(searchTerm.toLowerCase())

    const matchesVariance = varianceFilter === "all" || p.variance_type === varianceFilter

    return matchesSearch && matchesVariance
  })

  const getVarianceBadge = (type: string) => {
    switch (type) {
      case "shortage":
        return (
          <Badge variant="destructive" className="gap-1">
            <TrendingDown className="h-3 w-3" />
            Shortage
          </Badge>
        )
      case "excess":
        return (
          <Badge variant="default" className="gap-1 bg-blue-500">
            <TrendingUp className="h-3 w-3" />
            Excess.
          </Badge>
        )
      case "match":
        return (
          <Badge variant="default" className="gap-1 bg-green-500">
            <CheckCircle2 className="h-3 w-3" />
            Match
          </Badge>
        )
      default:
        return null
    }
  }

  if (loading) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-7xl max-h-[90vh]">
          <DialogHeader>
            <DialogTitle>Loading Audit Details...</DialogTitle>
          </DialogHeader>
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
          </div>
        </DialogContent>
      </Dialog>
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-7xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <div>
              <DialogTitle>Audit Details - {header?.audit_period}</DialogTitle>
              <DialogDescription>
                Audit Date: {header?.audit_date ? new Date(header.audit_date).toLocaleDateString() : ""}
              </DialogDescription>
            </div>
            <Badge variant={header?.audit_status === "completed" ? "default" : "secondary"}>
              {header?.audit_status}
            </Badge>
          </div>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {/* Statistics Cards - Graphs */}
          {statistics && (
            <div className="grid gap-4 md:grid-cols-3">
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium">Audited Items</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold text-blue-600">{statistics.audited_items}</div>
                  <p className="text-xs text-slate-500 mt-1">
                    Out of {statistics.total_products} total products
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium">Zero Loss Items</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold text-green-600">{statistics.zero_loss_items}</div>
                  <p className="text-xs text-slate-500 mt-1">
                    {((statistics.zero_loss_items / statistics.total_products) * 100).toFixed(1)}% accurate
                  </p>
                </CardContent>
              </Card>

              <Card
                className="cursor-pointer hover:bg-slate-50"
                onClick={() => setShowMischievousProducts(!showMischievousProducts)}
              >
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium flex items-center justify-between">
                    Mischievous Items
                    <AlertTriangle className="h-4 w-4 text-orange-600" />
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold text-orange-600">{statistics.mischievous_items}</div>
                  <p className="text-xs text-slate-500 mt-1">Click to view list</p>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Mischievous Products List */}
          {showMischievousProducts && statistics?.mischievous_products && (
            <Card className="border-orange-200 bg-orange-50">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm">Mischievous Products</CardTitle>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowMischievousProducts(false)}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {statistics.mischievous_products.map((p, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between p-2 bg-white rounded border text-sm"
                    >
                      <div>
                        <span className="font-medium">{p.product_name}</span>
                        {p.product_code && (
                          <span className="text-slate-500 ml-2">({p.product_code})</span>
                        )}
                      </div>
                      <div className="flex items-center gap-3">
                        <span className={p.variance_type === "shortage" ? "text-red-600" : "text-blue-600"}>
                          {p.variance_type === "shortage" ? "-" : "+"}
                          {Math.abs(p.variance_qty)}
                        </span>
                        <span className="font-medium">{formatINR(Math.abs(p.variance_value))}</span>
                        {getVarianceBadge(p.variance_type)}
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Summary Cards */}
          <div className="grid gap-4 md:grid-cols-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-slate-600">System Stock</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-xl font-bold">{header?.total_system_stock_qty?.toFixed(2)}</div>
                <div className="text-sm text-slate-600 mt-1">
                  {formatINR(header?.total_system_value || 0)}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-slate-600">Physical Stock</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-xl font-bold">{header?.total_physical_stock_qty?.toFixed(2)}</div>
                <div className="text-sm text-slate-600 mt-1">
                  {formatINR(header?.total_physical_value || 0)}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-slate-600">Shortage</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-xl font-bold text-red-600">
                  {statistics?.shortage_items || 0} items
                </div>
                <div className="text-sm text-slate-600 mt-1">
                  {formatINR(header?.shortage_value || 0)}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-slate-600">Excess</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-xl font-bold text-blue-600">
                  {statistics?.excess_items || 0} items
                </div>
                <div className="text-sm text-slate-600 mt-1">
                  {formatINR(header?.excess_value || 0)}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Filters */}
          <div className="flex gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                placeholder="Search products..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
            <div className="flex gap-2">
              {["all", "shortage", "excess", "match"].map((filter) => (
                <Button
                  key={filter}
                  variant={varianceFilter === filter ? "default" : "outline"}
                  size="sm"
                  onClick={() => setVarianceFilter(filter as any)}
                >
                  {filter.charAt(0).toUpperCase() + filter.slice(1)}
                </Button>
              ))}
            </div>
          </div>

          {/* Audit Formula Explanation */}
          <Card className="bg-gradient-to-r from-blue-50 to-indigo-50 border-blue-200">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <Info className="h-4 w-4 text-blue-600" />
                Audit Calculation Formula
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-sm space-y-1 text-slate-700">
                <p><strong>Step 1:</strong> Physical Stock = Store Stock + Unbilled + Staff Usage + Warehouse Due</p>
                <p><strong>Step 2:</strong> Final Physical = Physical Stock − Customer Due</p>
                <p><strong>Step 3:</strong> Audit Difference = System Stock (Opening) − Final Physical Stock</p>
                <p className="text-xs text-slate-500 mt-2">Positive difference = Shortage (Loss) | Negative difference = Excess (Gain)</p>
              </div>
            </CardContent>
          </Card>

          {/* Product Details Table */}
          <div className="rounded-md border overflow-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product</TableHead>
                  <TableHead className="text-right">System Qty</TableHead>
                  <TableHead className="text-right">Store Stock</TableHead>
                  <TableHead className="text-right">Unbilled</TableHead>
                  <TableHead className="text-right">Staff Used</TableHead>
                  <TableHead className="text-right">WH Due</TableHead>
                  <TableHead className="text-right">Cust Due</TableHead>
                  <TableHead className="text-right">Final Physical</TableHead>
                  <TableHead className="text-right">Variance</TableHead>
                  <TableHead className="text-right">Value</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-center">Info</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredProducts.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={12} className="text-center py-8 text-slate-500">
                      No products found
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredProducts.map((product) => {
                    // Calculate components for explanation
                    const storeStock = product.courier_qty || 0
                    const unbilled = product.unbilled_qty || 0
                    const staffUsed = product.staff_usage_qty || 0
                    const warehouseDue = product.warehouse_due_qty || 0
                    const customerDue = product.dynamic_qty || 0
                    const physicalStock = storeStock + unbilled + staffUsed + warehouseDue
                    const finalPhysical = physicalStock - customerDue
                    
                    return (
                      <TableRow key={product.product_id}>
                        <TableCell>
                          <div>
                            <div className="font-medium">{product.product_name}</div>
                            <div className="text-sm text-slate-500">
                              {product.product_code} {product.category && `• ${product.category}`}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="text-right font-medium">{product.system_qty?.toFixed(2) || '0.00'}</TableCell>
                        <TableCell className="text-right text-blue-600">{storeStock.toFixed(2)}</TableCell>
                        <TableCell className="text-right">{unbilled.toFixed(2)}</TableCell>
                        <TableCell className="text-right">{staffUsed.toFixed(2)}</TableCell>
                        <TableCell className="text-right">{warehouseDue.toFixed(2)}</TableCell>
                        <TableCell className="text-right text-orange-600">{customerDue.toFixed(2)}</TableCell>
                        <TableCell className="text-right font-medium">{product.physical_qty?.toFixed(2) || finalPhysical.toFixed(2)}</TableCell>
                        <TableCell className="text-right">
                          <span className={product.variance_qty > 0 ? "text-red-600 font-bold" : product.variance_qty < 0 ? "text-blue-600 font-bold" : "text-green-600"}>
                            {product.variance_qty > 0 ? "-" : product.variance_qty < 0 ? "+" : ""}
                            {Math.abs(product.variance_qty || 0).toFixed(2)}
                          </span>
                        </TableCell>
                        <TableCell className="text-right">
                          {formatINR(Math.abs(product.variance_value || 0))}
                        </TableCell>
                        <TableCell>{getVarianceBadge(product.variance_type)}</TableCell>
                        <TableCell className="text-center">
                          <TooltipProvider>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button variant="ghost" size="sm">
                                  <Info className="h-4 w-4 text-slate-400" />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent side="left" className="max-w-sm p-3">
                                <div className="text-xs space-y-1">
                                  <p className="font-bold text-slate-700 mb-2">Calculation Breakdown:</p>
                                  <p>• Store Stock: <span className="font-mono">{storeStock.toFixed(2)}</span></p>
                                  <p>• + Unbilled: <span className="font-mono">{unbilled.toFixed(2)}</span></p>
                                  <p>• + Staff Used: <span className="font-mono">{staffUsed.toFixed(2)}</span></p>
                                  <p>• + Warehouse Due: <span className="font-mono">{warehouseDue.toFixed(2)}</span></p>
                                  <p className="border-t pt-1">= Physical Stock: <span className="font-mono font-bold">{physicalStock.toFixed(2)}</span></p>
                                  <p>• − Customer Due: <span className="font-mono">{customerDue.toFixed(2)}</span></p>
                                  <p className="border-t pt-1">= Final Physical: <span className="font-mono font-bold">{finalPhysical.toFixed(2)}</span></p>
                                  <p className="border-t pt-1 mt-2">System Stock: <span className="font-mono">{product.system_qty?.toFixed(2) || '0.00'}</span></p>
                                  <p className={`font-bold ${product.variance_qty > 0 ? 'text-red-600' : product.variance_qty < 0 ? 'text-blue-600' : 'text-green-600'}`}>
                                    Difference: {product.variance_qty > 0 ? '-' : '+'}{Math.abs(product.variance_qty || 0).toFixed(2)} 
                                    ({product.variance_qty > 0 ? 'Shortage' : product.variance_qty < 0 ? 'Excess' : 'Match'})
                                  </p>
                                </div>
                              </TooltipContent>
                            </Tooltip>
                          </TooltipProvider>
                        </TableCell>
                      </TableRow>
                    )
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
