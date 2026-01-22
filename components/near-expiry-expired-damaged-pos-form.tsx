"use client"

import { useState, useRef, useEffect, useMemo } from "react"
import { useRouter } from "next/navigation"
import { supabase } from "@/lib/supabase/client"
import type { Product } from "@/lib/types"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Package, Search, Trash2, Plus, Minus, RotateCcw } from "lucide-react"
import { formatINR } from "@/lib/currency"
import { toast } from "sonner"

interface ProductLineItem {
  id: string
  product: Product
  quantity: number
  batch_number: string
  expiry_date: string
}

interface NearExpiryExpiredDamagedPOSFormProps {
  products: Product[]
  userId: string
  userRole: string
  userName: string
}

// Damage type options
const DAMAGE_TYPES = [
  { value: "physical_damage_courier", label: "Physical Damage in Courier" },
  { value: "near_expiry", label: "Near to Expiry" },
  { value: "expired", label: "Expired" },
  { value: "physical_damage_store", label: "Physical Damage in Store" },
]

export function NearExpiryExpiredDamagedPOSForm({ 
  products, 
  userId, 
  userRole, 
  userName 
}: NearExpiryExpiredDamagedPOSFormProps) {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)
  const [productLineItems, setProductLineItems] = useState<ProductLineItem[]>([])
  const [productSearchQuery, setProductSearchQuery] = useState("")
  const [showProductSearch, setShowProductSearch] = useState(false)
  const [highlightedIndex, setHighlightedIndex] = useState(0)
  const productSearchInputRef = useRef<HTMLInputElement>(null)
  
  const [formData, setFormData] = useState({
    damage_type: "", // Required: physical_damage_courier, near_expiry, expired, physical_damage_store
    identified_date: new Date().toISOString().split("T")[0],
    reason_remarks: "", // Mandatory
    notes: "",
  })

  // Filter products based on search
  const filteredProducts = useMemo(() => {
    if (!productSearchQuery.trim()) return []
    
    const query = productSearchQuery.toLowerCase()
    return products
      .filter(
        (product) =>
          product.name.toLowerCase().includes(query) ||
          product.product_code?.toLowerCase().includes(query) ||
          product.category?.toLowerCase().includes(query)
      )
      .slice(0, 10)
  }, [productSearchQuery, products])

  // Reset highlighted index when filtered products change
  useEffect(() => {
    setHighlightedIndex(0)
  }, [filteredProducts])

  // Keyboard navigation for product search
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!showProductSearch || filteredProducts.length === 0) return

      if (e.key === "ArrowDown") {
        e.preventDefault()
        setHighlightedIndex((prev) => 
          prev < filteredProducts.length - 1 ? prev + 1 : prev
        )
      } else if (e.key === "ArrowUp") {
        e.preventDefault()
        setHighlightedIndex((prev) => (prev > 0 ? prev - 1 : prev))
      } else if (e.key === "Enter") {
        e.preventDefault()
        if (filteredProducts[highlightedIndex]) {
          handleAddProduct(filteredProducts[highlightedIndex])
        }
      } else if (e.key === "Escape") {
        e.preventDefault()
        setShowProductSearch(false)
        setProductSearchQuery("")
      }
    }

    if (showProductSearch) {
      window.addEventListener("keydown", handleKeyDown)
      return () => window.removeEventListener("keydown", handleKeyDown)
    }
  }, [showProductSearch, filteredProducts, highlightedIndex])

  // Add product to line items with default quantity = 1
  const handleAddProduct = (product: Product) => {
    // Check for duplicates
    if (productLineItems.some((item) => item.product.id === product.id)) {
      toast.error("Product already added")
      return
    }

    const newItem: ProductLineItem = {
      id: Math.random().toString(36).substr(2, 9),
      product,
      quantity: 1, // Auto set to 1
      batch_number: "",
      expiry_date: "",
    }

    setProductLineItems([...productLineItems, newItem])
    setProductSearchQuery("")
    setShowProductSearch(false)
    setHighlightedIndex(0)
    toast.success(`${product.name} added`)
  }

  // Remove product from line items
  const handleRemoveProduct = (id: string) => {
    setProductLineItems(productLineItems.filter((item) => item.id !== id))
    toast.info("Product removed")
  }

  // Increment quantity (+)
  const handleIncrementQuantity = (id: string) => {
    setProductLineItems(
      productLineItems.map((item) =>
        item.id === id ? { ...item, quantity: item.quantity + 1 } : item
      )
    )
  }

  // Decrement quantity (-)
  const handleDecrementQuantity = (id: string) => {
    setProductLineItems(
      productLineItems.map((item) =>
        item.id === id && item.quantity > 1 
          ? { ...item, quantity: item.quantity - 1 } 
          : item
      )
    )
  }

  // Update line item batch number
  const handleUpdateBatchNumber = (id: string, batch_number: string) => {
    setProductLineItems(
      productLineItems.map((item) =>
        item.id === id ? { ...item, batch_number } : item
      )
    )
  }

  // Update line item expiry date
  const handleUpdateExpiryDate = (id: string, expiry_date: string) => {
    setProductLineItems(
      productLineItems.map((item) =>
        item.id === id ? { ...item, expiry_date } : item
      )
    )
  }

  // Calculate totals
  const totals = useMemo(() => {
    let totalProducts = productLineItems.length
    let totalQuantity = 0
    let totalLossValue = 0

    productLineItems.forEach((item) => {
      const qty = item.quantity
      const dp = item.product.distributor_price || 0
      
      totalQuantity += qty
      totalLossValue += qty * dp
    })

    return {
      totalProducts,
      totalQuantity,
      totalLossValue,
    }
  }, [productLineItems])

  // Reset form (Give Back)
  const handleReset = () => {
    if (productLineItems.length === 0 && !formData.damage_type && !formData.reason_remarks) {
      toast.info("Form is already empty")
      return
    }

    if (confirm("Are you sure you want to reset the form? All entered data will be cleared.")) {
      setProductLineItems([])
      setFormData({
        damage_type: "",
        identified_date: new Date().toISOString().split("T")[0],
        reason_remarks: "",
        notes: "",
      })
      setProductSearchQuery("")
      setShowProductSearch(false)
      toast.success("Form reset successfully")
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)

    // Validation
    if (!formData.damage_type) {
      toast.error("Please select Damage/Expiry Type")
      setIsLoading(false)
      return
    }

    if (!formData.reason_remarks.trim()) {
      toast.error("Reason/Remarks is mandatory")
      setIsLoading(false)
      return
    }

    if (productLineItems.length === 0) {
      toast.error("Please add at least one product")
      setIsLoading(false)
      return
    }

    try {
      // Prepare data for insertion
      const insertData = productLineItems.map((item) => {
        const qty = item.quantity
        const dp = item.product.distributor_price || 0
        
        return {
          product_id: item.product.id,
          quantity: qty,
          damage_type: formData.damage_type,
          reason: formData.damage_type === "near_expiry" ? "near_expiry" : 
                  formData.damage_type === "expired" ? "expired" : "physical_damage",
          loss_value: qty * dp,
          identified_date: formData.identified_date,
          reported_date: formData.identified_date,
          batch_number: item.batch_number || null,
          expiry_date: item.expiry_date || null,
          notes: `${formData.reason_remarks}${formData.notes ? `\n\nAdditional Notes: ${formData.notes}` : ""}`,
          entered_by_name: userName,
          entered_by_role: userRole,
          status: "pending",
          confirmed: false,
          created_by: userId,
        }
      })

      const { error: insertError } = await supabase
        .from("expired_damaged_stock")
        .insert(insertData)

      if (insertError) throw insertError

      toast.success(`Successfully recorded ${productLineItems.length} product${productLineItems.length > 1 ? "s" : ""}`)
      
      // Redirect after success
      setTimeout(() => {
        router.push("/dashboard/manage-stock?tab=expired")
        router.refresh()
      }, 1500)
    } catch (err: any) {
      console.error("Submission error:", JSON.stringify(err, null, 2))
      toast.error(err.message || "Failed to submit entries")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Product Search Section */}
      <Card className="border-2 border-blue-200 shadow-sm">
        <CardContent className="p-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label className="text-base font-semibold text-slate-700">
                <Package className="inline h-4 w-4 mr-2" />
                Product Search
              </Label>
              <Badge variant="outline" className="text-xs">
                {productLineItems.length} item{productLineItems.length !== 1 ? "s" : ""}
              </Badge>
            </div>

            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                ref={productSearchInputRef}
                type="text"
                placeholder="Search product by name or code... (Use ↑↓ arrows, Enter to select)"
                value={productSearchQuery}
                onChange={(e) => {
                  setProductSearchQuery(e.target.value)
                  setShowProductSearch(e.target.value.length > 0)
                }}
                onFocus={() => {
                  if (productSearchQuery.length > 0) {
                    setShowProductSearch(true)
                  }
                }}
                className="pl-10 h-11 text-base"
              />

              {/* Product Search Results Dropdown */}
              {showProductSearch && filteredProducts.length > 0 && (
                <div className="absolute z-50 w-full mt-1 bg-white border-2 border-blue-300 rounded-md shadow-lg max-h-80 overflow-y-auto">
                  {filteredProducts.map((product, index) => (
                    <div
                      key={product.id}
                      onClick={() => handleAddProduct(product)}
                      className={`p-3 cursor-pointer border-b border-slate-100 hover:bg-blue-50 ${
                        index === highlightedIndex ? "bg-blue-100" : ""
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex-1">
                          <div className="font-medium text-slate-800">{product.name}</div>
                          <div className="text-xs text-slate-500 mt-1">
                            Code: {product.product_code || "N/A"} | Category: {product.category || "N/A"} | DP: {formatINR(product.distributor_price || 0)}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {showProductSearch && productSearchQuery.length > 0 && filteredProducts.length === 0 && (
                <div className="absolute z-50 w-full mt-1 bg-white border-2 border-slate-300 rounded-md shadow-lg p-4 text-center text-slate-500">
                  No products found
                </div>
              )}
            </div>

            <div className="text-xs text-slate-500">
              Keyboard shortcuts: Use ↑ ↓ arrows to navigate, Enter to select, Esc to close
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Added Products Grid */}
      {productLineItems.length > 0 && (
        <Card className="border-2 border-green-200 shadow-sm">
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-3">
              <Label className="text-base font-semibold text-slate-700">
                Products to Report ({productLineItems.length})
              </Label>
              <Badge variant="outline" className="text-xs">
                {totals.totalQuantity} items
              </Badge>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2 max-h-[400px] overflow-y-auto pr-1">
              {productLineItems.map((item) => (
                <div
                  key={item.id}
                  className="p-2 bg-white border border-slate-200 rounded-lg hover:border-red-300 hover:shadow-sm transition-all relative"
                >
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="absolute top-1 right-1 h-5 w-5 p-0 rounded-full hover:bg-red-100 text-slate-400 hover:text-red-600"
                    onClick={() => handleRemoveProduct(item.id)}
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>

                  <div className="mb-1.5 pr-6">
                    <p className="text-[9px] font-mono text-slate-500 bg-slate-50 px-1.5 py-0.5 rounded inline-block mb-0.5">
                      [{item.product.product_code || "N/A"}]
                    </p>
                    <h3 className="text-xs font-semibold text-slate-900 leading-tight line-clamp-3 min-h-[2.5rem]">
                      {item.product.name}
                    </h3>
                  </div>

                  <div className="space-y-0.5 mb-1.5 pb-1.5 border-b border-slate-100">
                    <div className="flex justify-between items-center">
                      <span className="text-[10px] text-slate-600">DP:</span>
                      <span className="text-sm font-bold text-blue-600">
                        {formatINR(item.product.distributor_price || 0)}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-center gap-1 mb-1.5">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-6 w-6 p-0 rounded"
                      onClick={() => handleDecrementQuantity(item.id)}
                      disabled={item.quantity <= 1}
                    >
                      <Minus className="h-2.5 w-2.5" />
                    </Button>
                    <div className="w-12 text-center">
                      <span className="text-sm font-bold">{item.quantity}</span>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-6 w-6 p-0 rounded"
                      onClick={() => handleIncrementQuantity(item.id)}
                    >
                      <Plus className="h-2.5 w-2.5" />
                    </Button>
                  </div>

                  <div className="bg-red-50 border border-red-200 rounded px-2 py-1 text-center mb-1.5">
                    <p className="text-xs font-bold text-red-800">
                      {formatINR(item.quantity * (item.product.distributor_price || 0))}
                    </p>
                  </div>

                  {/* Batch and Expiry - Compact */}
                  <div className="space-y-1">
                    <Input
                      type="text"
                      value={item.batch_number}
                      onChange={(e) => handleUpdateBatchNumber(item.id, e.target.value)}
                      placeholder="Batch No"
                      className="h-6 text-[10px] px-1.5"
                    />
                    <Input
                      type="date"
                      value={item.expiry_date}
                      onChange={(e) => handleUpdateExpiryDate(item.id, e.target.value)}
                      className="h-6 text-[10px] px-1.5"
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Totals */}
            <div className="mt-3 p-3 bg-gradient-to-r from-red-50 to-orange-50 border border-red-200 rounded-md">
              <div className="grid grid-cols-3 gap-4 text-sm">
                <div>
                  <div className="text-slate-600">Total Products</div>
                  <div className="font-semibold text-lg">{totals.totalProducts}</div>
                </div>
                <div>
                  <div className="text-slate-600">Total Quantity</div>
                  <div className="font-semibold text-lg">{totals.totalQuantity}</div>
                </div>
                <div>
                  <div className="text-slate-600">Total Loss Value</div>
                  <div className="font-semibold text-lg text-red-600">{formatINR(totals.totalLossValue)}</div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Damage Type & Details */}
      <Card className="border-2 border-amber-200 shadow-sm">
        <CardContent className="p-4 space-y-4">
          <Label className="text-base font-semibold text-slate-700 block">
            Damage/Expiry Details
          </Label>

          {/* Damage Type - MANDATORY */}
          <div>
            <Label className="text-sm font-medium text-slate-700 mb-2 block">
              Damage/Expiry Type <span className="text-red-600">*</span>
            </Label>
            <Select
              value={formData.damage_type}
              onValueChange={(value) => setFormData({ ...formData, damage_type: value })}
            >
              <SelectTrigger className="h-11 border-2 border-slate-300">
                <SelectValue placeholder="Select damage/expiry type (required)" />
              </SelectTrigger>
              <SelectContent>
                {DAMAGE_TYPES.map((type) => (
                  <SelectItem key={type.value} value={type.value}>
                    {type.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Identified Date */}
          <div>
            <Label className="text-sm font-medium text-slate-700 mb-2 block">
              Identified Date
            </Label>
            <Input
              type="date"
              value={formData.identified_date}
              onChange={(e) => setFormData({ ...formData, identified_date: e.target.value })}
              className="h-11 border-2 border-slate-300"
            />
          </div>

          {/* Reason/Remarks - MANDATORY */}
          <div>
            <Label className="text-sm font-medium text-slate-700 mb-2 block">
              Reason/Remarks <span className="text-red-600">*</span>
            </Label>
            <Textarea
              value={formData.reason_remarks}
              onChange={(e) => setFormData({ ...formData, reason_remarks: e.target.value })}
              placeholder="Explain the reason for damage/expiry (required)"
              rows={3}
              className="border-2 border-slate-300 resize-none"
            />
          </div>

          {/* Additional Notes */}
          <div>
            <Label className="text-sm font-medium text-slate-700 mb-2 block">
              Additional Notes (Optional)
            </Label>
            <Textarea
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              placeholder="Any additional information..."
              rows={2}
              className="border-2 border-slate-300 resize-none"
            />
          </div>
        </CardContent>
      </Card>

      {/* Action Buttons */}
      <div className="flex items-center justify-between gap-4 pt-4 border-t-2 border-slate-200">
        <Button
          type="button"
          variant="outline"
          onClick={handleReset}
          disabled={isLoading}
          className="border-2"
        >
          <RotateCcw className="mr-2 h-4 w-4" />
          Reset / Give Back
        </Button>

        <div className="flex gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => router.back()}
            disabled={isLoading}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={isLoading}
            className="bg-red-600 hover:bg-red-700 min-w-32"
          >
            {isLoading ? "Submitting..." : "Submit Entry"}
          </Button>
        </div>
      </div>

      {/* Audit Integration Notice */}
      <div className="bg-blue-50 border-2 border-blue-200 rounded-md p-3 text-sm text-blue-800">
        <strong>Audit Integration:</strong> All entries are automatically included in audit calculations as stock losses.
      </div>
    </form>
  )
}
