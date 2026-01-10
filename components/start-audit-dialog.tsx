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
import { Search, Loader2, CheckCircle2, Upload, RotateCcw } from "lucide-react"
import { useRouter } from "next/navigation"
import { read, utils } from "xlsx"

interface Product {
  id: string
  name: string
  product_code: string | null
  category: string | null
  current_stock: number
  unit: string
}

interface PhysicalQuantity {
  product_id: string
  physical_qty: number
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

  const handleSubmit = async () => {
    // Validate
    const entries = Object.entries(physicalQuantities).filter(([_, qty]) => qty.trim() !== "")
    if (entries.length === 0) {
      alert("Please enter physical quantity for at least one product")
      return
    }

    const physicalQtys: PhysicalQuantity[] = entries.map(([product_id, qty]) => ({
      product_id,
      physical_qty: parseFloat(qty),
    }))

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
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Start New Audit</DialogTitle>
          <DialogDescription>
            Enter physical quantity for each product. System will automatically fetch other details.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Audit Date & Period */}
          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="audit_date">Audit Date</Label>
              <Input
                id="audit_date"
                type="date"
                value={auditDate}
                onChange={(e) => setAuditDate(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Financial Year</Label>
              <Input value={financialYear} disabled />
            </div>
            <div className="space-y-2">
              <Label>Audit Period</Label>
              <Input value={auditPeriod} disabled />
            </div>
          </div>

          {/* Notes */}
          <div className="space-y-2">
            <Label htmlFor="notes">Notes (Optional)</Label>
            <Textarea
              id="notes"
              placeholder="Add any notes about this audit..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
            />
          </div>

          {/* Excel Upload */}
          <div className="rounded-md border p-4 bg-slate-50 space-y-3">
            <div className="flex items-start justify-between gap-4">
              <div>
                <Label>Import system quantities (Excel)</Label>
                <p className="text-xs text-slate-600 mt-1">
                  Upload .xlsx/.xls/.csv with columns like product_id / product_code / product_name and opening (system quantity).
                </p>
              </div>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadingSheet}
                >
                  <Upload className="h-4 w-4 mr-2" />
                  {uploadingSheet ? "Reading..." : "Upload Excel"}
                </Button>
                {usingUploadData && (
                  <Button type="button" variant="ghost" size="sm" onClick={resetUpload}>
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
              <div className="text-xs text-slate-700">
                Loaded {uploadInfo.matched} products from {uploadInfo.filename}
                {uploadInfo.unmatched > 0 && ` (${uploadInfo.unmatched} unmatched)`}
              </div>
            )}
            {uploadError && (
              <div className="rounded border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                {uploadError}
              </div>
            )}
          </div>

          {/* Product Search */}
          <div className="space-y-2">
            <Label htmlFor="search">Search Products</Label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                id="search"
                placeholder="Search by name, code, or category..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>

          {/* Error Display */}
          {error && (
            <div className="rounded-md bg-red-50 border border-red-200 p-3 text-sm text-red-800">
              {error}
            </div>
          )}

          {/* Product List */}
          <div className="rounded-md border">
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
                  <thead className="sticky top-0 bg-slate-50 border-b">
                    <tr>
                      <th className="px-4 py-2 text-left text-sm font-medium text-slate-600">Product</th>
                      <th className="px-4 py-2 text-left text-sm font-medium text-slate-600">Code</th>
                      <th className="px-4 py-2 text-left text-sm font-medium text-slate-600">Category</th>
                      <th className="px-4 py-2 text-right text-sm font-medium text-slate-600">System Stock</th>
                      <th className="px-4 py-2 text-center text-sm font-medium text-slate-600">Physical Qty</th>
                      <th className="px-4 py-2 text-center text-sm font-medium text-slate-600">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {filteredProducts.map((product) => (
                      <tr key={product.id} className="hover:bg-slate-50">
                        <td className="px-4 py-2 text-sm">{product.name}</td>
                        <td className="px-4 py-2 text-sm text-slate-600">{product.product_code || "-"}</td>
                        <td className="px-4 py-2 text-sm text-slate-600">{product.category || "-"}</td>
                        <td className="px-4 py-2 text-sm text-right">
                          {product.current_stock} {product.unit}
                        </td>
                        <td className="px-4 py-2">
                          <Input
                            type="number"
                            step="0.01"
                            min="0"
                            placeholder="0"
                            value={physicalQuantities[product.id] || ""}
                            onChange={(e) => handlePhysicalQtyChange(product.id, e.target.value)}
                            className="w-24 text-center"
                          />
                        </td>
                        <td className="px-4 py-2 text-center">
                          {physicalQuantities[product.id] ? (
                            <CheckCircle2 className="h-4 w-4 text-green-600 mx-auto" />
                          ) : null}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>

          <div className="text-sm text-slate-600">
            <strong>{Object.keys(physicalQuantities).filter((k) => physicalQuantities[k]).length}</strong> of{" "}
            <strong>{products.length}</strong> products entered
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={submitting}>
            {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Complete Audit
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
