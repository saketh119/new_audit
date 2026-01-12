"use client"

import type React from "react"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { supabase } from "@/lib/supabase/client"
import type { Product } from "@/lib/types"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Search, Plus, Trash2, Package } from "lucide-react"
import { formatINR } from "@/lib/currency"
import { cn } from "@/lib/utils"

interface LineItem {
  id: string
  product: Product
  boxes: string
  pieces: string
  pieces_per_box: string
  quantity: string // calculated total
}

interface UnbilledStockFormProps {
  products: Product[]
  userId: string
}

export function UnbilledStockForm({ products, userId }: UnbilledStockFormProps) {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [lineItems, setLineItems] = useState<LineItem[]>([])
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchValue, setSearchValue] = useState("")
  const [formData, setFormData] = useState({
    supplier: "",
    received_date: new Date().toISOString().split("T")[0],
    notes: "",
  })

  // Filter products based on search
  const filteredProducts = products.filter(product => {
    if (!searchValue) return true
    const search = searchValue.toLowerCase()
    return (
      product.name.toLowerCase().includes(search) ||
      product.product_code?.toLowerCase().includes(search) ||
      product.category?.toLowerCase().includes(search)
    )
  })

  const handleAddProduct = (product: Product) => {
    // Check if product already added
    if (lineItems.some(item => item.product.id === product.id)) {
      alert("This product is already added. You can update the quantity.")
      setSearchOpen(false)
      setSearchValue("")
      return
    }

    const newItem: LineItem = {
      id: Math.random().toString(36).substring(7),
      product,
      boxes: "",
      pieces: "",
      pieces_per_box: "0", // default 0
      quantity: "0",
    }
    setLineItems([...lineItems, newItem])
    setSearchOpen(false)
    setSearchValue("")
  }

  const handleRemoveItem = (id: string) => {
    setLineItems(lineItems.filter(item => item.id !== id))
  }

  const handleUpdateItem = (id: string, field: 'boxes' | 'pieces' | 'pieces_per_box', value: string) => {
    setLineItems(lineItems.map(item => {
      if (item.id !== id) return item
      
      const updated = { ...item, [field]: value }
      
      // Calculate total quantity: (boxes × pieces_per_box) + loose pieces
      const boxes = parseFloat(updated.boxes) || 0
      const piecesPerBox = parseFloat(updated.pieces_per_box) || 1
      const loosePieces = parseFloat(updated.pieces) || 0
      const totalQuantity = (boxes * piecesPerBox) + loosePieces
      
      return { ...updated, quantity: totalQuantity.toString() }
    }))
  }

  const calculateTotal = () => {
    return lineItems.reduce((sum, item) => {
      const qty = parseFloat(item.quantity) || 0
      const price = item.product.distributor_price || 0
      return sum + (qty * price)
    }, 0)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (lineItems.length === 0) {
      setError("Please add at least one product")
      return
    }

    // Validate all line items have quantity
    const invalidItems = lineItems.filter(item => !item.quantity)
    if (invalidItems.length > 0) {
      setError("Please fill in quantity for all products")
      return
    }

    setIsLoading(true)
    setError(null)

    try {
      // Insert all line items
      const insertData = lineItems.map(item => ({
        product_id: item.product.id,
        quantity: parseFloat(item.quantity),
        cost_price: item.product.distributor_price || 0,
        total_value: parseFloat(item.quantity) * (item.product.distributor_price || 0),
        supplier: formData.supplier || null,
        received_date: formData.received_date,
        notes: formData.notes || null,
        status: "pending",
        created_by: userId,
      }))

      const { error: insertError } = await supabase.from("unbilled_stock").insert(insertData)

      if (insertError) throw insertError

      // Show success message
      setSuccess(true)
      
      // Redirect after showing success message
      setTimeout(() => {
        router.push("/dashboard/manage-stock")
        router.refresh()
      }, 2000)
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Product Search */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Package className="h-5 w-5 text-blue-600" />
            Add Products
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="relative">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Search by product name, code, or category..."
                value={searchValue}
                onChange={(e) => {
                  setSearchValue(e.target.value)
                  setSearchOpen(true)
                }}
                onFocus={() => setSearchOpen(true)}
                className="pl-10"
              />
            </div>
            
            {searchOpen && searchValue && (
              <div className="absolute z-50 w-full mt-2 bg-white border border-slate-200 rounded-lg shadow-lg max-h-[400px] overflow-y-auto">
                {filteredProducts.length === 0 ? (
                  <div className="p-4 text-center text-sm text-slate-500">
                    No products found
                  </div>
                ) : (
                  <div className="p-2">
                    {filteredProducts.map((product) => (
                      <button
                        key={product.id}
                        type="button"
                        onClick={() => handleAddProduct(product)}
                        className="w-full text-left p-3 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer border-b border-slate-100 last:border-0"
                      >
                        <div className="font-medium text-slate-900">{product.name}</div>
                        <div className="text-xs text-slate-500 flex gap-3 mt-1">
                          <span>Code: {product.product_code || "N/A"}</span>
                          <span>Category: {product.category || "N/A"}</span>
                          <span>Pack: {product.unit}</span>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
          
          {searchOpen && !searchValue && (
            <div className="mt-2 p-3 bg-blue-50 border border-blue-200 rounded-lg">
              <p className="text-sm text-blue-700">
                Start typing to search for products...
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Line Items Table */}
      {lineItems.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Selected Products ({lineItems.length})</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-slate-50 border-b">
                  <tr>
                    <th className="text-left p-3 text-sm font-semibold text-slate-700">Product</th>
                    <th className="text-left p-3 text-sm font-semibold text-slate-700">P.Code</th>
                    <th className="text-left p-3 text-sm font-semibold text-slate-700">PV</th>
                    <th className="text-left p-3 text-sm font-semibold text-slate-700">DP (Price)</th>
                    <th className="text-left p-3 text-sm font-semibold text-slate-700">Boxes</th>
                    <th className="text-left p-3 text-sm font-semibold text-slate-700">Pcs in Box</th>
                    <th className="text-left p-3 text-sm font-semibold text-slate-700">Loose Pcs</th>
                    <th className="text-left p-3 text-sm font-semibold text-slate-700">Total Qty</th>
                    <th className="text-left p-3 text-sm font-semibold text-slate-700">Total</th>
                    <th className="text-center p-3 text-sm font-semibold text-slate-700">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {lineItems.map((item) => {
                    const dp = item.product.distributor_price || 0
                    const totalQty = parseFloat(item.quantity) || 0
                    const total = totalQty * dp
                    return (
                      <tr key={item.id} className="border-b hover:bg-slate-50">
                        <td className="p-3">
                          <div className="font-medium text-sm">{item.product.name}</div>
                          <div className="text-xs text-slate-500">{item.product.unit}</div>
                        </td>
                        <td className="p-3 text-xs font-mono text-slate-600">
                          {item.product.product_code || "—"}
                        </td>
                        <td className="p-3 text-sm text-slate-600">
                          {item.product.pv?.toFixed(2) || "—"}
                        </td>
                        <td className="p-3 text-sm font-medium text-blue-600">
                          {dp ? formatINR(dp) : "—"}
                        </td>
                        <td className="p-3">
                          <Input
                            type="number"
                            step="1"
                            min="0"
                            value={item.boxes}
                            onChange={(e) => handleUpdateItem(item.id, 'boxes', e.target.value)}
                            placeholder="0"
                            className="w-20 h-8"
                          />
                        </td>
                        <td className="p-3">
                          <Input
                            type="number"
                            step="1"
                            min="0"
                            value={item.pieces_per_box}
                            onChange={(e) => handleUpdateItem(item.id, 'pieces_per_box', e.target.value)}
                            placeholder="0"
                            className="w-20 h-8"
                          />
                        </td>
                        <td className="p-3">
                          <Input
                            type="number"
                            step="1"
                            min="0"
                            value={item.pieces}
                            onChange={(e) => handleUpdateItem(item.id, 'pieces', e.target.value)}
                            placeholder="0"
                            className="w-20 h-8"
                          />
                        </td>
                        <td className="p-3">
                          <div className="font-bold text-slate-900 bg-slate-100 rounded px-2 py-1 text-center">
                            {totalQty.toFixed(0)}
                          </div>
                        </td>
                        <td className="p-3 text-sm font-semibold text-blue-600">
                          {formatINR(total)}
                        </td>
                        <td className="p-3 text-center">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => handleRemoveItem(item.id)}
                            className="h-8 w-8 p-0 text-red-600 hover:bg-red-50"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </td>
                      </tr>
                    )
                  })}
                  <tr className="bg-blue-50 font-semibold">
                    <td colSpan={8} className="p-3 text-right">Grand Total:</td>
                    <td className="p-3 text-lg text-blue-600">{formatINR(calculateTotal())}</td>
                    <td></td>
                  </tr>
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Common Details */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Stock Details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="supplier">Supplier</Label>
              <Input
                id="supplier"
                type="text"
                value={formData.supplier}
                onChange={(e) => setFormData({ ...formData, supplier: e.target.value })}
                placeholder="Supplier name"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="received_date">Received Date *</Label>
              <Input
                id="received_date"
                type="date"
                required
                value={formData.received_date}
                onChange={(e) => setFormData({ ...formData, received_date: e.target.value })}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes">Notes</Label>
            <Textarea
              id="notes"
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              placeholder="Additional notes about this stock..."
              rows={3}
            />
          </div>
        </CardContent>
      </Card>

      {error && <div className="rounded-md bg-red-50 p-4 text-sm text-red-800">{error}</div>}
      
      {success && (
        <div className="rounded-md bg-green-50 p-4 text-sm text-green-800 font-medium flex items-center gap-2">
          <svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
          </svg>
          Saved successfully! Redirecting...
        </div>
      )}

      <div className="flex gap-4">
        <Button type="submit" disabled={isLoading || lineItems.length === 0 || success}>
          {isLoading ? "Saving..." : `Save ${lineItems.length} Product${lineItems.length !== 1 ? 's' : ''}`}
        </Button>
        <Button type="button" variant="outline" onClick={() => router.back()}>
          Cancel
        </Button>
      </div>
    </form>
  )
}
