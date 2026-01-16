"use client"

import { useState, useMemo, useEffect } from "react"
import { useRouter } from "next/navigation"
import { supabase } from "@/lib/supabase/client"
import type { Product } from "@/lib/types"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Plus, Minus, X, RefreshCw, User, Phone } from "lucide-react"
import { toast } from "sonner"

interface ExcessStockItem {
  id: string
  product_id: string
  product_name: string
  available_quantity: number
  expiry_date: string | null
}

interface ProductSubstitutionFormProps {
  products: Product[]
  userId: string
}

interface LineItem {
  id: string
  product: Product | ExcessStockItem
  quantity: string
  isExcessStock?: boolean
}

export function ProductSubstitutionForm({ products, userId }: ProductSubstitutionFormProps) {
  const router = useRouter()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [productSearch, setProductSearch] = useState("")
  const [excessSearch, setExcessSearch] = useState("")
  const [highlightedIndex, setHighlightedIndex] = useState(0)
  const [excessHighlightedIndex, setExcessHighlightedIndex] = useState(0)
  const [availableExcess, setAvailableExcess] = useState<ExcessStockItem[]>([])
  
  const [formData, setFormData] = useState({
    customer_name: "",
    customer_mobile: "",
    customer_address: "",
    substitution_date: new Date().toISOString().split("T")[0],
    notes: "",
  })

  const [billedItems, setBilledItems] = useState<LineItem[]>([])
  const [givenItems, setGivenItems] = useState<LineItem[]>([])

  // Load available excess stock
  useEffect(() => {
    loadAvailableExcess()
  }, [])

  const loadAvailableExcess = async () => {
    try {
      const { data, error } = await supabase
        .from("excess_stock")
        .select("id, product_id, products(name), available_quantity, expiry_date")
        .gt("available_quantity", 0)
        .order("recorded_date", { ascending: false })

      if (error) throw error

      const formatted: ExcessStockItem[] = (data || []).map((item: any) => ({
        id: item.id,
        product_id: item.product_id,
        product_name: item.products?.name || "Unknown",
        available_quantity: item.available_quantity,
        expiry_date: item.expiry_date,
      }))

      setAvailableExcess(formatted)
    } catch (error) {
      console.error("Error loading excess stock:", error)
    }
  }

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

  const filteredExcess = useMemo(() => {
    if (!excessSearch.trim()) return []
    const query = excessSearch.toLowerCase()
    return availableExcess
      .filter(e => e.product_name.toLowerCase().includes(query))
      .slice(0, 10)
  }, [availableExcess, excessSearch])

  const handleAddBilledProduct = (product: Product) => {
    const exists = billedItems.find(item => item.product.id === product.id)
    if (exists) {
      toast.error("Product already added")
      return
    }

    setBilledItems([...billedItems, {
      id: Date.now().toString(),
      product,
      quantity: "1",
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
          handleAddBilledProduct(filteredProducts[highlightedIndex])
        }
        break
      case 'Escape':
        setProductSearch("")
        setHighlightedIndex(0)
        break
    }
  }

  const handleAddGivenProduct = (excessItem: ExcessStockItem) => {
    const exists = givenItems.find(item => item.product.id === excessItem.id)
    if (exists) {
      toast.error("Product already added")
      return
    }

    setGivenItems([...givenItems, {
      id: Date.now().toString(),
      product: excessItem,
      quantity: "1",
      isExcessStock: true,
    }])
    setExcessSearch("")
    setExcessHighlightedIndex(0)
  }

  const handleExcessSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!filteredExcess.length) return

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault()
        setExcessHighlightedIndex((prev) => 
          prev < filteredExcess.length - 1 ? prev + 1 : prev
        )
        break
      case 'ArrowUp':
        e.preventDefault()
        setExcessHighlightedIndex((prev) => (prev > 0 ? prev - 1 : 0))
        break
      case 'Enter':
        e.preventDefault()
        if (filteredExcess[excessHighlightedIndex]) {
          handleAddGivenProduct(filteredExcess[excessHighlightedIndex])
        }
        break
      case 'Escape':
        setExcessSearch("")
        setExcessHighlightedIndex(0)
        break
    }
  }

  const updateQuantity = (items: LineItem[], itemId: string, delta: number, setter: (items: LineItem[]) => void) => {
    const updated = items.map(item => {
      if (item.id === itemId) {
        const current = parseInt(item.quantity) || 0
        const newValue = Math.max(1, current + delta)
        
        // For excess stock, check availability
        if (item.isExcessStock) {
          const excessItem = item.product as ExcessStockItem
          if (newValue > excessItem.available_quantity) {
            toast.error(`Only ${excessItem.available_quantity} available`)
            return item
          }
        }
        
        return { ...item, quantity: newValue.toString() }
      }
      return item
    })
    setter(updated)
  }

  const removeItem = (items: LineItem[], itemId: string, setter: (items: LineItem[]) => void) => {
    setter(items.filter(item => item.id !== itemId))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!formData.customer_name.trim()) {
      toast.error("Customer name is required")
      return
    }

    if (billedItems.length === 0) {
      toast.error("Add at least one billed product")
      return
    }

    if (givenItems.length === 0) {
      toast.error("Add at least one given product (from excess stock)")
      return
    }

    // Validate quantities
    for (const item of givenItems) {
      const qty = parseInt(item.quantity)
      if (isNaN(qty) || qty <= 0) {
        toast.error("All quantities must be greater than 0")
        return
      }
      
      if (item.isExcessStock) {
        const excessItem = item.product as ExcessStockItem
        if (qty > excessItem.available_quantity) {
          toast.error(`${excessItem.product_name}: only ${excessItem.available_quantity} available`)
          return
        }
      }
    }

    setIsSubmitting(true)

    try {
      // Prepare billed products data
      const billedProducts = billedItems.map(item => ({
        product_id: item.product.id,
        product_name: (item.product as Product).name,
        quantity: parseInt(item.quantity),
      }))

      // Prepare given products data
      const givenProducts = givenItems.map(item => ({
        product_id: (item.product as ExcessStockItem).product_id,
        product_name: (item.product as ExcessStockItem).product_name,
        quantity: parseInt(item.quantity),
        excess_stock_id: item.product.id,
      }))

      // Insert substitution record
      const { data: substitution, error: subError } = await supabase
        .from("product_substitutions")
        .insert({
          customer_name: formData.customer_name.trim(),
          customer_mobile: formData.customer_mobile.trim() || null,
          customer_address: formData.customer_address.trim() || null,
          substitution_date: formData.substitution_date,
          billed_products: billedProducts,
          given_products: givenProducts,
          notes: formData.notes || null,
          created_by: userId,
        })
        .select()
        .single()

      if (subError) throw subError

      // Update available quantities in excess_stock
      for (const item of givenItems) {
        const excessItem = item.product as ExcessStockItem
        const qty = parseInt(item.quantity)

        const { error: updateError } = await supabase
          .from("excess_stock")
          .update({
            available_quantity: excessItem.available_quantity - qty,
          })
          .eq("id", excessItem.id)

        if (updateError) throw updateError
      }

      toast.success("Product substitution recorded successfully")

      // Reset form
      setFormData({
        customer_name: "",
        customer_mobile: "",
        customer_address: "",
        substitution_date: new Date().toISOString().split("T")[0],
        notes: "",
      })
      setBilledItems([])
      setGivenItems([])
      loadAvailableExcess() // Refresh available excess
      router.refresh()
    } catch (error: any) {
      toast.error(error.message || "Failed to record substitution")
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <RefreshCw className="h-5 w-5" />
            Record Product Substitution
          </CardTitle>
          <CardDescription>
            Track products substituted with excess stock for customers
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Customer Details */}
          <div className="space-y-4">
            <h3 className="font-semibold text-slate-900 flex items-center gap-2">
              <User className="h-4 w-4" />
              Customer Details
            </h3>
            <div className="grid gap-4 md:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="customer_name">
                  Name <span className="text-red-600">*</span>
                </Label>
                <Input
                  id="customer_name"
                  value={formData.customer_name}
                  onChange={(e) => setFormData({ ...formData, customer_name: e.target.value })}
                  placeholder="Customer name"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="customer_mobile" className="flex items-center gap-2">
                  <Phone className="h-4 w-4" />
                  Mobile
                </Label>
                <Input
                  id="customer_mobile"
                  type="tel"
                  inputMode="numeric"
                  value={formData.customer_mobile}
                  onChange={(e) => {
                    const value = e.target.value.replace(/\D/g, '').slice(0, 10)
                    setFormData({ ...formData, customer_mobile: value })
                  }}
                  placeholder="10-digit mobile"
                  maxLength={10}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="substitution_date">
                  Date <span className="text-red-600">*</span>
                </Label>
                <Input
                  id="substitution_date"
                  type="date"
                  value={formData.substitution_date}
                  onChange={(e) => setFormData({ ...formData, substitution_date: e.target.value })}
                  max={new Date().toISOString().split("T")[0]}
                  required
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="customer_address">Address</Label>
              <Textarea
                id="customer_address"
                value={formData.customer_address}
                onChange={(e) => setFormData({ ...formData, customer_address: e.target.value })}
                placeholder="Customer address"
                rows={2}
              />
            </div>
          </div>

          {/* Billed Products */}
          <div className="space-y-4">
            <h3 className="font-semibold text-slate-900">System Billed Products</h3>
            <div className="space-y-2">
              <Label>Add Product</Label>
              <Input
                type="text"
                placeholder="Search product name..."
                value={productSearch}
                onChange={(e) => {
                  setProductSearch(e.target.value)
                  setHighlightedIndex(0)
                }}
                onKeyDown={handleProductSearchKeyDown}
              />
              {productSearch && filteredProducts.length > 0 && (
                <div className="border rounded-md max-h-40 overflow-y-auto">
                  {filteredProducts.map((product, index) => (
                    <div
                      key={product.id}
                      onClick={() => handleAddBilledProduct(product)}
                      className={`p-2 cursor-pointer border-b last:border-b-0 text-sm ${
                        index === highlightedIndex
                          ? 'bg-blue-100 hover:bg-blue-100'
                          : 'hover:bg-slate-50'
                      }`}
                    >
                      {product.name} ({product.category})
                    </div>
                  ))}
                </div>
              )}
            </div>
            {billedItems.length > 0 && (
              <div className="border rounded-md overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50">
                    <tr>
                      <th className="text-left p-2 font-medium">Product</th>
                      <th className="text-center p-2 font-medium">Quantity</th>
                      <th className="text-center p-2 font-medium w-10"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {billedItems.map((item) => (
                      <tr key={item.id} className="border-t">
                        <td className="p-2">{(item.product as Product).name}</td>
                        <td className="p-2">
                          <div className="flex items-center justify-center gap-1">
                            <Button
                              type="button"
                              variant="outline"
                              size="icon"
                              className="h-7 w-7"
                              onClick={() => updateQuantity(billedItems, item.id, -1, setBilledItems)}
                            >
                              <Minus className="h-3 w-3" />
                            </Button>
                            <span className="w-12 text-center font-medium">{item.quantity}</span>
                            <Button
                              type="button"
                              variant="outline"
                              size="icon"
                              className="h-7 w-7"
                              onClick={() => updateQuantity(billedItems, item.id, 1, setBilledItems)}
                            >
                              <Plus className="h-3 w-3" />
                            </Button>
                          </div>
                        </td>
                        <td className="p-2 text-center">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            onClick={() => removeItem(billedItems, item.id, setBilledItems)}
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Given Products (Excess Stock) */}
          <div className="space-y-4">
            <h3 className="font-semibold text-slate-900">Actually Given Products (Excess Stock)</h3>
            <div className="space-y-2">
              <Label>Add Excess Stock Product</Label>
              <Input
                type="text"
                placeholder="Search excess stock..."
                value={excessSearch}
                onChange={(e) => {
                  setExcessSearch(e.target.value)
                  setExcessHighlightedIndex(0)
                }}
                onKeyDown={handleExcessSearchKeyDown}
              />
              {excessSearch && filteredExcess.length > 0 && (
                <div className="border rounded-md max-h-40 overflow-y-auto">
                  {filteredExcess.map((excess, index) => (
                    <div
                      key={excess.id}
                      onClick={() => handleAddGivenProduct(excess)}
                      className={`p-2 cursor-pointer border-b last:border-b-0 text-sm ${
                        index === excessHighlightedIndex
                          ? 'bg-green-100 hover:bg-green-100'
                          : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="font-medium">{excess.product_name}</div>
                      <div className="text-xs text-slate-600">
                        Available: {excess.available_quantity}
                        {excess.expiry_date && ` • Expires: ${new Date(excess.expiry_date).toLocaleDateString()}`}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            {givenItems.length > 0 && (
              <div className="border rounded-md overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-green-50">
                    <tr>
                      <th className="text-left p-2 font-medium">Product</th>
                      <th className="text-center p-2 font-medium">Available</th>
                      <th className="text-center p-2 font-medium">Quantity</th>
                      <th className="text-center p-2 font-medium w-10"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {givenItems.map((item) => {
                      const excessItem = item.product as ExcessStockItem
                      return (
                        <tr key={item.id} className="border-t">
                          <td className="p-2">{excessItem.product_name}</td>
                          <td className="p-2 text-center text-slate-600">{excessItem.available_quantity}</td>
                          <td className="p-2">
                            <div className="flex items-center justify-center gap-1">
                              <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                className="h-7 w-7"
                                onClick={() => updateQuantity(givenItems, item.id, -1, setGivenItems)}
                              >
                                <Minus className="h-3 w-3" />
                              </Button>
                              <span className="w-12 text-center font-medium">{item.quantity}</span>
                              <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                className="h-7 w-7"
                                onClick={() => updateQuantity(givenItems, item.id, 1, setGivenItems)}
                              >
                                <Plus className="h-3 w-3" />
                              </Button>
                            </div>
                          </td>
                          <td className="p-2 text-center">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7"
                              onClick={() => removeItem(givenItems, item.id, setGivenItems)}
                            >
                              <X className="h-4 w-4" />
                            </Button>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Notes */}
          <div className="space-y-2">
            <Label htmlFor="notes">Notes</Label>
            <Textarea
              id="notes"
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              placeholder="Additional notes..."
              rows={2}
            />
          </div>

          <Button type="submit" disabled={isSubmitting} className="w-full">
            {isSubmitting ? "Recording..." : "Record Substitution"}
          </Button>
        </CardContent>
      </Card>
    </form>
  )
}
