"use client"

import type React from "react"
import type { Product } from "@/lib/types"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { supabase } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Search } from "lucide-react"

interface StaffUsageFormProps {
  products: Product[]
  userId: string
}

export function StaffUsageForm({ products, userId }: StaffUsageFormProps) {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchValue, setSearchValue] = useState("")
  const [highlightedIndex, setHighlightedIndex] = useState(0)
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null)
  const [formData, setFormData] = useState({
    product_id: "",
    quantity: "",
    usage_date: new Date().toISOString().split("T")[0],
    purpose: "",
  })

  const handleProductSelect = (product: Product) => {
    setSelectedProduct(product)
    setFormData({ ...formData, product_id: product.id })
    setSearchValue("")
    setSearchOpen(false)
  }

  const filteredProducts = products.filter(
    (product) =>
      searchValue &&
      (product.name.toLowerCase().includes(searchValue.toLowerCase()) ||
        product.product_code?.toLowerCase().includes(searchValue.toLowerCase()) ||
        product.category?.toLowerCase().includes(searchValue.toLowerCase()))
  )

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError(null)

    try {
      // Use the imported singleton supabase
      const { error: insertError } = await supabase.from("staff_usage").insert({
        product_id: formData.product_id,
        staff_id: userId,
        quantity: Number.parseFloat(formData.quantity),
        usage_date: formData.usage_date,
        purpose: formData.purpose || null,
        status: "pending",
      })

      if (insertError) throw insertError

      // Show success message
      setSuccess(true)
      
      // Reset form
      setFormData({
        product_id: "",
        quantity: "",
        usage_date: new Date().toISOString().split("T")[0],
        purpose: "",
      })
      setSelectedProduct(null)
      
      // Refresh the page data
      router.refresh()
      
      // Hide success message after 3 seconds
      setTimeout(() => {
        setSuccess(false)
      }, 3000)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit request")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="product">Search Product *</Label>
          <div className="relative">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                id="product"
                type="text"
                placeholder="Search by name, code, or category..."
                value={searchValue}
                onChange={(e) => {
                  setSearchValue(e.target.value)
                  setHighlightedIndex(0)
                }}
                onFocus={() => setSearchOpen(true)}
                onKeyDown={(e) => {
                  if (!filteredProducts.length) return

                  switch (e.key) {
                    case "ArrowDown":
                      e.preventDefault()
                      setHighlightedIndex((prev) =>
                        prev < filteredProducts.length - 1 ? prev + 1 : prev
                      )
                      break
                    case "ArrowUp":
                      e.preventDefault()
                      setHighlightedIndex((prev) => (prev > 0 ? prev - 1 : 0))
                      break
                    case "Enter":
                      e.preventDefault()
                      if (filteredProducts[highlightedIndex]) {
                        handleProductSelect(filteredProducts[highlightedIndex])
                      }
                      break
                    case "Escape":
                      setSearchOpen(false)
                      setSearchValue("")
                      setHighlightedIndex(0)
                      break
                  }
                }}
                className="pl-10"
              />
            </div>
            
            {searchOpen && searchValue && (
              <div className="absolute z-50 w-full mt-2 bg-white border border-slate-200 rounded-lg shadow-lg max-h-100 overflow-y-auto">
                {filteredProducts.length === 0 ? (
                  <div className="p-4 text-center text-sm text-slate-500">
                    No products found
                  </div>
                ) : (
                  <div className="p-2">
                    {filteredProducts.map((product, index) => (
                      <button
                        key={product.id}
                        type="button"
                        onClick={() => handleProductSelect(product)}
                        className={`w-full text-left p-3 rounded-lg transition-colors cursor-pointer border-b border-slate-100 last:border-0 ${
                          index === highlightedIndex
                            ? "bg-blue-100 hover:bg-blue-100"
                            : "hover:bg-blue-50"
                        }`}
                      >
                        <div className="font-medium text-slate-900">{product.name}</div>
                        <div className="text-xs text-slate-500 flex gap-3 mt-1">
                          <span>Code: {product.product_code || "N/A"}</span>
                          <span>Category: {product.category || "N/A"}</span>
                          <span>PV: ₹{product.pv || 0}</span>
                          <span>DP: ₹{product.distributor_price || 0}</span>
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
        </div>

        {selectedProduct && (
          <div className="bg-slate-50 p-4 rounded-lg border border-slate-200">
            <h3 className="font-semibold text-slate-900 mb-3">Selected Product</h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
              <div>
                <span className="text-slate-500">Product:</span>
                <p className="font-medium text-slate-900">{selectedProduct.name}</p>
              </div>
              <div>
                <span className="text-slate-500">P.Code:</span>
                <p className="font-medium text-slate-900">{selectedProduct.product_code || "N/A"}</p>
              </div>
              <div>
                <span className="text-slate-500">PV:</span>
                <p className="font-medium text-slate-900">₹{selectedProduct.pv || 0}</p>
              </div>
              <div>
                <span className="text-slate-500">DP:</span>
                <p className="font-medium text-slate-900">₹{selectedProduct.distributor_price || 0}</p>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-2">

        <div className="space-y-2">
          <Label htmlFor="quantity">Quantity *</Label>
          <Input
            id="quantity"
            type="number"
            step="0.01"
            required
            value={formData.quantity}
            onChange={(e) => setFormData({ ...formData, quantity: e.target.value })}
            placeholder="0.00"
          />
        </div>

        <div className="space-y-2 md:col-span-2">
          <Label htmlFor="usage_date">Usage Date *</Label>
          <Input
            id="usage_date"
            type="date"
            required
            value={formData.usage_date}
            onChange={(e) => setFormData({ ...formData, usage_date: e.target.value })}
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="purpose">Purpose *</Label>
        <Textarea
          id="purpose"
          required
          value={formData.purpose}
          onChange={(e) => setFormData({ ...formData, purpose: e.target.value })}
          placeholder="Describe the purpose of this usage..."
          rows={3}
        />
      </div>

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
        <Button type="submit" disabled={isLoading || !selectedProduct || success}>
          {isLoading ? "Submitting..." : "Submit Request"}
        </Button>
        <Button type="button" variant="outline" onClick={() => router.back()}>
          Cancel
        </Button>
      </div>
    </form>
  )
}
