"use client"

import { useState, useMemo } from "react"
import { useRouter } from "next/navigation"
import { supabase } from "@/lib/supabase/client"
import type { Product, Staff } from "@/lib/types"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Plus, Minus, PackagePlus, Calendar, User, X } from "lucide-react"
import { toast } from "sonner"

interface ExcessStockFormProps {
  products: Product[]
  staff: Staff[]
  userId: string
}

export function ExcessStockForm({ products, staff, userId }: ExcessStockFormProps) {
  const router = useRouter()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [productSearch, setProductSearch] = useState("")
  const [highlightedIndex, setHighlightedIndex] = useState(0)
  const [formData, setFormData] = useState({
    product_id: "",
    excess_quantity: "1",
    expiry_date: "",
    recorded_by_staff_id: "",
    recorded_by_name: "",
    recorded_date: new Date().toISOString().split("T")[0],
    notes: "",
  })

  const filteredProducts = useMemo(() => {
    if (!productSearch.trim()) return []
    const query = productSearch.toLowerCase()
    return products
      .filter(p => 
        p.name.toLowerCase().includes(query) || 
        (p.category && p.category.toLowerCase().includes(query))
      )
      .slice(0, 10)
  }, [products, productSearch])

  const selectedProduct = products.find(p => p.id === formData.product_id)
  const selectedStaff = staff.find(s => s.id === formData.recorded_by_staff_id)

  const handleProductSelect = (product: Product) => {
    setFormData({
      ...formData,
      product_id: product.id,
    })
    setProductSearch(product.name)
    setHighlightedIndex(0)
  }

  const handleProductSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!filteredProducts.length || selectedProduct) return

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault()
        setHighlightedIndex((prev) => 
          prev < filteredProducts.length - 1 ? prev + 1 : prev
        )
        break
      case 'ArrowUp':
        e.preventDefault()
        setHighlightedIndex((prev) => (prev > 0 ? prev - 1 : 0))
        break
      case 'Enter':
        e.preventDefault()
        if (filteredProducts[highlightedIndex]) {
          handleProductSelect(filteredProducts[highlightedIndex])
        }
        break
      case 'Escape':
        setProductSearch("")
        setHighlightedIndex(0)
        break
    }
  }

  const handleStaffSelect = (staffId: string) => {
    const selectedStaff = staff.find(s => s.id === staffId)
    if (selectedStaff) {
      setFormData({
        ...formData,
        recorded_by_staff_id: staffId,
        recorded_by_name: selectedStaff.name,
      })
    } else {
      // Owner selected
      setFormData({
        ...formData,
        recorded_by_staff_id: "",
        recorded_by_name: "Owner",
      })
    }
  }

  const adjustQuantity = (delta: number) => {
    const current = parseInt(formData.excess_quantity) || 0
    const newValue = Math.max(1, current + delta)
    setFormData({ ...formData, excess_quantity: newValue.toString() })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!formData.product_id) {
      toast.error("Please select a product")
      return
    }

    if (!formData.recorded_by_name) {
      toast.error("Please select staff or owner")
      return
    }

    const quantity = parseInt(formData.excess_quantity)
    if (isNaN(quantity) || quantity <= 0) {
      toast.error("Please enter a valid quantity")
      return
    }

    setIsSubmitting(true)

    try {
      const { error } = await supabase.from("excess_stock").insert({
        product_id: formData.product_id,
        excess_quantity: quantity,
        available_quantity: quantity,
        expiry_date: formData.expiry_date || null,
        recorded_by_staff_id: formData.recorded_by_staff_id || null,
        recorded_by_name: formData.recorded_by_name,
        recorded_date: formData.recorded_date,
        notes: formData.notes || null,
        created_by: userId,
      })

      if (error) throw error

      toast.success("Excess stock recorded successfully")
      
      // Reset form
      setFormData({
        product_id: "",
        excess_quantity: "1",
        expiry_date: "",
        recorded_by_staff_id: "",
        recorded_by_name: "",
        recorded_date: new Date().toISOString().split("T")[0],
        notes: "",
      })
      setProductSearch("")
      router.refresh()
    } catch (error: any) {
      toast.error(error.message || "Failed to record excess stock")
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <PackagePlus className="h-5 w-5" />
            Record Excess Stock
          </CardTitle>
          <CardDescription>
            Enter details of excess stock with expiry date tracking
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Product Selection */}
          <div className="space-y-2">
            <Label htmlFor="product_search">
              Product <span className="text-red-600">*</span>
            </Label>
            <Input
              id="product_search"
              type="text"
              placeholder="Search by product name or category..."
              value={productSearch}
              onChange={(e) => {
                setProductSearch(e.target.value)
                setHighlightedIndex(0)
              }}
              onKeyDown={handleProductSearchKeyDown}
              className="mb-2"
            />
            {productSearch && filteredProducts.length > 0 && !selectedProduct && (
              <div className="border rounded-md max-h-60 overflow-y-auto">
                {filteredProducts.map((product, index) => (
                  <div
                    key={product.id}
                    onClick={() => handleProductSelect(product)}
                    className={`p-3 cursor-pointer border-b last:border-b-0 ${
                      index === highlightedIndex
                        ? 'bg-blue-100 hover:bg-blue-100'
                        : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="font-medium">{product.name}</div>
                    <div className="text-sm text-slate-600">
                      {product.category} • {product.unit}
                    </div>
                  </div>
                ))}
              </div>
            )}
            {selectedProduct && (
              <div className="p-3 bg-blue-50 border border-blue-200 rounded-md flex items-start justify-between">
                <div>
                  <div className="font-medium text-blue-900">{selectedProduct.name}</div>
                  <div className="text-sm text-blue-700">
                    {selectedProduct.category} • {selectedProduct.unit}
                  </div>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 text-blue-900 hover:text-red-600 hover:bg-red-50"
                  onClick={() => {
                    setFormData({ ...formData, product_id: "" })
                    setProductSearch("")
                  }}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            )}
          </div>

          {/* Quantity with +/- Controls */}
          <div className="space-y-2">
            <Label htmlFor="excess_quantity">
              Excess Quantity <span className="text-red-600">*</span>
            </Label>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => adjustQuantity(-1)}
                disabled={parseInt(formData.excess_quantity) <= 1}
              >
                <Minus className="h-4 w-4" />
              </Button>
              <Input
                id="excess_quantity"
                type="text"
                inputMode="numeric"
                value={formData.excess_quantity}
                onChange={(e) => {
                  const value = e.target.value.replace(/\D/g, '')
                  if (value) {
                    setFormData({ ...formData, excess_quantity: value })
                  }
                }}
                onWheel={(e) => e.currentTarget.blur()}
                className="text-center font-semibold text-lg w-32"
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => adjustQuantity(1)}
              >
                <Plus className="h-4 w-4" />
              </Button>
              {selectedProduct && (
                <span className="text-slate-600 ml-2">{selectedProduct.unit}</span>
              )}
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {/* Expiry Date */}
            <div className="space-y-2">
              <Label htmlFor="expiry_date" className="flex items-center gap-2">
                <Calendar className="h-4 w-4" />
                Expiry Date
              </Label>
              <Input
                id="expiry_date"
                type="date"
                value={formData.expiry_date}
                onChange={(e) => setFormData({ ...formData, expiry_date: e.target.value })}
                min={new Date().toISOString().split("T")[0]}
              />
            </div>

            {/* Recorded Date */}
            <div className="space-y-2">
              <Label htmlFor="recorded_date">
                Recorded Date <span className="text-red-600">*</span>
              </Label>
              <Input
                id="recorded_date"
                type="date"
                value={formData.recorded_date}
                onChange={(e) => setFormData({ ...formData, recorded_date: e.target.value })}
                max={new Date().toISOString().split("T")[0]}
                required
              />
            </div>
          </div>

          {/* Staff / Owner Selection */}
          <div className="space-y-2">
            <Label htmlFor="recorded_by" className="flex items-center gap-2">
              <User className="h-4 w-4" />
              Recorded By <span className="text-red-600">*</span>
            </Label>
            <Select
              value={formData.recorded_by_staff_id || "owner"}
              onValueChange={handleStaffSelect}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select staff or owner" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="owner">Owner</SelectItem>
                {staff.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.name} - {s.designation}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Notes */}
          <div className="space-y-2">
            <Label htmlFor="notes">Notes</Label>
            <Textarea
              id="notes"
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              placeholder="Additional notes about this excess stock..."
              rows={3}
            />
          </div>

          <Button type="submit" disabled={isSubmitting} className="w-full">
            {isSubmitting ? "Recording..." : "Record Excess Stock"}
          </Button>
        </CardContent>
      </Card>
    </form>
  )
}
