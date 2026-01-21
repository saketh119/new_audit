"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Search, FileDown, TrendingUp, TrendingDown, Package, AlertCircle, Upload, FileSpreadsheet } from "lucide-react"
import { IndianRupee } from "@/components/ui/rupee-icon"
import { formatINR } from "@/lib/currency"
import { useRouter } from "next/navigation"
import { ExcelStockUpload } from "@/components/excel-stock-upload"

interface Product {
  id: string
  name: string
  product_code: string | null
  category: string | null
  current_stock: number
  purchase_price: number
  unit: string
}

interface AuditProduct {
  product: Product
  system_qty: number
  physical_qty: number
  unbilled_qty: number
  staff_usage_qty: number
  warehouse_due_qty: number
  variance_qty: number
  variance_value: number
  status: 'match' | 'shortage' | 'excess'
}

export default function AuditSessionPage() {
  const router = useRouter()
  const [products, setProducts] = useState<Product[]>([])
  const [auditProducts, setAuditProducts] = useState<AuditProduct[]>([])
  const [searchTerm, setSearchTerm] = useState("")
  const [filterStatus, setFilterStatus] = useState<'all' | 'shortage' | 'excess' | 'match'>('all')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [showExcelUpload, setShowExcelUpload] = useState(false)
  const [stockDataLoaded, setStockDataLoaded] = useState(false)

  useEffect(() => {
    fetchProducts()
  }, [])

  const fetchProducts = async () => {
    try {
      const response = await fetch("/api/products")
      const data = await response.json()
      if (data.success) {
        const prods = data.data || []
        setProducts(prods)
        
        // Don't initialize audit products yet - wait for Excel upload
        setStockDataLoaded(false)
      }
    } catch (error) {
      console.error("Failed to fetch products:", error)
    } finally {
      setLoading(false)
    }
  }

  const handleExcelStockData = (stockData: { 
    product_code: string
    product_name: string
    category: string | null
    system_qty: number
    dp: number
    system_value?: number
  }[]) => {
    // Match Excel data with products from database
    const auditProductsMap = new Map<string, AuditProduct>()
    
    stockData.forEach(excelItem => {
      // Try to find matching product by code or name
      const matchingProduct = products.find(p => 
        (p.product_code && p.product_code.toLowerCase() === excelItem.product_code.toLowerCase()) ||
        (p.name.toLowerCase() === excelItem.product_name.toLowerCase())
      )

      if (matchingProduct) {
        auditProductsMap.set(matchingProduct.id, {
          product: matchingProduct,
          system_qty: excelItem.system_qty, // Use system_qty from Excel as system stock
          physical_qty: 0,
          unbilled_qty: 0,
          staff_usage_qty: 0,
          warehouse_due_qty: 0,
          variance_qty: excelItem.system_qty,
          variance_value: excelItem.system_qty * (matchingProduct.purchase_price || excelItem.dp || 0),
          status: excelItem.system_qty > 0 ? 'shortage' : 'match'
        })
      } else {
        // Create a temporary product for items not in database
        const tempProduct: Product = {
          id: `temp-${excelItem.product_code || excelItem.product_name}`,
          name: excelItem.product_name,
          product_code: excelItem.product_code,
          category: excelItem.category,
          current_stock: excelItem.system_qty,
          purchase_price: excelItem.dp || 0,
          unit: 'pcs'
        }

        auditProductsMap.set(tempProduct.id, {
          product: tempProduct,
          system_qty: excelItem.system_qty,
          physical_qty: 0,
          unbilled_qty: 0,
          staff_usage_qty: 0,
          warehouse_due_qty: 0,
          variance_qty: excelItem.system_qty,
          variance_value: 0,
          status: excelItem.system_qty > 0 ? 'shortage' : 'match'
        })
      }
    })

    setAuditProducts(Array.from(auditProductsMap.values()))
    setStockDataLoaded(true)
    setShowExcelUpload(false)
  }

  const handlePhysicalQtyChange = (productId: string, qty: string) => {
    const numQty = parseFloat(qty) || 0
    
    setAuditProducts(prev => prev.map(ap => {
      if (ap.product.id === productId) {
        const variance = ap.system_qty - numQty
        const varianceValue = variance * (ap.product.purchase_price || 0)
        let status: 'match' | 'shortage' | 'excess' = 'match'
        
        if (variance > 0) status = 'shortage'
        else if (variance < 0) status = 'excess'
        
        return {
          ...ap,
          physical_qty: numQty,
          variance_qty: variance,
          variance_value: varianceValue,
          status
        }
      }
      return ap
    }))
  }

  const filteredProducts = auditProducts.filter(ap => {
    const matchesSearch = searchTerm === "" || 
      ap.product.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      ap.product.product_code?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      ap.product.category?.toLowerCase().includes(searchTerm.toLowerCase())
    
    const matchesFilter = filterStatus === 'all' || ap.status === filterStatus
    
    return matchesSearch && matchesFilter
  })

  // Calculate summary stats
  const totalProducts = auditProducts.length
  const matchCount = auditProducts.filter(ap => ap.status === 'match').length
  const shortageCount = auditProducts.filter(ap => ap.status === 'shortage').length
  const excessCount = auditProducts.filter(ap => ap.status === 'excess').length
  
  const totalSystemValue = auditProducts.reduce((sum, ap) => sum + (ap.system_qty * (ap.product.purchase_price || 0)), 0)
  const totalPhysicalValue = auditProducts.reduce((sum, ap) => sum + (ap.physical_qty * (ap.product.purchase_price || 0)), 0)
  const totalVariance = totalSystemValue - totalPhysicalValue
  
  const totalShortageValue = auditProducts
    .filter(ap => ap.status === 'shortage')
    .reduce((sum, ap) => sum + ap.variance_value, 0)
  
  const totalExcessValue = auditProducts
    .filter(ap => ap.status === 'excess')
    .reduce((sum, ap) => sum + Math.abs(ap.variance_value), 0)

  const handleSaveAudit = async () => {
    setSaving(true)
    try {
      const physicalQuantities = auditProducts
        .filter(ap => ap.physical_qty > 0 || ap.system_qty > 0)
        .map(ap => ({
          product_id: ap.product.id,
          physical_qty: ap.physical_qty
        }))

      const response = await fetch("/api/audit/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          audit_date: new Date().toISOString().split('T')[0],
          financial_year: getCurrentFinancialYear(),
          audit_period: getCurrentAuditPeriod(),
          physical_quantities: physicalQuantities,
          notes: ""
        })
      })

      const data = await response.json()
      if (data.success) {
        alert("Audit saved successfully!")
        router.push("/dashboard/audit")
      } else {
        alert(`Error: ${data.error}`)
      }
    } catch (error) {
      console.error("Failed to save audit:", error)
      alert("Failed to save audit")
    } finally {
      setSaving(false)
    }
  }

  const getCurrentFinancialYear = () => {
    const now = new Date()
    const year = now.getFullYear()
    const month = now.getMonth() + 1
    
    if (month >= 4) {
      return `${year}-${year + 1}`
    } else {
      return `${year - 1}-${year}`
    }
  }

  const getCurrentAuditPeriod = () => {
    const now = new Date()
    const month = now.toLocaleString('default', { month: 'long' })
    const year = now.getFullYear()
    return `${month} ${year}`
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-slate-600">Loading audit session...</p>
        </div>
      </div>
    )
  }

  // Show Excel upload prompt first if no stock data loaded
  if (!stockDataLoaded) {
    return (
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-4xl font-extrabold text-slate-900">Audit Dashboard</h1>
            <p className="text-base font-semibold text-slate-700 mt-2">System vs Physical Stock Reconciliation</p>
            <p className="text-sm text-slate-400">Audit Date: {new Date().toLocaleDateString()}</p>
          </div>
          <Button variant="outline" onClick={() => router.push("/dashboard/audit")}>
            <TrendingUp className="mr-2 h-4 w-4" />
            View History
          </Button>
        </div>

        {/* Upload Prompt Card */}
        <Card className="border-2 border-dashed border-blue-200 bg-blue-50/50">
          <CardContent className="py-12">
            <div className="text-center space-y-6">
              <div className="flex justify-center">
                <div className="rounded-full bg-blue-100 p-6">
                  <FileSpreadsheet className="h-16 w-16 text-blue-600" />
                </div>
              </div>
              
              <div>
                <h2 className="text-2xl font-extrabold text-slate-900 mb-2">
                  Upload Stock Summary Excel
                </h2>
                <p className="text-slate-600 max-w-md mx-auto">
                  Start by uploading your stock summary Excel file. We'll import the Opening stock column as your system stock for the audit.
                </p>
              </div>

              <div className="bg-white rounded-lg p-4 max-w-md mx-auto">
                <p className="font-medium text-slate-900 mb-2">Required Excel Columns:</p>
                <div className="text-sm text-left space-y-1">
                  <p className="flex items-center gap-2">
                    <span className="text-green-600">✓</span>
                    <strong>Code</strong> - Product code
                  </p>
                  <p className="flex items-center gap-2">
                    <span className="text-green-600">✓</span>
                    <strong>ItemName</strong> - Product name
                  </p>
                  <p className="flex items-center gap-2">
                    <span className="text-green-600">✓</span>
                    <strong>Opening</strong> - Opening stock quantity
                  </p>
                </div>
              </div>

              <Button 
                size="lg" 
                onClick={() => setShowExcelUpload(true)}
                className="text-lg px-8 py-6"
              >
                <Upload className="mr-2 h-5 w-5" />
                Upload Excel File
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Excel Upload Dialog */}
        {showExcelUpload && (
          <ExcelStockUpload
            onStockDataLoaded={handleExcelStockData}
            onClose={() => setShowExcelUpload(false)}
          />
        )}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-4xl font-extrabold text-slate-900">Audit Dashboard</h1>
          <p className="text-slate-500 mt-1">System vs Physical Stock Reconciliation</p>
          <p className="text-sm text-slate-400">Audit Date: {new Date().toLocaleDateString()}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setShowExcelUpload(true)}>
            <Upload className="mr-2 h-4 w-4" />
            Re-upload Excel
          </Button>
          <Button variant="outline" onClick={() => router.push("/dashboard/audit")}>
            <TrendingUp className="mr-2 h-4 w-4" />
            View History
          </Button>
          <Button onClick={handleSaveAudit} disabled={saving} size="lg">
            {saving ? "Saving..." : "Save Audit"}
          </Button>
        </div>
      </div>

      {/* Summary Cards - Top Row */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Total Products</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-medium">{totalProducts}</div>
            <div className="mt-2 text-xs space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-green-600">✓ {matchCount} Match</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-red-600">↓ {shortageCount} Short</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-blue-600">↑ {excessCount} Excess</span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">System Stock</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-medium">
              {auditProducts.reduce((sum, ap) => sum + ap.system_qty, 0).toFixed(2)}
            </div>
            <p className="text-xs text-slate-500 mt-2">
              Value: {formatINR(totalSystemValue)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Physical Stock</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-medium">
              {auditProducts.reduce((sum, ap) => sum + ap.physical_qty, 0).toFixed(2)}
            </div>
            <p className="text-xs text-slate-500 mt-2">
              Value: {formatINR(totalPhysicalValue)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Variance</CardTitle>
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-medium ${totalVariance >= 0 ? 'text-red-600' : 'text-emerald-600'}`}>
              {formatINR(Math.abs(totalVariance))}
            </div>
            <p className="text-xs text-slate-500 mt-2">
              {totalVariance >= 0 ? 'Shortage' : 'Excess'}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Financial Impact Analysis */}
      <div>
        <h2 className="text-xl font-bold text-slate-900 mb-4">Financial Impact Analysis</h2>
        <div className="grid gap-4 md:grid-cols-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-slate-600 flex items-center gap-2">
                <IndianRupee className="h-4 w-4 text-blue-500" />
                Receivable (Unbilled)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-medium text-blue-600">₹0.00</div>
              <p className="text-xs text-slate-500 mt-1">Stock given without billing</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-slate-600 flex items-center gap-2">
                <Package className="h-4 w-4 text-purple-500" />
                Expense (Staff Usage)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-medium text-purple-600">₹0.00</div>
              <p className="text-xs text-slate-400 mt-1">Staff consumption & usage</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-slate-600 flex items-center gap-2">
                <AlertCircle className="h-4 w-4 text-red-500" />
                Loss (Expired/Damaged)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-medium text-red-600">₹0.00</div>
              <p className="text-xs text-slate-400 mt-1">Confirmed losses & damages</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-slate-600 flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-orange-500" />
                In Transit (Courier)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-medium text-orange-600">₹0.00</div>
              <p className="text-xs text-slate-400 mt-1">Stock in delivery</p>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Net Shortage/Excess */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card className="bg-red-50/50 border-red-100">
          <CardHeader>
            <CardTitle className="text-red-600 font-semibold flex items-center gap-2">
              <TrendingDown className="h-5 w-5" />
              Net Shortage
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-red-600">
              {formatINR(totalShortageValue)}
            </div>
            <p className="text-sm text-red-700 mt-1">Stock below system records</p>
          </CardContent>
        </Card>

        <Card className="bg-blue-50 border-blue-200">
          <CardHeader>
            <CardTitle className="text-blue-700 flex items-center gap-2">
              <TrendingUp className="h-5 w-5" />
              Net Excess
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-blue-600">
              {formatINR(totalExcessValue)}
            </div>
            <p className="text-sm text-blue-700 mt-1">Stock above system records</p>
          </CardContent>
        </Card>
      </div>

      {/* Net Financial Impact */}
      <Card className="border-2 border-green-200 bg-green-50">
        <CardHeader>
          <CardTitle className="text-lg">Net Financial Impact</CardTitle>
        </CardHeader>
        <CardContent>
          <div className={`text-4xl font-bold ${totalVariance >= 0 ? 'text-red-600' : 'text-green-600'}`}>
            {formatINR(Math.abs(totalVariance))}
          </div>
          <p className="text-sm text-slate-600 mt-2">
            {totalVariance >= 0 ? 'Total Loss from shortages' : 'Total Gain from excess stock'}
          </p>
        </CardContent>
      </Card>

      {/* Audit Results Table */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Audit Results</CardTitle>
              <CardDescription>Product-wise stock reconciliation</CardDescription>
            </div>
            <Button variant="outline" size="sm" disabled>
              <FileDown className="mr-2 h-4 w-4" />
              Export
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Search and Filters */}
          <div className="flex items-center gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Search by product name, code, or category..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
            <div className="flex gap-2">
              <Button
                variant={filterStatus === 'all' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setFilterStatus('all')}
              >
                All
              </Button>
              <Button
                variant={filterStatus === 'shortage' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setFilterStatus('shortage')}
              >
                Shortage
              </Button>
              <Button
                variant={filterStatus === 'excess' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setFilterStatus('excess')}
              >
                Excess
              </Button>
              <Button
                variant={filterStatus === 'match' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setFilterStatus('match')}
              >
                Match
              </Button>
            </div>
          </div>

          {/* Products Table */}
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead className="text-right">System Qty</TableHead>
                  <TableHead className="text-right">Physical Qty</TableHead>
                  <TableHead className="text-right text-blue-600">Unbilled</TableHead>
                  <TableHead className="text-right text-purple-600">Staff Usage</TableHead>
                  <TableHead className="text-right text-orange-600">Warehouse Due</TableHead>
                  <TableHead className="text-right">Variance Qty</TableHead>
                  <TableHead className="text-right">Variance Value</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredProducts.map((ap) => (
                  <TableRow key={ap.product.id}>
                    <TableCell>
                      <div>
                        <div className="font-medium">{ap.product.name}</div>
                        <div className="text-xs text-slate-500">{ap.product.product_code}</div>
                      </div>
                    </TableCell>
                    <TableCell>{ap.product.category || '-'}</TableCell>
                    <TableCell className="text-right">{ap.system_qty.toFixed(2)}</TableCell>
                    <TableCell className="text-right">
                      <Input
                        type="number"
                        step="0.01"
                        value={ap.physical_qty}
                        onChange={(e) => handlePhysicalQtyChange(ap.product.id, e.target.value)}
                        className="w-24 text-right"
                      />
                    </TableCell>
                    <TableCell className="text-right text-blue-600">{ap.unbilled_qty.toFixed(2)}</TableCell>
                    <TableCell className="text-right text-purple-600">{ap.staff_usage_qty.toFixed(2)}</TableCell>
                    <TableCell className="text-right text-orange-600">{ap.warehouse_due_qty.toFixed(2)}</TableCell>
                    <TableCell className={`text-right font-medium ${
                      ap.variance_qty > 0 ? 'text-red-600' : ap.variance_qty < 0 ? 'text-blue-600' : 'text-green-600'
                    }`}>
                      {ap.variance_qty.toFixed(2)}
                    </TableCell>
                    <TableCell className={`text-right font-medium ${
                      ap.variance_value > 0 ? 'text-red-600' : ap.variance_value < 0 ? 'text-blue-600' : 'text-green-600'
                    }`}>
                      {formatINR(Math.abs(ap.variance_value))}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={ap.status === 'match' ? 'default' : 'secondary'}
                        className={
                          ap.status === 'match' 
                            ? 'bg-green-500 hover:bg-green-600' 
                            : ap.status === 'shortage'
                            ? 'bg-red-500 hover:bg-red-600'
                            : 'bg-blue-500 hover:bg-blue-600'
                        }
                      >
                        {ap.status === 'match' ? '✓ Match' : ap.status === 'shortage' ? 'Shortage' : 'Excess'}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Excel Upload Dialog */}
      {showExcelUpload && (
        <ExcelStockUpload
          onStockDataLoaded={handleExcelStockData}
          onClose={() => setShowExcelUpload(false)}
        />
      )}
    </div>
  )
}
