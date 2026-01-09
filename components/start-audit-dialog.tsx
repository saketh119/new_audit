"use client"

import { useState, useEffect } from "react"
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
import { Search, Loader2, CheckCircle2 } from "lucide-react"
import { useRouter } from "next/navigation"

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
  const [products, setProducts] = useState<Product[]>([])
  const [searchTerm, setSearchTerm] = useState("")
  const [physicalQuantities, setPhysicalQuantities] = useState<Record<string, string>>({})
  const [auditDate, setAuditDate] = useState(new Date().toISOString().split("T")[0])
  const [financialYear, setFinancialYear] = useState("")
  const [auditPeriod, setAuditPeriod] = useState("")
  const [notes, setNotes] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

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
    try {
      const response = await fetch("/api/products")
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }
      const data = await response.json()
      
      // Handle different response formats
      if (Array.isArray(data)) {
        setProducts(data)
        console.log(`Loaded ${data.length} products`)
      } else if (data.success && data.data) {
        setProducts(data.data)
        console.log(`Loaded ${data.data.length} products`)
      } else if (data.products) {
        setProducts(data.products)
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
