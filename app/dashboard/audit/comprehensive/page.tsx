"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Search, FileDown, Upload, FileSpreadsheet, Lock, CheckCircle2, AlertTriangle, Package, TrendingUp, TrendingDown, BarChart3, ScanBarcode } from "lucide-react"
import { IndianRupee } from "@/components/ui/rupee-icon"
import { formatINR } from "@/lib/currency"
import { useRouter } from "next/navigation"
import { ExcelStockUpload } from "@/components/excel-stock-upload"
import { BarcodeAuditScanner } from "@/components/barcode-audit-scanner"

interface AuditProduct {
  id: string
  product_code: string
  barcode?: string
  product_name: string
  is_new_product: boolean
  system_qty: number
  distributor_price: number
  system_value: number
  normal_shelf_qty: number
  unbilled_qty: number
  staff_usage_qty: number
  warehouse_due_qty: number
  customer_due_qty: number
  physical_stock_qty: number
  final_physical_qty: number
  audit_difference: number
  financial_impact: number
  result_status: 'exact_match' | 'shortage' | 'excess'
  unbilled_value: number
  staff_usage_value: number
  warehouse_due_value: number
  customer_due_value: number
}

interface AuditSession {
  id: string
  session_number: string
  status: string
  is_locked: boolean
  total_system_value: number
  total_physical_value: number
  total_final_physical_value: number
  total_shortage_value: number
  total_excess_value: number
  net_impact: number
  total_unbilled: number
  total_staff_usage: number
  total_warehouse_due: number
  total_customer_due: number
  total_receivable?: number
  total_expense?: number
  total_loss?: number
  total_in_transit?: number
}

export default function ComprehensiveAuditPage() {
  const router = useRouter()
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [session, setSession] = useState<AuditSession | null>(null)
  const [products, setProducts] = useState<AuditProduct[]>([])
  const [searchTerm, setSearchTerm] = useState("")
  const [filterStatus, setFilterStatus] = useState<'all' | 'shortage' | 'excess' | 'exact_match'>('all')
  const [loading, setLoading] = useState(false)
  const [showExcelUpload, setShowExcelUpload] = useState(false)
  const [barcodeInput, setBarcodeInput] = useState("")
  const [activeTab, setActiveTab] = useState("stock")

  useEffect(() => {
    if (!sessionId) {
      createNewSession()
    }
  }, [])

  useEffect(() => {
    if (sessionId) {
      loadSessionData()
    }
  }, [sessionId])

  const createNewSession = async () => {
    setLoading(true)
    try {
      const today = new Date()
      const year = today.getFullYear()
      const month = today.getMonth() + 1
      const financialYear = month >= 4 ? `${year}-${year + 1}` : `${year - 1}-${year}`
      const auditPeriod = `${today.toLocaleString('default', { month: 'long' })} ${year}`

      const response = await fetch("/api/audit/session/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          audit_date: today.toISOString().split('T')[0],
          financial_year: financialYear,
          audit_period: auditPeriod
        })
      })

      const data = await response.json()
      if (data.success) {
        setSessionId(data.session_id)
      }
    } catch (error) {
      console.error("Failed to create session:", error)
    } finally {
      setLoading(false)
    }
  }

  const loadSessionData = async () => {
    if (!sessionId) return
    
    try {
      const response = await fetch(`/api/audit/session/${sessionId}`)
      const data = await response.json()
      
      if (data.success) {
        setSession(data.session)
        setProducts(data.products)
      }
    } catch (error) {
      console.error("Failed to load session:", error)
    }
  }

  const handleExcelData = async (stockData: { product_code: string; product_name: string; category: string | null; system_qty: number; dp: number; system_value?: number }[]) => {
    if (!sessionId) return

    setLoading(true)
    try {
      const response = await fetch("/api/audit/session/load-excel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          session_id: sessionId,
          excel_file_name: "stock_summary.xlsx",
          products: stockData
        })
      })

      const data = await response.json()
      if (data.success) {
        setShowExcelUpload(false)
        await loadSessionData()
      }
    } catch (error) {
      console.error("Failed to load Excel:", error)
    } finally {
      setLoading(false)
    }
  }

  const handlePhysicalQtyUpdate = async (productCode: string, qty: number) => {
    if (!sessionId || session?.is_locked) return

    try {
      await fetch("/api/audit/session/update-product", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          session_id: sessionId,
          product_code: productCode,
          normal_shelf_qty: qty
        })
      })

      // Reload to get updated calculations
      await loadSessionData()
    } catch (error) {
      console.error("Failed to update product:", error)
    }
  }

  const handleBarcodeSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!barcodeInput.trim()) return

    // Find product by barcode OR product_code
    const product = products.find(p => 
      p.barcode?.toLowerCase() === barcodeInput.toLowerCase() ||
      p.product_code?.toLowerCase() === barcodeInput.toLowerCase()
    )

    if (product) {
      // Focus on the input for this product
      const input = document.getElementById(`qty-${product.product_code}`) as HTMLInputElement
      if (input) {
        input.focus()
        input.select()
      }
    }

    setBarcodeInput("")
  }

  const handleApproveAudit = async () => {
    if (!sessionId || !confirm("Approve and lock this audit? This action cannot be undone.")) return

    try {
      const response = await fetch("/api/audit/session/approve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          session_id: sessionId,
          approval_level: "manager",
          notes: "Approved via web interface"
        })
      })

      const data = await response.json()
      if (data.success) {
        alert("Audit approved and locked successfully!")
        await loadSessionData()
      }
    } catch (error) {
      console.error("Failed to approve audit:", error)
    }
  }

  const filteredProducts = products.filter(p => {
    const matchesSearch = searchTerm === "" ||
      p.product_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.product_code.toLowerCase().includes(searchTerm.toLowerCase())
    
    const matchesFilter = filterStatus === 'all' || p.result_status === filterStatus
    
    return matchesSearch && matchesFilter
  })

  // Statistics
  const exactMatchCount = products.filter(p => p.result_status === 'exact_match').length
  const shortageCount = products.filter(p => p.result_status === 'shortage').length
  const excessCount = products.filter(p => p.result_status === 'excess').length

  if (loading && !session) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-slate-600">Initializing audit session...</p>
        </div>
      </div>
    )
  }

  // Show Excel upload if no products loaded
  if (!products.length && !showExcelUpload) {
    return (
      <div className="space-y-8">
        <div className="page-header">
          <h1 className="page-title">Comprehensive Audit System</h1>
          <p className="page-description">Excel-based stock reconciliation with exact formula</p>
          {session && (
            <p className="text-base font-semibold text-slate-700 mt-2">Session: {session.session_number}</p>
          )}
        </div>

        <Card className="border-2 border-dashed border-blue-300 bg-blue-50">
          <CardContent className="py-12">
            <div className="text-center space-y-6">
              <div className="flex justify-center">
                <div className="rounded-full bg-blue-100 p-6">
                  <FileSpreadsheet className="h-16 w-16 text-blue-600" />
                </div>
              </div>
              
              <div>
                <h2 className="text-2xl font-bold text-slate-900 mb-2">
                  Upload Stock Summary Excel
                </h2>
                <p className="text-slate-600 max-w-2xl mx-auto">
                  Upload your Excel file with P.Code, Product Name, System Quantity, and DP (Distributor Price). 
                  The system will match products and enable audit.
                </p>
              </div>

              <div className="bg-white rounded-lg p-4 max-w-md mx-auto border border-slate-200">
                <p className="font-medium text-slate-900 mb-3">Required Excel Columns:</p>
                <div className="text-sm text-left space-y-1">
                  <p className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    <strong>P.Code</strong> - Product code (for matching)
                  </p>
                  <p className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    <strong>Product Name</strong> - Product name
                  </p>
                  <p className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    <strong>Category</strong> - Product category (optional)
                  </p>
                  <p className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    <strong>System Quantity</strong> - Current system stock
                  </p>
                  <p className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    <strong>DP</strong> - Distributor Price
                  </p>
                </div>
              </div>

              <div className="bg-gradient-to-r from-slate-50 to-slate-100 rounded-lg p-4 max-w-2xl mx-auto border border-slate-200">
                <p className="font-medium text-slate-900 mb-3">7 Physical Stock Types (After Excel Upload):</p>
                <div className="grid grid-cols-2 gap-2 text-xs text-left">
                  <div className="flex items-center gap-1">
                    <span className="font-semibold text-amber-700">1. Normal Shelf</span>
                    <span className="text-slate-500">(Manual)</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="font-semibold text-blue-700">2. Unbilled/Due</span>
                    <span className="text-slate-500">(Auto)</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="font-semibold text-purple-700">3. Staff Usage</span>
                    <span className="text-slate-500">(Auto)</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="font-semibold text-orange-700">4. Courier/Transit</span>
                    <span className="text-slate-500">(Manual)</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="font-semibold text-red-700">5. Expired/Damaged</span>
                    <span className="text-slate-500">(Auto)</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="font-semibold text-emerald-700">6. Warehouse Due</span>
                    <span className="text-slate-500">(Auto)</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="font-semibold text-slate-700">7. Dynamic</span>
                    <span className="text-slate-500">(Manual)</span>
                  </div>
                </div>
                <p className="text-xs text-slate-600 mt-2">
                  Auto-fetch from existing tables - Manual entry on audit screen
                </p>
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

        {showExcelUpload && (
          <ExcelStockUpload
            onStockDataLoaded={handleExcelData}
            onClose={() => setShowExcelUpload(false)}
          />
        )}
      </div>
    )
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="page-header">
        <div className="action-bar">
          <div>
            <h1 className="page-title flex items-center gap-2">
              Audit Dashboard
              {session?.is_locked && (
                <Badge variant="default" className="bg-red-600">
                  <Lock className="h-3 w-3 mr-1" />
                  LOCKED
                </Badge>
              )}
            </h1>
            <p className="page-description">System vs Physical Stock Reconciliation</p>
            {session && (
              <p className="text-base font-semibold text-slate-700 mt-2">Session: {session.session_number} | Status: {session.status.toUpperCase()}</p>
            )}
          </div>
          <div className="flex gap-2">
            {!session?.is_locked && (
              <>
                <Button variant="outline" onClick={() => setShowExcelUpload(true)}>
                  <Upload className="mr-2 h-4 w-4" />
                  Re-upload Excel
                </Button>
                <Button onClick={handleApproveAudit} className="bg-emerald-600 hover:bg-emerald-700">
                  <CheckCircle2 className="mr-2 h-4 w-4" />
                  Approve & Lock Audit
                </Button>
              </>
            )}
            <Button variant="outline" onClick={() => router.push("/dashboard/audit")}>
              View History
            </Button>
          </div>
        </div>
      </div>

      {/* Barcode Scanner - Quick Physical Count Entry */}
      {!session?.is_locked && session?.id && (
        <Card className="border-2 border-slate-300 shadow-md">
          <CardHeader className="bg-gradient-to-r from-slate-800 to-slate-700 text-white pb-4">
            <CardTitle className="flex items-center gap-3 text-lg">
              <ScanBarcode className="h-6 w-6" />
              Quick Scan - Enter Physical Quantities
            </CardTitle>
            <CardDescription className="text-slate-200 text-sm">
              <strong>How to scan:</strong> Click "Use Phone Camera" - Allow camera - Point at barcode - Enter quantity - Next product
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-6">
            <BarcodeAuditScanner 
              auditSessionId={session.id}
              onProductScanned={(productId, physicalQty) => {
                // Refresh data after scanning
                loadSessionData()
              }}
            />
          </CardContent>
        </Card>
      )}

      {/* Tabs for Stock and Finance Dashboards */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="grid w-full grid-cols-2 max-w-md">
          <TabsTrigger value="stock" className="flex items-center gap-2">
            <Package className="h-4 w-4" />
            Stock Dashboard
          </TabsTrigger>
          <TabsTrigger value="finance" className="flex items-center gap-2">
            <IndianRupee className="h-4 w-4" />
            Finance Dashboard
          </TabsTrigger>
        </TabsList>

        {/* Stock Dashboard */}
        <TabsContent value="stock" className="space-y-4">
          {/* Physical Stock Types Info Card */}
          <Card className="border-l-4 border-l-slate-400 bg-gradient-to-r from-slate-50 to-white">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Package className="h-5 w-5 text-slate-600" />
                Core Audit Formula
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {/* Physical Stock Components */}
                <div>
                  <p className="text-sm font-semibold text-slate-700 mb-2">Physical Stock Components:</p>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-sm">
                    <div className="bg-amber-50 rounded-lg p-2 border border-amber-200">
                      <div className="font-semibold text-amber-900 text-xs">Stock in Store</div>
                      <div className="text-xs text-amber-700">Manual Entry</div>
                    </div>
                    <div className="bg-blue-50 rounded-lg p-2 border border-blue-200">
                      <div className="font-semibold text-blue-900 text-xs">Unbilled Stock</div>
                      <div className="text-xs text-blue-700">Auto-fetch</div>
                    </div>
                    <div className="bg-purple-50 rounded-lg p-2 border border-purple-200">
                      <div className="font-semibold text-purple-900 text-xs">Staff Usage</div>
                      <div className="text-xs text-purple-700">Auto-fetch</div>
                    </div>
                    <div className="bg-emerald-50 rounded-lg p-2 border border-emerald-200">
                      <div className="font-semibold text-emerald-900 text-xs">Warehouse Due</div>
                      <div className="text-xs text-emerald-700">Auto-fetch</div>
                    </div>
                  </div>
                </div>
                
                {/* Deduction */}
                <div>
                  <p className="text-sm font-semibold text-red-700 mb-2">Deduction:</p>
                  <div className="bg-red-50 rounded-lg p-2 border border-red-200 inline-block">
                    <div className="font-semibold text-red-900 text-xs">(-) Customer Due Stock</div>
                    <div className="text-xs text-red-700">Auto-fetch</div>
                  </div>
                </div>
                
                {/* Formula */}
                <div className="bg-slate-100 rounded-lg p-3 border border-slate-300">
                  <p className="text-xs font-bold text-slate-900 mb-1">AUDIT FORMULA:</p>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    <strong>Physical Stock</strong> = Store + Unbilled + Staff Usage + Warehouse Due<br/>
                    <strong>Final Physical</strong> = Physical Stock - Customer Due<br/>
                    <strong>Audit Difference</strong> = System Stock - Final Physical<br/>
                    <strong>Result:</strong> Exact Match | Shortage | Excess (in Qty + Value)
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* STOCK VIEW - Summary Cards */}
          <Card className="border-2 border-slate-200">
            <CardHeader className="bg-gradient-to-r from-slate-50 to-slate-100 pb-4">
              <CardTitle className="text-base font-medium text-slate-800 flex items-center gap-2">
                <Package className="h-5 w-5 text-slate-600" />
                Stock View Summary
              </CardTitle>
              <CardDescription className="text-sm text-slate-600">
                System vs Physical Stock Comparison
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-4">
              <div className="grid gap-4 md:grid-cols-3 lg:grid-cols-6">
                {/* System Qty */}
                <div className="bg-slate-100 rounded-lg p-4 border border-slate-200">
                  <p className="text-xs font-semibold text-slate-600 mb-1">System Qty</p>
                  <p className="text-2xl font-bold text-slate-900">
                    {products.reduce((sum, p) => sum + (p.system_qty || 0), 0).toFixed(0)}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">From Excel</p>
                </div>

                {/* Physical Qty */}
                <div className="bg-blue-100 rounded-lg p-4 border border-blue-200">
                  <p className="text-xs font-semibold text-blue-700 mb-1">Physical Qty</p>
                  <p className="text-2xl font-bold text-blue-900">
                    {products.reduce((sum, p) => sum + (p.physical_stock_qty || 0), 0).toFixed(0)}
                  </p>
                  <p className="text-xs text-blue-600 mt-1">Total Counted</p>
                </div>

                {/* Short / Excess Qty */}
                <div className={`rounded-lg p-4 border ${
                  products.reduce((sum, p) => sum + (p.audit_difference || 0), 0) >= 0 
                    ? 'bg-red-100 border-red-200' 
                    : 'bg-green-100 border-green-200'
                }`}>
                  <p className={`text-xs font-semibold mb-1 ${
                    products.reduce((sum, p) => sum + (p.audit_difference || 0), 0) >= 0 ? 'text-red-700' : 'text-green-700'
                  }`}>Short / Excess Qty</p>
                  <p className={`text-2xl font-bold ${
                    products.reduce((sum, p) => sum + (p.audit_difference || 0), 0) >= 0 ? 'text-red-900' : 'text-green-900'
                  }`}>
                    {products.reduce((sum, p) => sum + (p.audit_difference || 0), 0) >= 0 ? '-' : '+'}
                    {Math.abs(products.reduce((sum, p) => sum + (p.audit_difference || 0), 0)).toFixed(0)}
                  </p>
                  <p className={`text-xs mt-1 ${
                    products.reduce((sum, p) => sum + (p.audit_difference || 0), 0) >= 0 ? 'text-red-600' : 'text-green-600'
                  }`}>
                    {products.reduce((sum, p) => sum + (p.audit_difference || 0), 0) >= 0 ? 'Shortage' : 'Excess'}
                  </p>
                </div>

                {/* Unbilled Qty */}
                <div className="bg-blue-50 rounded-lg p-4 border border-blue-200">
                  <p className="text-xs font-semibold text-blue-700 mb-1">Unbilled Qty</p>
                  <p className="text-2xl font-bold text-blue-800">
                    {products.reduce((sum, p) => sum + (p.unbilled_qty || 0), 0).toFixed(0)}
                  </p>
                  <p className="text-xs text-blue-600 mt-1">Customer Due</p>
                </div>

                {/* Staff/Owner Used Qty */}
                <div className="bg-purple-50 rounded-lg p-4 border border-purple-200">
                  <p className="text-xs font-semibold text-purple-700 mb-1">Staff/Owner Qty</p>
                  <p className="text-2xl font-bold text-purple-800">
                    {products.reduce((sum, p) => sum + (p.staff_usage_qty || 0), 0).toFixed(0)}
                  </p>
                  <p className="text-xs text-purple-600 mt-1">Used/Consumed</p>
                </div>

                {/* Warehouse Due Qty */}
                <div className="bg-green-50 rounded-lg p-4 border border-green-200">
                  <p className="text-xs font-semibold text-green-700 mb-1">Warehouse Due Qty</p>
                  <p className="text-2xl font-bold text-green-800">
                    {products.reduce((sum, p) => sum + (p.warehouse_due_qty || 0), 0).toFixed(0)}
                  </p>
                  <p className="text-xs text-green-600 mt-1">In Transit</p>
                </div>
              </div>

              {/* Additional Row */}
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 mt-4">
                {/* Customer Due Qty (Deduction) */}
                <div className="bg-red-50 rounded-lg p-4 border border-red-200">
                  <p className="text-xs font-semibold text-red-700 mb-1">Customer Due Qty</p>
                  <p className="text-2xl font-bold text-red-800">
                    {products.reduce((sum, p) => sum + (p.customer_due_qty || 0), 0).toFixed(0)}
                  </p>
                  <p className="text-xs text-red-600 mt-1">Deducted from Physical</p>
                </div>

                {/* Final Stock Comparison */}
                <div className="bg-indigo-50 rounded-lg p-4 border border-indigo-300 col-span-2">
                  <p className="text-xs font-semibold text-indigo-700 mb-2">Final Stock View: System vs Physical</p>
                  <div className="flex items-center justify-between">
                    <div className="text-center">
                      <p className="text-xs text-slate-600">System</p>
                      <p className="text-xl font-bold text-slate-900">
                        {products.reduce((sum, p) => sum + (p.system_qty || 0), 0).toFixed(0)}
                      </p>
                    </div>
                    <div className="text-2xl font-bold text-slate-400">vs</div>
                    <div className="text-center">
                      <p className="text-xs text-blue-600">Final Physical</p>
                      <p className="text-xl font-bold text-blue-900">
                        {products.reduce((sum, p) => sum + (p.final_physical_qty || 0), 0).toFixed(0)}
                      </p>
                    </div>
                    <div className="text-2xl font-bold text-slate-400">=</div>
                    <div className="text-center">
                      <p className={`text-xs ${
                        products.reduce((sum, p) => sum + (p.audit_difference || 0), 0) >= 0 ? 'text-red-600' : 'text-green-600'
                      }`}>
                        {products.reduce((sum, p) => sum + (p.audit_difference || 0), 0) >= 0 ? 'Shortage' : 'Excess'}
                      </p>
                      <p className={`text-xl font-bold ${
                        products.reduce((sum, p) => sum + (p.audit_difference || 0), 0) >= 0 ? 'text-red-700' : 'text-green-700'
                      }`}>
                        {Math.abs(products.reduce((sum, p) => sum + (p.audit_difference || 0), 0)).toFixed(0)}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Match/Short/Excess Count */}
                <div className="bg-slate-50 rounded-lg p-4 border border-slate-200">
                  <p className="text-xs font-semibold text-slate-700 mb-2">Product Status</p>
                  <div className="space-y-1 text-sm">
                    <div className="flex justify-between">
                      <span className="text-green-600">✓ Match</span>
                      <span className="font-bold">{exactMatchCount}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-red-600">↓ Short</span>
                      <span className="font-bold">{shortageCount}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-blue-600">↑ Excess</span>
                      <span className="font-bold">{excessCount}</span>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Stock Table */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Stock Reconciliation</CardTitle>
                  <CardDescription>Product-wise stock breakdown</CardDescription>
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
                    placeholder="Search by product name or code..."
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
                    className={filterStatus === 'shortage' ? 'bg-red-600' : ''}
                  >
                    Shortage
                  </Button>
                  <Button
                    variant={filterStatus === 'excess' ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setFilterStatus('excess')}
                    className={filterStatus === 'excess' ? 'bg-blue-600' : ''}
                  >
                    Excess
                  </Button>
                  <Button
                    variant={filterStatus === 'exact_match' ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setFilterStatus('exact_match')}
                    className={filterStatus === 'exact_match' ? 'bg-green-600' : ''}
                  >
                    Match
                  </Button>
                </div>
              </div>

              {/* Products Table */}
              <div className="rounded-md border overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-[100px]">P.Code</TableHead>
                      <TableHead>Product Name</TableHead>
                      <TableHead className="text-right">System Qty</TableHead>
                      <TableHead className="text-right bg-yellow-50" title="Manual Entry">Store Stock</TableHead>
                      <TableHead className="text-right bg-blue-50" title="Auto-fetch from unbilled stock">Unbilled</TableHead>
                      <TableHead className="text-right bg-purple-50" title="Auto-fetch from staff usage">Staff Usage</TableHead>
                      <TableHead className="text-right bg-green-50" title="Auto-fetch from warehouse">Warehouse</TableHead>
                      <TableHead className="text-right bg-slate-100 font-medium">Physical Stock</TableHead>
                      <TableHead className="text-right bg-red-50" title="Deduction: Auto-fetch from customer due">Customer Due</TableHead>
                      <TableHead className="text-right font-bold bg-indigo-100">Final Physical</TableHead>
                      <TableHead className="text-right font-bold">Difference</TableHead>
                      <TableHead className="text-right font-bold">Impact (₹)</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredProducts.map((product) => (
                      <TableRow key={product.id} className={
                        product.result_status === 'shortage' ? 'bg-red-50' :
                        product.result_status === 'excess' ? 'bg-blue-50' :
                        'bg-green-50'
                      }>
                        <TableCell className="font-mono text-xs">
                          {product.product_code}
                          {product.is_new_product && (
                            <Badge variant="secondary" className="ml-1 text-xs">NEW</Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="font-medium">{product.product_name}</div>
                          <div className="text-xs text-slate-500">DP: {formatINR(product.distributor_price)}</div>
                        </TableCell>
                        <TableCell className="text-right font-mono">{product.system_qty.toFixed(2)}</TableCell>
                        
                        {/* 1. Stock in Store - MANUAL ENTRY */}
                        <TableCell className="text-right bg-yellow-50">
                          {session?.is_locked ? (
                            <span className="font-mono font-medium">{product.normal_shelf_qty.toFixed(2)}</span>
                          ) : (
                            <Input
                              id={`qty-${product.product_code}`}
                              type="number"
                              step="0.01"
                              value={product.normal_shelf_qty}
                              onChange={(e) => handlePhysicalQtyUpdate(product.product_code, parseFloat(e.target.value) || 0)}
                              className="w-24 text-right font-medium"
                              placeholder="0.00"
                            />
                          )}
                        </TableCell>
                        
                        {/* 2. Unbilled Stock - AUTO-FETCH */}
                        <TableCell className="text-right font-mono bg-blue-50" title="Auto-fetched from unbilled stock table">
                          {product.unbilled_qty.toFixed(2)}
                          {product.unbilled_qty > 0 && <span className="text-blue-600 ml-1">✓</span>}
                        </TableCell>
                        
                        {/* 3. Staff Usage - AUTO-FETCH */}
                        <TableCell className="text-right font-mono bg-purple-50" title="Auto-fetched from staff usage table">
                          {product.staff_usage_qty.toFixed(2)}
                          {product.staff_usage_qty > 0 && <span className="text-purple-600 ml-1">✓</span>}
                        </TableCell>
                        
                        {/* 4. Warehouse Due - AUTO-FETCH */}
                        <TableCell className="text-right font-mono bg-green-50" title="Auto-fetched from warehouse table">
                          {product.warehouse_due_qty.toFixed(2)}
                          {product.warehouse_due_qty > 0 && <span className="text-green-600 ml-1">✓</span>}
                        </TableCell>
                        
                        {/* CALCULATED: Physical Stock */}
                        <TableCell className="text-right font-mono font-medium bg-slate-100">
                          {product.physical_stock_qty.toFixed(2)}
                        </TableCell>
                        
                        {/* 5. Customer Due - AUTO-FETCH (DEDUCTION) */}
                        <TableCell className="text-right font-mono bg-red-50" title="Deduction: Auto-fetched from customer due table">
                          {product.customer_due_qty > 0 ? (
                            <span className="text-red-700">-{product.customer_due_qty.toFixed(2)} ✓</span>
                          ) : (
                            <span className="text-slate-400">0.00</span>
                          )}
                        </TableCell>
                        <TableCell className="text-right font-bold font-mono">{product.final_physical_qty.toFixed(2)}</TableCell>
                        <TableCell className={`text-right font-bold font-mono ${
                          product.audit_difference > 0 ? 'text-red-600' :
                          product.audit_difference < 0 ? 'text-blue-600' :
                          'text-green-600'
                        }`}>
                          {product.audit_difference.toFixed(2)}
                        </TableCell>
                        <TableCell className={`text-right font-bold ${
                          product.financial_impact > 0 ? 'text-red-600' :
                          product.financial_impact < 0 ? 'text-blue-600' :
                          'text-green-600'
                        }`}>
                          {formatINR(Math.abs(product.financial_impact))}
                        </TableCell>
                        <TableCell>
                          <Badge variant={
                            product.result_status === 'exact_match' ? 'default' : 'secondary'
                          } className={
                            product.result_status === 'exact_match' ? 'bg-green-600' :
                            product.result_status === 'shortage' ? 'bg-red-600' :
                            'bg-blue-600'
                          }>
                            {product.result_status === 'exact_match' ? '✓ Match' :
                             product.result_status === 'shortage' ? 'Shortage' : 'Excess'}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Finance Dashboard */}
        <TabsContent value="finance" className="space-y-4">
          {/* FINANCE VIEW - Summary Cards */}
          <Card className="border-2 border-green-200">
            <CardHeader className="bg-gradient-to-r from-green-50 to-emerald-50 pb-4">
              <CardTitle className="text-lg text-green-900 flex items-center gap-2">
                Finance View Summary
              </CardTitle>
              <CardDescription className="text-green-700">
                All values calculated using Distributor Price (DP)
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-4">
              <div className="grid gap-4 md:grid-cols-3 lg:grid-cols-5">
                {/* Shortage Value */}
                <div className="bg-red-100 rounded-lg p-4 border border-red-300">
                  <p className="text-xs font-semibold text-red-700 mb-1">Shortage Value (₹)</p>
                  <p className="text-2xl font-bold text-red-800">
                    {formatINR(session?.total_shortage_value || 0)}
                  </p>
                  <p className="text-xs text-red-600 mt-1">Stock below system</p>
                </div>

                {/* Excess Value */}
                <div className="bg-green-100 rounded-lg p-4 border border-green-300">
                  <p className="text-xs font-semibold text-green-700 mb-1">Excess Value (₹)</p>
                  <p className="text-2xl font-bold text-green-800">
                    {formatINR(session?.total_excess_value || 0)}
                  </p>
                  <p className="text-xs text-green-600 mt-1">Stock above system</p>
                </div>

                {/* Total System Stock Value */}
                <div className="bg-slate-100 rounded-lg p-4 border border-slate-300">
                  <p className="text-xs font-semibold text-slate-700 mb-1">Total System Value (₹)</p>
                  <p className="text-2xl font-bold text-slate-900">
                    {formatINR(session?.total_system_value || 0)}
                  </p>
                  <p className="text-xs text-slate-600 mt-1">From Excel × DP</p>
                </div>

                {/* Total Physical Stock Value */}
                <div className="bg-blue-100 rounded-lg p-4 border border-blue-300">
                  <p className="text-xs font-semibold text-blue-700 mb-1">Total Physical Value (₹)</p>
                  <p className="text-2xl font-bold text-blue-800">
                    {formatINR(session?.total_physical_value || 0)}
                  </p>
                  <p className="text-xs text-blue-600 mt-1">Counted × DP</p>
                </div>

                {/* Net Loss / Gain */}
                <div className={`rounded-lg p-4 border-2 ${
                  (session?.net_impact || 0) >= 0 
                    ? 'bg-red-200 border-red-400' 
                    : 'bg-green-200 border-green-400'
                }`}>
                  <p className={`text-xs font-semibold mb-1 ${
                    (session?.net_impact || 0) >= 0 ? 'text-red-800' : 'text-green-800'
                  }`}>
                    {(session?.net_impact || 0) >= 0 ? 'Net Loss (₹)' : 'Net Gain (₹)'}
                  </p>
                  <p className={`text-2xl font-bold ${
                    (session?.net_impact || 0) >= 0 ? 'text-red-900' : 'text-green-900'
                  }`}>
                    {formatINR(Math.abs(session?.net_impact || 0))}
                  </p>
                  <p className={`text-xs mt-1 ${
                    (session?.net_impact || 0) >= 0 ? 'text-red-700' : 'text-green-700'
                  }`}>
                    = Shortage - Excess
                  </p>
                </div>
              </div>

              {/* Finance Comparison Row */}
              <div className="mt-4 p-4 bg-gradient-to-r from-indigo-50 to-purple-50 rounded-lg border border-indigo-200">
                <p className="text-sm font-semibold text-indigo-900 mb-3">💹 Financial Comparison: System vs Physical</p>
                <div className="flex items-center justify-center gap-4 flex-wrap">
                  <div className="text-center px-6 py-3 bg-white rounded-lg border border-slate-200">
                    <p className="text-xs text-slate-600 mb-1">System Stock Value</p>
                    <p className="text-xl font-bold text-slate-900">{formatINR(session?.total_system_value || 0)}</p>
                  </div>
                  <div className="text-3xl font-bold text-slate-400">−</div>
                  <div className="text-center px-6 py-3 bg-white rounded-lg border border-blue-200">
                    <p className="text-xs text-blue-600 mb-1">Physical Stock Value</p>
                    <p className="text-xl font-bold text-blue-900">{formatINR(session?.total_physical_value || 0)}</p>
                  </div>
                  <div className="text-3xl font-bold text-slate-400">=</div>
                  <div className={`text-center px-6 py-3 rounded-lg border-2 ${
                    (session?.net_impact || 0) >= 0 
                      ? 'bg-red-100 border-red-300' 
                      : 'bg-green-100 border-green-300'
                  }`}>
                    <p className={`text-xs mb-1 ${
                      (session?.net_impact || 0) >= 0 ? 'text-red-700' : 'text-green-700'
                    }`}>
                      {(session?.net_impact || 0) >= 0 ? 'Net Loss' : 'Net Gain'}
                    </p>
                    <p className={`text-xl font-bold ${
                      (session?.net_impact || 0) >= 0 ? 'text-red-900' : 'text-green-900'
                    }`}>
                      {formatINR(Math.abs(session?.net_impact || 0))}
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Finance Integration Banner */}
          <Card className="border-2 border-indigo-300 bg-gradient-to-r from-indigo-50 via-purple-50 to-blue-50">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-indigo-900">
                <BarChart3 className="h-5 w-5" />
                Stock + Finance Integration
              </CardTitle>
              <CardDescription className="text-indigo-700">
                <strong>All financial calculations are DP-based:</strong> Stock Difference × DP = Financial Impact
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                <div className="bg-blue-100 rounded-lg p-3 border border-blue-300">
                  <div className="font-bold text-blue-900 text-xs mb-1">Unbilled</div>
                  <div className="text-lg font-bold text-blue-700">{formatINR(session?.total_unbilled || 0)}</div>
                  <div className="text-xs text-blue-600 mt-1">→ Receivable</div>
                </div>
                <div className="bg-purple-100 rounded-lg p-3 border border-purple-300">
                  <div className="font-bold text-purple-900 text-xs mb-1">Staff Use</div>
                  <div className="text-lg font-bold text-purple-700">{formatINR(session?.total_staff_usage || 0)}</div>
                  <div className="text-xs text-purple-600 mt-1">→ Expense</div>
                </div>
                <div className="bg-red-100 rounded-lg p-3 border border-red-300">
                  <div className="font-bold text-red-900 text-xs mb-1">Shortage</div>
                  <div className="text-lg font-bold text-red-700">{formatINR(session?.total_shortage_value || 0)}</div>
                  <div className="text-xs text-red-600 mt-1">→ Loss</div>
                </div>
                <div className="bg-green-100 rounded-lg p-3 border border-green-300">
                  <div className="font-bold text-green-900 text-xs mb-1">Excess</div>
                  <div className="text-lg font-bold text-green-700">{formatINR(session?.total_excess_value || 0)}</div>
                  <div className="text-xs text-green-600 mt-1">→ Gain</div>
                </div>
              </div>
              <div className="mt-4 p-3 bg-white rounded-lg border border-slate-200">
                <div className="text-xs text-slate-700 space-y-1">
                  <p><strong className="text-indigo-900">Formula:</strong> All values = Quantity × Distributor Price (DP)</p>
                  <p><strong className="text-indigo-900">Classification:</strong></p>
                  <ul className="list-disc list-inside ml-2 space-y-0.5">
                    <li><strong className="text-blue-700">Receivable:</strong> Unbilled stock (to be recovered from customers)</li>
                    <li><strong className="text-purple-700">Expense:</strong> Staff consumption (operational cost)</li>
                    <li><strong className="text-red-700">Loss:</strong> Shortage/Theft/Damage (confirmed losses)</li>
                    <li><strong className="text-green-700">Gain:</strong> Excess stock (above system records)</li>
                  </ul>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Financial Summary Cards */}
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <Card className="border-l-4 border-l-blue-500">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <IndianRupee className="h-4 w-4 text-blue-500" />
                  Unbilled Stock (Receivable)
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-blue-600">
                  {formatINR(session?.total_unbilled || 0)}
                </div>
                <p className="text-xs text-slate-500 mt-1">Stock given without billing</p>
                <p className="text-xs text-blue-600 mt-1 font-medium">= Qty × DP</p>
              </CardContent>
            </Card>

            <Card className="border-l-4 border-l-purple-500">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <Package className="h-4 w-4 text-purple-500" />
                  Staff Usage (Expense)
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-purple-600">
                  {formatINR(session?.total_staff_usage || 0)}
                </div>
                <p className="text-xs text-slate-500 mt-1">Owner/Employee consumption</p>
                <p className="text-xs text-purple-600 mt-1 font-medium">= Qty × DP</p>
              </CardContent>
            </Card>

            <Card className="border-l-4 border-l-green-500">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-green-500" />
                  Warehouse Due
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-green-600">
                  {formatINR(session?.total_warehouse_due || 0)}
                </div>
                <p className="text-xs text-slate-500 mt-1">Stock at warehouse</p>
                <p className="text-xs text-green-600 mt-1 font-medium">= Qty × DP</p>
              </CardContent>
            </Card>

            <Card className="border-l-4 border-l-red-500">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-red-500" />
                  Customer Due (Deduction)
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-red-600">
                  -{formatINR(session?.total_customer_due || 0)}
                </div>
                <p className="text-xs text-slate-500 mt-1">Stock due from customers</p>
                <p className="text-xs text-red-600 mt-1 font-medium">= Qty × DP</p>
              </CardContent>
            </Card>
          </div>

          {/* Net Impact Cards with Financial Classification */}
          <div className="grid gap-4 md:grid-cols-3">
            <Card className="bg-gradient-to-br from-red-50 to-red-100 border-red-200">
              <CardHeader>
                <CardTitle className="text-red-800 flex items-center gap-2">
                  <TrendingDown className="h-5 w-5" />
                  Total Shortage (Loss)
                </CardTitle>
                <CardDescription className="text-red-700">
                  Financial Classification: <strong>Loss</strong>
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold text-red-600">
                  {formatINR(session?.total_shortage_value || 0)}
                </div>
                <p className="text-sm text-red-700 mt-1">Stock below system records</p>
                <p className="text-xs text-red-600 mt-2 font-medium">= Shortage Qty × DP</p>
              </CardContent>
            </Card>

            <Card className="bg-gradient-to-br from-blue-50 to-blue-100 border-blue-200">
              <CardHeader>
                <CardTitle className="text-blue-800 flex items-center gap-2">
                  <TrendingUp className="h-5 w-5" />
                  Total Excess (Gain)
                </CardTitle>
                <CardDescription className="text-blue-700">
                  Financial Classification: <strong>Gain</strong>
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold text-blue-600">
                  {formatINR(session?.total_excess_value || 0)}
                </div>
                <p className="text-sm text-blue-700 mt-1">Stock above system records</p>
                <p className="text-xs text-blue-600 mt-2 font-medium">= Excess Qty × DP</p>
              </CardContent>
            </Card>

            <Card className={`bg-gradient-to-br border-2 ${
              (session?.net_impact || 0) >= 0 
                ? 'from-red-50 to-red-100 border-red-300' 
                : 'from-green-50 to-green-100 border-green-300'
            }`}>
              <CardHeader>
                <CardTitle className={`flex items-center gap-2 ${
                  (session?.net_impact || 0) >= 0 ? 'text-red-800' : 'text-green-800'
                }`}>
                  <BarChart3 className="h-5 w-5" />
                  Net Financial Impact
                </CardTitle>
                <CardDescription className={
                  (session?.net_impact || 0) >= 0 ? 'text-red-700' : 'text-green-700'
                }>
                  = Shortage - Excess (DP-based)
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className={`text-4xl font-bold ${
                  (session?.net_impact || 0) >= 0 ? 'text-red-600' : 'text-green-600'
                }`}>
                  {formatINR(Math.abs(session?.net_impact || 0))}
                </div>
                <p className={`text-sm mt-1 ${
                  (session?.net_impact || 0) >= 0 ? 'text-red-700' : 'text-green-700'
                }`}>
                  {(session?.net_impact || 0) >= 0 ? 'Total Loss' : 'Total Gain'}
                </p>
                <p className="text-xs text-slate-600 mt-2">All calculations: Qty × DP</p>
              </CardContent>
            </Card>
          </div>

          {/* Financial Breakdown */}
          <Card className="border-2 border-slate-300">
            <CardHeader className="bg-gradient-to-r from-slate-50 to-slate-100">
              <CardTitle className="flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-indigo-600" />
                Financial Breakdown by Category (DP-Based)
              </CardTitle>
              <CardDescription>Detailed financial mapping of stock movements - All values calculated using Distributor Price</CardDescription>
            </CardHeader>
            <CardContent className="pt-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between p-4 bg-blue-50 rounded-lg border-l-4 border-blue-500">
                  <div className="flex items-center gap-3">
                    <IndianRupee className="h-5 w-5 text-blue-600" />
                    <div>
                      <p className="font-semibold text-blue-900">Receivable (Unbilled Stock)</p>
                      <p className="text-sm text-blue-700">Customers who have taken stock but not yet billed</p>
                      <p className="text-xs text-blue-600 mt-1">Formula: Unbilled Qty × DP</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-2xl font-bold text-blue-600">{formatINR(session?.total_unbilled || 0)}</p>
                    <p className="text-xs text-blue-700">Assets (To Recover)</p>
                  </div>
                </div>

                <div className="flex items-center justify-between p-4 bg-purple-50 rounded-lg border-l-4 border-purple-500">
                  <div className="flex items-center gap-3">
                    <Package className="h-5 w-5 text-purple-600" />
                    <div>
                      <p className="font-semibold text-purple-900">Expense (Staff Usage)</p>
                      <p className="text-sm text-purple-700">Owner/employee consumption & usage</p>
                      <p className="text-xs text-purple-600 mt-1">Formula: Staff Usage Qty × DP</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-2xl font-bold text-purple-600">{formatINR(session?.total_staff_usage || 0)}</p>
                    <p className="text-xs text-purple-700">Operational Cost</p>
                  </div>
                </div>

                <div className="flex items-center justify-between p-4 bg-red-50 rounded-lg border-l-4 border-red-500">
                  <div className="flex items-center gap-3">
                    <AlertTriangle className="h-5 w-5 text-red-600" />
                    <div>
                      <p className="font-semibold text-red-900">Loss (Shortage/Theft/Damage)</p>
                      <p className="text-sm text-red-700">Stock missing, stolen, damaged, or expired</p>
                      <p className="text-xs text-red-600 mt-1">Formula: Shortage Qty × DP</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-2xl font-bold text-red-600">{formatINR(session?.total_shortage_value || 0)}</p>
                    <p className="text-xs text-red-700">Confirmed Losses</p>
                  </div>
                </div>

                <div className="flex items-center justify-between p-4 bg-green-50 rounded-lg border-l-4 border-green-500">
                  <div className="flex items-center gap-3">
                    <TrendingUp className="h-5 w-5 text-green-600" />
                    <div>
                      <p className="font-semibold text-green-900">Gain (Excess Stock)</p>
                      <p className="text-sm text-green-700">Stock above system records (windfall/counting errors)</p>
                      <p className="text-xs text-green-600 mt-1">Formula: Excess Qty × DP</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-2xl font-bold text-green-600">{formatINR(session?.total_excess_value || 0)}</p>
                    <p className="text-xs text-green-700">Unexpected Gains</p>
                  </div>
                </div>

                {/* Summary Row */}
                <div className={`flex items-center justify-between p-4 rounded-lg border-2 ${
                  (session?.net_impact || 0) >= 0 
                    ? 'bg-red-100 border-red-400' 
                    : 'bg-green-100 border-green-400'
                }`}>
                  <div className="flex items-center gap-3">
                    <BarChart3 className={`h-6 w-6 ${
                      (session?.net_impact || 0) >= 0 ? 'text-red-700' : 'text-green-700'
                    }`} />
                    <div>
                      <p className={`font-bold text-lg ${
                        (session?.net_impact || 0) >= 0 ? 'text-red-900' : 'text-green-900'
                      }`}>
                        NET FINANCIAL IMPACT
                      </p>
                      <p className={`text-sm ${
                        (session?.net_impact || 0) >= 0 ? 'text-red-700' : 'text-green-700'
                      }`}>
                        = Total Shortage - Total Excess
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className={`text-3xl font-bold ${
                      (session?.net_impact || 0) >= 0 ? 'text-red-700' : 'text-green-700'
                    }`}>
                      {formatINR(Math.abs(session?.net_impact || 0))}
                    </p>
                    <p className={`text-sm font-medium ${
                      (session?.net_impact || 0) >= 0 ? 'text-red-700' : 'text-green-700'
                    }`}>
                      {(session?.net_impact || 0) >= 0 ? 'LOSS' : 'GAIN'}
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Additional Finance Info */}
          <Card className="bg-gradient-to-r from-amber-50 to-yellow-50 border-amber-200">
            <CardHeader>
              <CardTitle className="text-amber-900 flex items-center gap-2">
                Financial Integration Notes
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2 text-sm text-amber-900">
                <p><strong>All financial calculations use Distributor Price (DP):</strong></p>
                <ul className="list-disc list-inside ml-2 space-y-1">
                  <li><strong>Stock Difference × DP = Financial Impact</strong></li>
                  <li><strong>Receivable:</strong> Track unbilled stock for revenue recovery</li>
                  <li><strong>Expense:</strong> Staff usage as operational cost</li>
                  <li><strong>Loss:</strong> Shortage/theft/damage as confirmed losses</li>
                  <li><strong>Gain:</strong> Excess stock as unexpected gains</li>
                  <li><strong>Net Impact:</strong> Overall financial health (Loss if positive, Gain if negative)</li>
                </ul>
                <p className="mt-3 pt-3 border-t border-amber-300">
                  <strong>Why DP-based?</strong> Distributor Price represents actual cost to business, 
                  providing accurate financial impact assessment for decision-making and accounting.
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Previous content continues... */}
          <Card>
            <CardHeader>
              <CardTitle>Product-wise Financial Impact</CardTitle>
              <CardDescription>Detailed product breakdown</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex items-center justify-between p-4 bg-blue-50 rounded-lg">
                  <div className="flex items-center gap-3">
                    <IndianRupee className="h-5 w-5 text-blue-600" />
                    <div>
                      <p className="font-medium text-slate-900">Receivable (Unbilled Stock)</p>
                      <p className="text-sm text-slate-600">Customers who have taken stock but not yet billed</p>
                    </div>
                  </div>
                  <div className="text-xl font-bold text-blue-600">
                    {formatINR(session?.total_receivable || 0)}
                  </div>
                </div>

                <div className="flex items-center justify-between p-4 bg-purple-50 rounded-lg">
                  <div className="flex items-center gap-3">
                    <Package className="h-5 w-5 text-purple-600" />
                    <div>
                      <p className="font-medium text-slate-900">Expense (Staff Usage)</p>
                      <p className="text-sm text-slate-600">Stock consumed by staff or owner for business use</p>
                    </div>
                  </div>
                  <div className="text-xl font-bold text-purple-600">
                    {formatINR(session?.total_expense || 0)}
                  </div>
                </div>

                <div className="flex items-center justify-between p-4 bg-red-50 rounded-lg">
                  <div className="flex items-center gap-3">
                    <AlertTriangle className="h-5 w-5 text-red-600" />
                    <div>
                      <p className="font-medium text-slate-900">Loss (Theft/Damage/Expired)</p>
                      <p className="text-sm text-slate-600">Stock lost due to theft, damage, or expiry</p>
                    </div>
                  </div>
                  <div className="text-xl font-bold text-red-600">
                    {formatINR(session?.total_loss || 0)}
                  </div>
                </div>

                <div className="flex items-center justify-between p-4 bg-orange-50 rounded-lg">
                  <div className="flex items-center gap-3">
                    <TrendingUp className="h-5 w-5 text-orange-600" />
                    <div>
                      <p className="font-medium text-slate-900">In Transit (Courier)</p>
                      <p className="text-sm text-slate-600">Stock currently in delivery to customers</p>
                    </div>
                  </div>
                  <div className="text-xl font-bold text-orange-600">
                    {formatINR(session?.total_in_transit || 0)}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Excel Upload Dialog */}
      {showExcelUpload && (
        <ExcelStockUpload
          onStockDataLoaded={handleExcelData}
          onClose={() => setShowExcelUpload(false)}
        />
      )}
    </div>
  )
}
