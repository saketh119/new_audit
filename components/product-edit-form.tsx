"use client"

import type React from "react"
import { useState } from "react"
import { useRouter } from "next/navigation"
import type { Product } from "@/lib/types"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

interface ProductEditFormProps {
  product: Product
}

export function ProductEditForm({ product }: ProductEditFormProps) {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [formData, setFormData] = useState({
    name: product.name,
    category: product.category || "",
    unit: product.unit,
    current_stock: product.current_stock.toString(),
    min_stock_level: product.min_stock_level.toString(),
    cost_price: product.cost_price.toString(),
    selling_price: product.selling_price.toString(),
    product_code: product.product_code || "",
    pv: product.pv?.toString() || "",
    distributor_price: product.distributor_price?.toString() || "",
  })

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError(null)

    try {
      const response = await fetch("/api/products", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          id: product.id,
          name: formData.name,
          category: formData.category || null,
          unit: formData.unit,
          current_stock: Number.parseFloat(formData.current_stock),
          min_stock_level: Number.parseFloat(formData.min_stock_level),
          cost_price: Number.parseFloat(formData.cost_price),
          selling_price: Number.parseFloat(formData.selling_price),
          product_code: formData.product_code || null,
          pv: formData.pv ? Number.parseFloat(formData.pv) : null,
          distributor_price: formData.distributor_price ? Number.parseFloat(formData.distributor_price) : null,
        }),
      })

      if (!response.ok) throw new Error("Failed to update product")

      router.push("/dashboard/products")
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred")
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
            placeholder="P001, SKU123"
          />
          <p className="text-xs text-slate-500">Unique identifier for this product</p>
        </div>

        <div className="space-y-2">
          <Label htmlFor="name">Product Description *</Label>
          <Input
            id="name"
            type="text"
            required
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            placeholder="Product name"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="category">Category</Label>
          <Input
            id="category"
            type="text"
            value={formData.category}
            onChange={(e) => setFormData({ ...formData, category: e.target.value })}
            placeholder="Health Supplements, Personal Care, etc."
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="unit">Pack Size *</Label>
          <Input
            id="unit"
            type="text"
            required
            value={formData.unit}
            onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
            placeholder="bottle, kg, tube, box"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="current_stock">Current Stock *</Label>
          <Input
            id="current_stock"
            type="number"
            step="0.01"
            required
            value={formData.current_stock}
            onChange={(e) => setFormData({ ...formData, current_stock: e.target.value })}
            placeholder="0.00"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="min_stock_level">Minimum Stock Level *</Label>
          <Input
            id="min_stock_level"
            type="number"
            step="0.01"
            required
            value={formData.min_stock_level}
            onChange={(e) => setFormData({ ...formData, min_stock_level: e.target.value })}
            placeholder="0.00"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="cost_price">Cost Price (₹) *</Label>
          <Input
            id="cost_price"
            type="number"
            step="0.01"
            required
            value={formData.cost_price}
            onChange={(e) => setFormData({ ...formData, cost_price: e.target.value })}
            placeholder="0.00"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="selling_price">Selling Price (₹) *</Label>
          <Input
            id="selling_price"
            type="number"
            step="0.01"
            required
            value={formData.selling_price}
            onChange={(e) => setFormData({ ...formData, selling_price: e.target.value })}
            placeholder="0.00"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="pv">PV</Label>
          <Input
            id="pv"
            type="number"
            step="0.01"
            value={formData.pv}
            onChange={(e) => setFormData({ ...formData, pv: e.target.value })}
            placeholder="0.00"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="distributor_price">DP(₹)</Label>
          <Input
            id="distributor_price"
            type="number"
            step="0.01"
            value={formData.distributor_price}
            onChange={(e) => setFormData({ ...formData, distributor_price: e.target.value })}
            placeholder="0.00"
          />
        </div>
      </div>

      {error && <div className="rounded-md bg-red-50 p-4 text-sm text-red-800">{error}</div>}

      <div className="flex gap-4">
        <Button type="submit" disabled={isLoading}>
          {isLoading ? "Saving..." : "Update Product"}
        </Button>
        <Button type="button" variant="outline" onClick={() => router.back()}>
          Cancel
        </Button>
      </div>
    </form>
  )
}
