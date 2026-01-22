"use client"

import type React from "react"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { supabase } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export function ProductForm() {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [categories, setCategories] = useState<string[]>([])
  const [packSizes, setPackSizes] = useState<string[]>([])
  const [loadingMetadata, setLoadingMetadata] = useState(true)
  const [formData, setFormData] = useState({
    name: "",
    category: "",
    categoryCustom: "",
    unit: "",
    unitCustom: "",
    product_code: "",
    barcode: "",
    pv: "",
    distributor_price: "",
    cost_price: "",
    selling_price: "",
  })

  useEffect(() => {
    const fetchMetadata = async () => {
      try {
        const response = await fetch("/api/products/metadata")
        if (response.ok) {
          const result = await response.json()
          setCategories(result.data.categories || [])
          setPackSizes(result.data.packSizes || [])
        }
      } catch (err) {
        console.error("Error loading metadata:", err)
      } finally {
        setLoadingMetadata(false)
      }
    }

    fetchMetadata()
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError(null)

    try {
      // Determine final category and unit values
      const finalCategory = formData.category === "others" ? formData.categoryCustom : formData.category
      const finalUnit = formData.unit === "others" ? formData.unitCustom : formData.unit

      if (!finalCategory) {
        throw new Error("Please select or enter a category")
      }
      if (!finalUnit) {
        throw new Error("Please select or enter a pack size")
      }

      // Check if product code already exists
      const { data: existingProduct } = await supabase
        .from("products")
        .select("id, product_code")
        .eq("product_code", formData.product_code)
        .single()

      if (existingProduct) {
        throw new Error(`Product code "${formData.product_code}" already exists. Please use a unique code.`)
      }

      const { error: insertError } = await supabase.from("products").insert({
        product_code: formData.product_code, // Required & Unique
        name: formData.name,
        category: finalCategory || null,
        unit: finalUnit,
        current_stock: 0, // Not tracking stock
        min_stock_level: 0, // Not tracking stock
        cost_price: formData.cost_price ? Number.parseFloat(formData.cost_price) : 0,
        selling_price: formData.selling_price ? Number.parseFloat(formData.selling_price) : 0,
        barcode: formData.barcode || null,
        pv: formData.pv ? Number.parseFloat(formData.pv) : null,
        distributor_price: formData.distributor_price ? Number.parseFloat(formData.distributor_price) : null,
      })

      if (insertError) throw insertError

      alert(`✓ Product "${formData.name}" added successfully!`)
      router.push("/dashboard/products")
      router.refresh()
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "An error occurred"
      alert(`✗ Failed to add product: ${errorMessage}`)
      setError(errorMessage)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="product_code">P.Code * (Unique ID)</Label>
          <Input
            id="product_code"
            type="text"
            required
            value={formData.product_code}
            onChange={(e) => setFormData({ ...formData, product_code: e.target.value })}
            placeholder="200048Z"
          />
          <p className="text-xs text-slate-500">Unique identifier for this product</p>
        </div>

        <div className="space-y-2">
          <Label htmlFor="name">Product Name *</Label>
          <Input
            id="name"
            type="text"
            required
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            placeholder="Vestige Aloe Vera Juice"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="barcode">Barcode</Label>
          <Input
            id="barcode"
            type="text"
            value={formData.barcode}
            onChange={(e) => setFormData({ ...formData, barcode: e.target.value })}
            placeholder="8.90603E+12"
          />
          <p className="text-xs text-slate-500">Enter barcode for scanning</p>
        </div>

        <div className="space-y-2">
          <Label htmlFor="category">Category</Label>
          <select
            id="category"
            value={formData.category}
            onChange={(e) => setFormData({ ...formData, category: e.target.value, categoryCustom: "" })}
            className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-950 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <option value="">Select a category...</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
            <option value="others">+ Others (Enter custom)</option>
          </select>
          {formData.category === "others" && (
            <Input
              type="text"
              placeholder="Enter category name"
              value={formData.categoryCustom}
              onChange={(e) => setFormData({ ...formData, categoryCustom: e.target.value })}
              className="mt-2"
            />
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="unit">Pack Size *</Label>
          <select
            id="unit"
            required
            value={formData.unit}
            onChange={(e) => setFormData({ ...formData, unit: e.target.value, unitCustom: "" })}
            className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-950 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <option value="">Select a pack size...</option>
            {packSizes.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
            <option value="others">+ Others (Enter custom)</option>
          </select>
          {formData.unit === "others" && (
            <Input
              type="text"
              required
              placeholder="e.g., bottle, kg, tube, box"
              value={formData.unitCustom}
              onChange={(e) => setFormData({ ...formData, unitCustom: e.target.value })}
              className="mt-2"
            />
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="pv">PV *</Label>
          <Input
            id="pv"
            type="number"
            step="0.01"
            required
            value={formData.pv}
            onChange={(e) => setFormData({ ...formData, pv: e.target.value })}
            placeholder="17.73"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="distributor_price">DP(₹) *</Label>
          <Input
            id="distributor_price"
            type="number"
            step="1"
            min="0"
            step="1"
            min="0"
            value={formData.distributor_price}
            onChange={(e) => setFormData({ ...formData, distributor_price: e.target.value })}
            onWheel={(e) => e.currentTarget.blur()}
            placeholder="491"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="cost_price">Cost Price (₹)</Label>
          <Input
            id="cost_price"
            type="number"
            step="1"
            min="0"
            required
            step="1"
            min="0"
            required
            value={formData.cost_price}
            onChange={(e) => setFormData({ ...formData, cost_price: e.target.value })}
            onWheel={(e) => e.currentTarget.blur()}
            placeholder="450"
          />
          <p className="text-xs text-slate-500">Purchase/cost price</p>
        </div>

        <div className="space-y-2">
          <Label htmlFor="selling_price">Selling Price (₹)</Label>
          <Input
            id="selling_price"
            type="number"
            step="1"
            min="0"
            required
            step="1"
            min="0"
            required
            value={formData.selling_price}
            onChange={(e) => setFormData({ ...formData, selling_price: e.target.value })}
            onWheel={(e) => e.currentTarget.blur()}
            placeholder="550"
          />
          <p className="text-xs text-slate-500">MRP/selling price</p>
        </div>
      </div>

      {error && <div className="rounded-md bg-red-50 p-4 text-sm text-red-800">{error}</div>}

      <div className="flex gap-4">
        <Button type="submit" disabled={isLoading}>
          {isLoading ? "Saving..." : "Add Product"}
        </Button>
        <Button type="button" variant="outline" onClick={() => router.back()}>
          Cancel
        </Button>
      </div>
    </form>
  )
}
