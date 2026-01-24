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
import { Plus, Minus, PackagePlus, Calendar, User, X, Trash2 } from "lucide-react"
import { toast } from "sonner"

interface ExcessStockFormProps {
  products: Product[]
  staff: Staff[]
  userId: string
}

interface LineItem {
  id: string
  product: Product
  quantity: number
  expiry_date: string
}

export function ExcessStockForm({ products, staff, userId }: ExcessStockFormProps) {
  const router = useRouter()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [productSearch, setProductSearch] = useState("")
  const [highlightedIndex, setHighlightedIndex] = useState(0)

  // Line items for multi-product support
  const [lineItems, setLineItems] = useState<LineItem[]>([])

  // Form metadata (applies to all items)
  const [formData, setFormData] = useState({
    recorded_by_staff_id: "",
    recorded_by_name: "Owner", // Default to Owner
    recorded_date: new Date().toISOString().split("T")[0],
    notes: "",
  })

  const filteredProducts = useMemo(() => {
    if (!productSearch.trim()) return []
    const query = productSearch.toLowerCase()
    return products
      .filter(p =>
        p.name.toLowerCase().includes(query) ||
        (p.category && p.category.toLowerCase().includes(query)) ||
        (p.product_code && p.product_code.toLowerCase().includes(query)) ||
        (p.barcode && p.barcode.toLowerCase().includes(query))
      )
      .slice(0, 10)
  }, [products, productSearch])

  const handleAddProduct = (product: Product) => {
    // Check if already added
    const existing = lineItems.find(item => item.product.id === product.id)
    if (existing) {
      toast.error("Product already added")
      return
    }

    setLineItems([...lineItems, {
      id: Date.now().toString(),
      product,
      quantity: 1,
      expiry_date: ""
    }])
    setProductSearch("")
    setHighlightedIndex(0)
  }

  const handleProductSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!filteredProducts.length) return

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
          handleAddProduct(filteredProducts[highlightedIndex])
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

  const updateItemQuantity = (itemId: string, delta: number) => {
    setLineItems(lineItems.map(item => {
      if (item.id === itemId) {
        const newQty = Math.max(1, item.quantity + delta)
        return { ...item, quantity: newQty }
      }
      return item
    }))
  }

  const updateItemExpiry = (itemId: string, expiry_date: string) => {
    setLineItems(lineItems.map(item => {
      if (item.id === itemId) {
        return { ...item, expiry_date }
      }
      return item
    }))
  }

  const removeItem = (itemId: string) => {
    setLineItems(lineItems.filter(item => item.id !== itemId))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (lineItems.length === 0) {
      toast.error("Please add at least one product")
      return
    }

    if (!formData.recorded_by_name) {
      toast.error("Please select staff or owner")
      return
    }

    setIsSubmitting(true)

    try {
      // Insert all line items as separate excess_stock records
      const insertData = lineItems.map(item => ({
        product_id: item.product.id,
        excess_quantity: item.quantity,
        available_quantity: item.quantity,
        expiry_date: item.expiry_date || null,
        recorded_by_staff_id: formData.recorded_by_staff_id || null,
        recorded_by_name: formData.recorded_by_name,
        recorded_date: formData.recorded_date,
        notes: formData.notes || null,
        created_by: userId,
      }))

      const { error } = await supabase.from("excess_stock").insert(insertData)

      if (error) throw error

      toast.success(`${lineItems.length} excess stock item(s) recorded successfully`)

      // Reset form
      setLineItems([])
      setFormData({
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
            Add multiple products at once with expiry date tracking
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Product Search & Add */}
          <div className="space-y-2">
            <Label htmlFor="product_search">
              Add Products <span className="text-red-600">*</span>
            </Label>
            <div className="relative">
              <Input
                id="product_search"
                type="text"
                placeholder="Search by product name, code or category..."
                value={productSearch}
                onChange={(e) => {
                  setProductSearch(e.target.value)
                  setHighlightedIndex(0)
                }}
                onKeyDown={handleProductSearchKeyDown}
                autoComplete="off"
              />
              {filteredProducts.length > 0 && (
                <div className="absolute z-50 w-full mt-1 bg-white border rounded-md shadow-lg max-h-60 overflow-y-auto text-slate-900">
                  {filteredProducts.map((product, index) => (
                    <div
                      key={product.id}
                      onClick={() => handleAddProduct(product)}
                      className={`p-3 cursor-pointer border-b last:border-b-0 ${index === highlightedIndex
                        ? 'bg-blue-600 text-white'
                        : 'hover:bg-blue-50'
                        }`}
                    >
                      <div className="font-medium">{product.name}</div>
                      <div className={`text-sm ${index === highlightedIndex ? 'text-blue-100' : 'text-slate-600'}`}>
                        {product.product_code && `${product.product_code} • `}{product.category} • {product.unit}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Line Items Table */}
          {lineItems.length > 0 && (
            <div className="border rounded-md overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="text-left p-3 font-medium">Product</th>
                    <th className="text-center p-3 font-medium w-32">Quantity</th>
                    <th className="text-center p-3 font-medium w-40">Expiry Date</th>
                    <th className="text-center p-3 font-medium w-16"></th>
                  </tr>
                </thead>
                <tbody>
                  {lineItems.map((item) => (
                    <tr key={item.id} className="border-t">
                      <td className="p-3">
                        <div className="font-medium">{item.product.name}</div>
                        <div className="text-xs text-slate-600">
                          {item.product.product_code && `${item.product.product_code} • `}{item.product.category}
                        </div>
                      </td>
                      <td className="p-3">
                        <div className="flex items-center justify-center gap-1">
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            className="h-7 w-7"
                            onClick={() => updateItemQuantity(item.id, -1)}
                            disabled={item.quantity <= 1}
                          >
                            <Minus className="h-3 w-3" />
                          </Button>
                          <span className="w-10 text-center font-semibold">{item.quantity}</span>
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            className="h-7 w-7"
                            onClick={() => updateItemQuantity(item.id, 1)}
                          >
                            <Plus className="h-3 w-3" />
                          </Button>
                        </div>
                      </td>
                      <td className="p-3">
                        <Input
                          type="date"
                          value={item.expiry_date}
                          onChange={(e) => updateItemExpiry(item.id, e.target.value)}
                          className="text-center h-8"
                        />
                      </td>
                      <td className="p-3 text-center">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-red-600 hover:bg-red-50"
                          onClick={() => removeItem(item.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="p-3 bg-slate-50 border-t text-sm font-medium text-slate-700">
                Total Items: {lineItems.length} | Total Quantity: {lineItems.reduce((sum, item) => sum + item.quantity, 0)}
              </div>
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            {/* Recorded Date */}
            <div className="space-y-2">
              <Label htmlFor="recorded_date" className="flex items-center gap-2">
                <Calendar className="h-4 w-4" />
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
          </div>

          {/* Notes */}
          <div className="space-y-2">
            <Label htmlFor="notes">Notes</Label>
            <Textarea
              id="notes"
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              placeholder="Additional notes about this excess stock..."
              rows={2}
            />
          </div>

          <Button type="submit" disabled={isSubmitting || lineItems.length === 0} className="w-full">
            {isSubmitting ? "Recording..." : `Record ${lineItems.length} Excess Stock Item(s)`}
          </Button>
        </CardContent>
      </Card>
    </form>
  )
}
