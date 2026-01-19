"use client"

import { useEffect, useRef, useState, type ChangeEvent } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { Search, Loader2, CheckCircle2, Upload, RotateCcw, Camera, Scan, Keyboard, AlertCircle, AlertTriangle } from "lucide-react"
import { useRouter } from "next/navigation"
import { read, utils } from "xlsx"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

interface Product {
  id: string
  name: string
  product_code: string | null
  barcode?: string | null
  category: string | null
  current_stock: number
  unit: string
}

interface PhysicalQuantity {
  product_id: string
  physical_qty: number
  system_stock?: number  // Opening from Excel
}

interface StartAuditDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function StartAuditDialog({ open, onOpenChange }: StartAuditDialogProps) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [allProducts, setAllProducts] = useState<Product[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [searchTerm, setSearchTerm] = useState("")
  const [physicalQuantities, setPhysicalQuantities] = useState<Record<string, string>>({})
  const [auditDate, setAuditDate] = useState(new Date().toISOString().split("T")[0])
  const [financialYear, setFinancialYear] = useState("")
  const [auditPeriod, setAuditPeriod] = useState("")
  const [notes, setNotes] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [uploadInfo, setUploadInfo] = useState<{ filename: string; matched: number; unmatched: number } | null>(null)
  const [uploadingSheet, setUploadingSheet] = useState(false)
  const [usingUploadData, setUsingUploadData] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  
  // Barcode scanner states
  const [showBarcodeScanner, setShowBarcodeScanner] = useState(false)
  const [scanMode, setScanMode] = useState<'camera' | 'manual' | 'hardware'>('camera')
  const [cameraActive, setCameraActive] = useState(false)
  const [cameraLoading, setCameraLoading] = useState(false)
  const [barcodeInput, setBarcodeInput] = useState("")
  const [scanError, setScanError] = useState<string | null>(null)
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const barcodeInputRef = useRef<HTMLInputElement>(null)

  // Automatically calculate financial year and period based on audit date
  useEffect(() => {
    if (auditDate) {
      const date = new Date(auditDate)
      const year = date.getFullYear()
      const month = date.getMonth() + 1

      // Financial year: Apr-Mar
      const fy = month >= 4 ? `${year}-${year + 1}` : `${year - 1}-${year}`
      setFinancialYear(fy)

      // Audit period: Month Year
      const monthNames = [
        "January",
        "February",
        "March",
        "April",
        "May",
        "June",
        "July",
        "August",
        "September",
        "October",
        "November",
        "December",
      ]
      setAuditPeriod(`${monthNames[month - 1]} ${year}`)
    }
  }, [auditDate])

  // Fetch products
  useEffect(() => {
    if (open) {
      fetchProducts()
    }
  }, [open])

  const fetchProducts = async () => {
    setError(null)
    setLoading(true)
    try {
      const response = await fetch("/api/products")
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }
      const data = await response.json()
      
      // Handle different response formats
      if (Array.isArray(data)) {
        setProducts(data)
        setAllProducts(data)
        console.log(`Loaded ${data.length} products`)
      } else if (data.success && data.data) {
        setProducts(data.data)
        setAllProducts(data.data)
        console.log(`Loaded ${data.data.length} products`)
      } else if (data.products) {
        setProducts(data.products)
        setAllProducts(data.products)
        console.log(`Loaded ${data.products.length} products`)
      } else if (data.error) {
        throw new Error(data.error)
      } else {
        console.error("Unexpected data format:", data)
        throw new Error("Unexpected response format from server")
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error'
      console.error("Failed to fetch products:", error)
      setError(`Failed to load products: ${errorMessage}`)
    } finally {
      setLoading(false)
    }
  }

  const normalizeKey = (key: string) => key.replace(/[^a-z0-9]/gi, "").toLowerCase()
  const parseQty = (value: unknown) => {
    const n = Number(value)
    return Number.isFinite(n) ? n : 0
  }

  const mapRowToProduct = (row: Record<string, unknown>) => {
    const normalized = Object.fromEntries(
      Object.entries(row).map(([k, v]) => [normalizeKey(k), v])
    ) as Record<string, unknown>

    const productId = normalized.productid ?? normalized.id ?? null
    const productCode = normalized.productcode ?? normalized.pcode ?? normalized.code ?? null
    const productName =
      normalized.productname ?? normalized.itemname ?? normalized.product ?? normalized.name ?? null
    const openingQty =
      normalized.opening ??
      normalized.openingqty ??
      normalized.systemqty ??
      normalized.systemquantity ??
      normalized.currentstock ??
      normalized.balance ??
      normalized.stock ??
      null

    if (!productId && !productCode && !productName) return null

    return {
      productId: productId ? String(productId).trim() : null,
      productCode: productCode ? String(productCode).trim() : null,
      productName: productName ? String(productName).trim() : null,
      openingQty: parseQty(openingQty),
    }
  }

  const findHeaderRowIndex = (rows: unknown[][]) => {
    const idHeaders = ["productid", "id", "productcode", "pcode", "code", "itemcode"]
    const nameHeaders = ["productname", "product", "itemname", "name", "item"]
    const qtyHeaders = [
      "opening",
      "openingqty",
      "systemqty",
      "systemquantity",
      "currentstock",
      "balance",
      "stock",
    ]

    return rows.findIndex((row) => {
      const normalizedCells = row
        .filter((cell) => cell !== null && cell !== undefined)
        .map((cell) => normalizeKey(String(cell)))
      if (!normalizedCells.length) return false

      const hasId = normalizedCells.some((c) => idHeaders.includes(c))
      const hasName = normalizedCells.some((c) => nameHeaders.includes(c))
      const hasQty = normalizedCells.some((c) => qtyHeaders.includes(c))
      return (hasId || hasName) && hasQty
    })
  }

  const extractDates = (rows: unknown[][]) => {
    let foundFrom: string | null = null
    let foundTo: string | null = null

    for (const row of rows.slice(0, 15)) {
      for (let i = 0; i < row.length; i++) {
        const cell = row[i]
        if (!cell) continue
        const key = normalizeKey(String(cell))
        const next = row[i + 1]
        if (key === "fromdate" && next) {
          foundFrom = String(next)
        }
        if (key === "todate" && next) {
          foundTo = String(next)
        }
      }
    }

    const parseDate = (val: string | null) => {
      if (!val) return null
      const d = new Date(val)
      return Number.isNaN(d.getTime()) ? null : d
    }

    return { from: parseDate(foundFrom), to: parseDate(foundTo) }
  }

  const handleUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return
    setUploadingSheet(true)
    setUploadError(null)
    setUploadInfo(null)
    setPhysicalQuantities({})

    try {
      if (!allProducts.length) {
        throw new Error("Products not loaded yet")
      }

      const buffer = await file.arrayBuffer()
      const workbook = read(buffer, { type: "array" })
      const firstSheet = workbook.Sheets[workbook.SheetNames[0]]
      const rawRows = utils.sheet_to_json<unknown[]>(firstSheet, { header: 1, defval: null })

      if (!rawRows.length) {
        throw new Error("Sheet is empty")
      }

      const headerIndex = findHeaderRowIndex(rawRows)
      if (headerIndex === -1) {
        throw new Error("Could not find a header row with product and opening columns")
      }

      const headerRow = rawRows[headerIndex]
      const dataRows = rawRows.slice(headerIndex + 1)
      const parsedRows = dataRows.map((row) => {
        const obj: Record<string, unknown> = {}
        headerRow.forEach((key, idx) => {
          if (key === null || key === undefined) return
          obj[String(key)] = row[idx]
        })
        return obj
      })

      const parsed = parsedRows
        .map(mapRowToProduct)
        .filter(Boolean) as Array<{ productId: string | null; productCode: string | null; productName: string | null; openingQty: number }>

      if (!parsed.length) {
        throw new Error("No product identifiers found in file")
      }

      const matched: Product[] = []
      const unmatched: string[] = []
      const seen = new Set<string>()

      parsed.forEach((row) => {
        let match: Product | undefined

        if (row.productId) {
          match = allProducts.find((p) => p.id.toLowerCase() === row.productId!.toLowerCase())
        }
        if (!match && row.productCode) {
          match = allProducts.find((p) => p.product_code?.toLowerCase() === row.productCode!.toLowerCase())
        }
        if (!match && row.productName) {
          match = allProducts.find((p) => p.name.toLowerCase() === row.productName!.toLowerCase())
        }

        if (match && !seen.has(match.id)) {
          seen.add(match.id)
          matched.push({ ...match, current_stock: parseQty(row.openingQty ?? match.current_stock) })
        } else if (!match) {
          const label = row.productId || row.productCode || row.productName || "Unknown"
          unmatched.push(String(label))
        }
      })

      if (!matched.length) {
        throw new Error("No products matched with the system list")
      }

      setProducts(matched)
      setUsingUploadData(true)
      setUploadInfo({ filename: file.name, matched: matched.length, unmatched: unmatched.length })

      // Try to pull audit date from the sheet (uses ToDate if present)
      const { to } = extractDates(rawRows)
      if (to) {
        const iso = to.toISOString().split("T")[0]
        setAuditDate(iso)
      }

      if (unmatched.length) {
        setUploadError(`Skipped ${unmatched.length} rows. Unmatched identifiers: ${unmatched.slice(0, 5).join(", ")}${unmatched.length > 5 ? "..." : ""}`)
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to read file"
      setUploadError(message)
      setUsingUploadData(false)
      setProducts(allProducts)
    } finally {
      setUploadingSheet(false)
      if (fileInputRef.current) {
        fileInputRef.current.value = ""
      }
    }
  }

  const resetUpload = () => {
    setProducts(allProducts)
    setUsingUploadData(false)
    setUploadError(null)
    setUploadInfo(null)
    setPhysicalQuantities({})
  }

  const filteredProducts = products.filter(
    (p) =>
      p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.product_code?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.category?.toLowerCase().includes(searchTerm.toLowerCase())
  )

  const handlePhysicalQtyChange = (productId: string, value: string) => {
    setPhysicalQuantities((prev) => ({
      ...prev,
      [productId]: value,
    }))
  }

  // Barcode scanner functions
  const startCamera = async () => {
    setScanError(null)
    setCameraLoading(true)
    
    try {
      // Check if camera API is available
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Camera API not available. Please use HTTPS or localhost.')
      }

      // Check secure context
      if (window.isSecureContext === false) {
        throw new Error('Camera requires HTTPS. Please access this page via HTTPS or localhost.')
      }

      // Show waiting message while browser asks for permission
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } }
      })
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        setCameraStream(stream)
        await videoRef.current.play()
        setCameraActive(true)
        setScanError(null)
      }
    } catch (err: any) {
      console.error('Camera error:', err)
      // Handle specific error types
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        setScanError("📷 Camera permission denied. Click 'Manual' to type the barcode instead.")
      } else if (err.name === 'NotFoundError') {
        setScanError("📷 No camera found on this device. Use 'Manual' mode.")
      } else if (err.name === 'NotReadableError') {
        setScanError("📷 Camera is in use by another app. Use 'Manual' mode.")
      } else if (err.message?.includes('HTTPS') || err.message?.includes('secure')) {
        setScanError("🔒 Camera requires HTTPS. Use 'Manual' mode to type barcode.")
      } else {
        setScanError(`📷 Camera error: ${err.message || 'Unknown error'}. Use 'Manual' mode.`)
      }
      setScanMode('manual')
      setCameraActive(false)
    } finally {
      setCameraLoading(false)
    }
  }

  const stopCamera = () => {
    if (cameraStream) {
      cameraStream.getTracks().forEach(track => track.stop())
      setCameraStream(null)
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
    setCameraActive(false)
  }

  const handleBarcodeDetected = async (barcode: string) => {
    setScanError(null)
    
    // Find product by barcode OR product_code
    const product = allProducts.find(p => 
      p.barcode === barcode || p.product_code === barcode
    )
    
    if (!product) {
      setScanError(`Product not found with barcode: ${barcode}`)
      setBarcodeInput("")
      return
    }

    // Auto-scroll to product in table
    const productElement = document.getElementById(`product-${product.id}`)
    if (productElement) {
      productElement.scrollIntoView({ behavior: 'smooth', block: 'center' })
      productElement.classList.add('ring-4', 'ring-blue-500')
      setTimeout(() => {
        productElement.classList.remove('ring-4', 'ring-blue-500')
      }, 2000)
    }

    // Focus on the quantity input for this product
    const qtyInput = document.getElementById(`qty-${product.id}`) as HTMLInputElement
    if (qtyInput) {
      qtyInput.focus()
      qtyInput.select()
    }

    setBarcodeInput("")
    
    // Auto-close scanner to let user enter quantity
    setTimeout(() => {
      setShowBarcodeScanner(false)
      stopCamera()
    }, 500)
  }

  const handleManualBarcodeSubmit = () => {
    if (barcodeInput.trim()) {
      handleBarcodeDetected(barcodeInput.trim())
    }
  }

  useEffect(() => {
    if (scanMode === 'camera' && showBarcodeScanner) {
      startCamera()
    } else {
      stopCamera()
    }
    return () => stopCamera()
  }, [scanMode, showBarcodeScanner])

  // Barcode detection loop
  useEffect(() => {
    if (!cameraActive || !videoRef.current || !canvasRef.current) return

    let animationId: number
    const detectBarcode = async () => {
      if (!videoRef.current || !canvasRef.current || !cameraActive) return

      const video = videoRef.current
      const canvas = canvasRef.current
      const context = canvas.getContext("2d")

      if (!context || video.readyState !== video.HAVE_ENOUGH_DATA) {
        animationId = requestAnimationFrame(detectBarcode)
        return
      }

      canvas.width = video.videoWidth
      canvas.height = video.videoHeight
      context.drawImage(video, 0, 0, canvas.width, canvas.height)

      if ('BarcodeDetector' in window) {
        try {
          const barcodeDetector = new (window as any).BarcodeDetector({
            formats: ['code_128', 'code_39', 'ean_13', 'ean_8', 'upc_a', 'upc_e']
          })
          const barcodes = await barcodeDetector.detect(canvas)
          
          if (barcodes.length > 0) {
            handleBarcodeDetected(barcodes[0].rawValue)
            return
          }
        } catch (err) {
          console.error("Barcode detection error:", err)
        }
      } else {
        // BarcodeDetector not supported - show message once
        if (!scanError) {
          setScanError("Barcode detection not supported in this browser. Please use Manual mode to type the barcode.")
        }
      }

      animationId = requestAnimationFrame(detectBarcode)
    }

    detectBarcode()
    return () => {
      if (animationId) cancelAnimationFrame(animationId)
    }
  }, [cameraActive, allProducts])

  const handleSubmit = async () => {
    // Validate
    const entries = Object.entries(physicalQuantities).filter(([_, qty]) => qty.trim() !== "")
    if (entries.length === 0) {
      alert("Please enter physical quantity for at least one product")
      return
    }

    // Build physical quantities with system_stock (Opening from Excel/products)
    const physicalQtys: PhysicalQuantity[] = entries.map(([product_id, qty]) => {
      // Find product to get system stock (Opening)
      const product = products.find(p => p.id === product_id)
      return {
        product_id,
        physical_qty: parseFloat(qty),  // Stock in Store (user input)
        system_stock: product?.current_stock || 0,  // Opening from Excel/system
      }
    })

    setSubmitting(true)
    try {
      const response = await fetch("/api/audit/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          audit_date: auditDate,
          financial_year: financialYear,
          audit_period: auditPeriod,
          physical_quantities: physicalQtys,
          notes,
        }),
      })

      const data = await response.json()
      if (data.success) {
        alert("Audit completed successfully!")
        onOpenChange(false)
        router.refresh()
        // Reset form
        setPhysicalQuantities({})
        setNotes("")
      } else {
        alert(`Error: ${data.error}`)
      }
    } catch (error) {
      console.error("Failed to start audit:", error)
      alert("Failed to start audit")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto">
        <DialogHeader className="border-b border-slate-100 pb-4">
          <DialogTitle className="text-xl font-semibold text-slate-800 flex items-center gap-2">
            Start New Audit
          </DialogTitle>
          <DialogDescription className="text-sm mt-2 text-slate-500">
            Enter <strong>Stock in Store</strong> (physical count). Formula: Physical Stock = Store Stock + Unbilled + Staff Usage + Warehouse Due. Final = Physical - Customer Due.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 py-4">
          {/* Audit Date & Period */}
          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="audit_date" className="text-sm font-medium text-slate-600">
                Audit Date
              </Label>
              <Input
                id="audit_date"
                type="date"
                value={auditDate}
                onChange={(e) => setAuditDate(e.target.value)}
                className="border focus:border-blue-400"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-medium text-slate-600">Financial Year</Label>
              <Input value={financialYear} disabled className="bg-slate-50 text-slate-600" />
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-medium text-slate-600">Audit Period</Label>
              <Input value={auditPeriod} disabled className="bg-slate-50 text-slate-600" />
            </div>
          </div>

          {/* Notes */}
          <div className="space-y-2">
            <Label htmlFor="notes" className="text-sm font-medium text-slate-600">
               Notes <span className="text-xs font-normal text-slate-400">(Optional)</span>
            </Label>
            <Textarea
              id="notes"
              placeholder="Add any notes about this audit..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              className="resize-none border focus:border-blue-400"
            />
          </div>

          {/* Excel Upload */}
          <div className="rounded-lg border border-slate-200 p-4 bg-slate-50/50 space-y-3">
            <div className="flex items-start justify-between gap-4">
              <div>
                <Label className="text-sm font-medium text-slate-600">
                  Import System Quantities (Excel)
                </Label>
                <p className="text-xs text-slate-700 mt-1.5 leading-relaxed">
                  Upload .xlsx/.xls/.csv with columns: <strong>product_id</strong> / <strong>product_code</strong> / <strong>product_name</strong> and <strong>opening</strong> (system quantity).
                </p>
              </div>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="default"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadingSheet}
                  className="bg-blue-600 hover:bg-blue-700"
                >
                  <Upload className="h-4 w-4 mr-2" />
                  {uploadingSheet ? "Reading..." : "Upload Excel"}
                </Button>
                {usingUploadData && (
                  <Button type="button" variant="outline" size="sm" onClick={resetUpload}>
                    <RotateCcw className="h-4 w-4 mr-2" />
                    Reset
                  </Button>
                )}
              </div>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              onChange={handleUpload}
            />

            {uploadInfo && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2.5 flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                <span className="text-sm font-medium text-emerald-900">
                  Loaded {uploadInfo.matched} products from {uploadInfo.filename}
                  {uploadInfo.unmatched > 0 && (
                    <span className="text-amber-700 ml-1">({uploadInfo.unmatched} unmatched)</span>
                  )}
                </span>
              </div>
            )}
            {uploadError && (
              <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2.5 text-sm text-amber-900 flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-600 mt-0.5" />
                <span>{uploadError}</span>
              </div>
            )}
          </div>

          {/* Product Search */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="search" className="text-sm font-semibold flex items-center gap-1">
                Search Products
              </Label>
              <Button
                type="button"
                variant="default"
                size="sm"
                onClick={() => setShowBarcodeScanner(!showBarcodeScanner)}
                className="bg-slate-900 hover:bg-slate-800"
              >
                <Camera className="h-4 w-4 mr-2" />
                {showBarcodeScanner ? 'Hide Scanner' : 'Scan Barcode'}
              </Button>
            </div>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
              <Input
                id="search"
                placeholder="Search by name, code, or category..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 h-11 border-2 focus:border-blue-500"
              />
            </div>
          </div>

          {/* Barcode Scanner */}
          {showBarcodeScanner && (
            <Card className="border border-slate-300">
              <CardHeader className="bg-gradient-to-r from-slate-800 to-slate-700 text-white pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Camera className="h-5 w-5" />
                  Quick Barcode Scanner
                </CardTitle>
                <CardDescription className="text-slate-200 text-sm">
                  Scan to find product instantly
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-4 space-y-3">
                {/* Scanner Mode Selector */}
                <div className="grid grid-cols-3 gap-2">
                  <Button
                    type="button"
                    variant={scanMode === 'camera' ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => {
                      setScanMode('camera')
                      setScanError(null)
                    }}
                    className={scanMode === 'camera' ? 'bg-slate-900' : ''}
                  >
                    <Camera className="h-4 w-4 mr-1" />
                    Camera
                  </Button>
                  <Button
                    type="button"
                    variant={scanMode === 'hardware' ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => {
                      setScanMode('hardware')
                      setScanError(null)
                      stopCamera()
                    }}
                  >
                    <Scan className="h-4 w-4 mr-1" />
                    Scanner
                  </Button>
                  <Button
                    type="button"
                    variant={scanMode === 'manual' ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => {
                      setScanMode('manual')
                      setScanError(null)
                      stopCamera()
                    }}
                  >
                    <Keyboard className="h-4 w-4 mr-1" />
                    Manual
                  </Button>
                </div>

                {/* Camera View */}
                {scanMode === 'camera' && (
                  <div className="space-y-2">
                    {cameraLoading && (
                      <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-center">
                        <div className="flex items-center justify-center gap-2 text-blue-900">
                          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
                          <span className="text-sm font-medium">Waiting for camera permission...</span>
                        </div>
                        <p className="text-xs text-blue-700 mt-1">Please allow camera access in your browser</p>
                      </div>
                    )}
                    {!cameraLoading && (
                      <div className="bg-blue-50 border border-blue-200 rounded-lg p-2 text-xs text-blue-900">
                        <strong>Tip:</strong> If camera scanning doesn't work, switch to <strong>Manual</strong> mode and type the barcode manually.
                      </div>
                    )}
                    <div className="relative rounded-lg overflow-hidden bg-black">
                      <video
                        ref={videoRef}
                        className="w-full h-auto max-h-64 object-contain"
                        playsInline
                        muted
                      />
                      {!cameraLoading && (
                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                          <div className="border-2 border-blue-400 rounded-lg w-64 h-32 relative">
                            <div className="absolute top-0 left-0 w-4 h-4 border-t-4 border-l-4 border-blue-600"></div>
                            <div className="absolute top-0 right-0 w-4 h-4 border-t-4 border-r-4 border-blue-600"></div>
                            <div className="absolute bottom-0 left-0 w-4 h-4 border-b-4 border-l-4 border-blue-600"></div>
                            <div className="absolute bottom-0 right-0 w-4 h-4 border-b-4 border-r-4 border-blue-600"></div>
                            <div className="absolute inset-0 flex items-center justify-center">
                              <p className="text-white text-xs bg-black/50 px-2 py-1 rounded">Align barcode here</p>
                            </div>
                          </div>
                        </div>
                      )}
                      <canvas ref={canvasRef} className="hidden" />
                    </div>
                  </div>
                )}

                {/* Manual/Hardware Input */}
                {(scanMode === 'manual' || scanMode === 'hardware') && (
                  <div className="space-y-2">
                    <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-2 text-xs text-yellow-900">
                      <strong>📝 Manual Mode:</strong> Type the barcode number from the product (e.g., 8906031124651) and click Find.
                    </div>
                    <Label htmlFor="barcode_input" className="text-sm font-medium">
                      {scanMode === 'manual' ? 'Type Barcode' : 'Scan with Scanner'}
                    </Label>
                    <div className="flex gap-2">
                      <Input
                        id="barcode_input"
                        ref={barcodeInputRef}
                        type="text"
                        value={barcodeInput}
                        onChange={(e) => setBarcodeInput(e.target.value)}
                        onKeyPress={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault()
                            handleManualBarcodeSubmit()
                          }
                        }}
                        placeholder="Enter barcode number (e.g., 8906031124651)..."
                        className="font-mono"
                        autoFocus
                      />
                      <Button
                        type="button"
                        onClick={handleManualBarcodeSubmit}
                        disabled={!barcodeInput.trim()}
                      >
                        Find
                      </Button>
                    </div>
                  </div>
                )}

                {/* Error Display */}
                {scanError && (
                  <div className="bg-red-50 border border-red-200 rounded-lg p-3 flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 text-red-600" />
                    <p className="text-sm text-red-900">{scanError}</p>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Error Display */}
          {error && (
            <div className="rounded-lg bg-red-50 border border-red-300 p-3.5 flex items-start gap-2">
              <AlertTriangle className="h-5 w-5 text-red-600 mt-0.5" />
              <span className="text-sm font-medium text-red-900">{error}</span>
            </div>
          )}

          {/* Product List */}
          <div className="rounded-lg border-2 border-slate-200 shadow-sm">
            <div className="max-h-96 overflow-y-auto">
              {loading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
                  <span className="ml-2 text-sm text-slate-500">Loading products...</span>
                </div>
              ) : filteredProducts.length === 0 && searchTerm ? (
                <div className="py-8 text-center text-sm text-slate-500">
                  No products match your search
                </div>
              ) : filteredProducts.length === 0 ? (
                <div className="py-8 text-center text-sm text-slate-500">
                  <p>No products found in database</p>
                  <p className="mt-2 text-xs">Please add products first via Products page</p>
                </div>
              ) : (
                <table className="w-full">
                  <thead className="sticky top-0 bg-gradient-to-r from-slate-100 to-slate-50 border-b-2 border-slate-200">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-bold text-slate-700 uppercase tracking-wide">Product</th>
                      <th className="px-4 py-3 text-left text-xs font-bold text-slate-700 uppercase tracking-wide">Code</th>
                      <th className="px-4 py-3 text-left text-xs font-bold text-slate-700 uppercase tracking-wide">Category</th>
                      <th className="px-4 py-3 text-right text-xs font-bold text-slate-700 uppercase tracking-wide">Opening (System)</th>
                      <th className="px-4 py-3 text-center text-xs font-bold text-blue-700 uppercase tracking-wide bg-blue-50">Store Stock</th>
                      <th className="px-4 py-3 text-center text-xs font-bold text-slate-700 uppercase tracking-wide">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredProducts.map((product) => (
                      <tr 
                        key={product.id} 
                        id={`product-${product.id}`}
                        className="hover:bg-blue-50/50 transition-colors"
                      >
                        <td className="px-4 py-3 text-sm font-medium text-slate-900">{product.name}</td>
                        <td className="px-4 py-3 text-xs font-mono text-slate-600 bg-slate-50">{product.product_code || "-"}</td>
                        <td className="px-4 py-3 text-sm text-slate-600">
                          <span className="inline-block px-2 py-0.5 rounded-full bg-slate-100 text-xs">
                            {product.category || "General"}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-sm text-right font-mono text-slate-700">
                          {product.current_stock} <span className="text-xs text-slate-500">{product.unit}</span>
                        </td>
                        <td className="px-4 py-3 bg-blue-50/30">
                          <Input
                            id={`qty-${product.id}`}
                            type="number"
                            step="0.01"
                            min="0"
                            placeholder="0"
                            value={physicalQuantities[product.id] || ""}
                            onChange={(e) => handlePhysicalQtyChange(product.id, e.target.value)}
                            className="w-28 text-center font-medium border-2 focus:border-blue-500 focus:bg-white"
                          />
                        </td>
                        <td className="px-4 py-3 text-center">
                          {physicalQuantities[product.id] ? (
                            <CheckCircle2 className="h-5 w-5 text-green-600 mx-auto" />
                          ) : (
                            <div className="h-5 w-5 mx-auto rounded-full border-2 border-slate-300"></div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between bg-slate-50 rounded-lg p-3 border border-slate-200">
            <div className="text-sm text-slate-700">
              <span className="font-bold text-blue-600 text-lg">{Object.keys(physicalQuantities).filter((k) => physicalQuantities[k]).length}</span>
              <span className="mx-1 text-slate-500">/</span>
              <span className="font-bold text-slate-900 text-lg">{products.length}</span>
              <span className="ml-2">products entered</span>
            </div>
            <div className="text-xs text-slate-500">
              {Math.round((Object.keys(physicalQuantities).filter((k) => physicalQuantities[k]).length / (products.length || 1)) * 100)}% complete
            </div>
          </div>
        </div>

        <DialogFooter className="border-t pt-4 gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={submitting} className="px-6">
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={submitting} className="px-6 bg-emerald-600 hover:bg-emerald-700">
            {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {submitting ? "Completing Audit..." : "Complete Audit"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
