"use client"

import { useState, useMemo } from "react"
import { useRouter } from "next/navigation"
import { supabase } from "@/lib/supabase/client"
import type { Product } from "@/lib/types"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { AlertTriangle, Package, Calendar, Search, Trash2, Shield, FileText, X, Plus, Minus } from "lucide-react"
import { formatINR } from "@/lib/currency"
import { toast } from "sonner"

interface ProductLineItem {
  id: string
  product: Product
  quantity: string
  batch_number: string
  expiry_date: string
}

interface NearExpiryExpiredDamagedFormProps {
  products: Product[]
  userId: string
  userRole: string
  userName: string
}

export function NearExpiryExpiredDamagedFormEnhanced({ 
  products, 
  userId, 
  userRole, 
  userName 
}: NearExpiryExpiredDamagedFormProps) {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)
  const [productLineItems, setProductLineItems] = useState<ProductLineItem[]>([])
  const [productSearchQuery, setProductSearchQuery] = useState("")
  const [showProductSearch, setShowProductSearch] = useState(false)
  const [productHighlightedIndex, setProductHighlightedIndex] = useState(0)
  
  const [formData, setFormData] = useState({
    damage_type: "", // Required: physical_damage_courier, near_expiry, expired, physical_damage_store
    identified_date: new Date().toISOString().split("T")[0],
    proof_upload_url: "",
    reason_remarks: "", // Mandatory
    notes: "",
  })

  // Permission check - Only Manager/Owner can access
  const hasPermission = ["manager", "admin"].includes(userRole)

  // Filter products based on search
  const filteredProducts = useMemo(() => {
    if (!productSearchQuery) return []
    
    const query = productSearchQuery.toLowerCase()
    return products.filter(
      (product) =>
        product.name.toLowerCase().includes(query) ||
        product.product_code?.toLowerCase().includes(query) ||
        product.category?.toLowerCase().includes(query)
    ).slice(0, 10)
  }, [productSearchQuery, products])

  // Add product to line items
  const handleAddProduct = (product: Product) => {
    // Check for duplicates
    if (productLineItems.some((item) => item.product.id === product.id)) {
      toast.error("Product already added")
      return
    }

    const newItem: ProductLineItem = {
      id: Math.random().toString(36).substr(2, 9),
      product,
      quantity: "1",
      batch_number: "",
      expiry_date: "",
    }

    setProductLineItems([...productLineItems, newItem])
    setProductSearchQuery("")
    setShowProductSearch(false)
    toast.success(`${product.name} added`)
  }

  // Remove product from line items
  const handleRemoveProduct = (id: string) => {
    setProductLineItems(productLineItems.filter((item) => item.id !== id))
  }

  // Update line item quantity
  const handleUpdateQuantity = (id: string, quantity: string) => {
    setProductLineItems(
      productLineItems.map((item) =>
        item.id === id ? { ...item, quantity } : item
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
      const qty = parseFloat(item.quantity) || 0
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

  // Get severity color based on damage type
  const getDamageTypeColor = (type: string) => {
    switch (type) {
      case "near_expiry":
        return "bg-amber-50 border-amber-300 text-amber-800"
      case "expired":
      case "physical_damage_store":
      case "physical_damage_courier":
        return "bg-red-50 border-red-300 text-red-800"
      default:
        return "bg-slate-50 border-slate-300 text-slate-800"
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)

    // Validation
    if (!hasPermission) {
      toast.error("Access Denied: Only Manager/Owner can submit entries")
      setIsLoading(false)
      return
    }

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

    // Validate all quantities
    const invalidItems = productLineItems.filter((item) => !item.quantity || parseFloat(item.quantity) <= 0)
    if (invalidItems.length > 0) {
      toast.error("Please enter valid quantities for all products")
      setIsLoading(false)
      return
    }

    try {
      // Prepare data for insertion
      const insertData = productLineItems.map((item) => {
        const qty = parseFloat(item.quantity)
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
          proof_upload_url: formData.proof_upload_url || null,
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
        router.push("/dashboard/expired-damaged")
        router.refresh()
      }, 1500)
    } catch (err: any) {
      toast.error(err.message || "Failed to submit entries")
    } finally {
      setIsLoading(false)
    }
  }

  // Access denied UI
  if (!hasPermission) {
    return (
      <Card className="border-2 border-red-300">
        <CardContent className="p-8">
          <div className="flex flex-col items-center justify-center space-y-4">
            <Shield className="h-16 w-16 text-red-600" />
            <div className="text-center">
              <h3 className="text-xl font-bold text-red-900">Access Denied</h3>
              <p className="text-red-700 mt-2">
                Only Manager or Owner can record near-expiry, expired, or damaged products.
              </p>
              <p className="text-sm text-red-600 mt-1">
                Your role: <Badge variant="outline">{userRole}</Badge>
              </p>
            </div>
            <Button variant="outline" onClick={() => router.back()}>
              Go Back
            </Button>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <form onSubmit={handleSubmit}>
      <Card className="border-l-4 border-l-red-500">
        <CardHeader className="pb-4">
          <div className="flex items-start justify-between">
            <div>
              <CardTitle className="text-lg flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-red-600" />
                Near-Expiry / Expired / Damaged Products
              </CardTitle>
              <CardDescription className="mt-2">
                Record non-sellable stock with automatic audit integration
              </CardDescription>
            </div>
            <Badge variant="outline" className="bg-red-50 text-red-800 border-red-300">
              Manager/Owner Only
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="space-y-6">
          {/* Type Selection & Date */}
          <Card className="border-l-4 border-l-slate-400">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Classification & Date</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <Label className="text-sm font-semibold">
                    Damage/Expiry Type <span className="text-red-600">*</span>
                  </Label>
                  <Select
                    value={formData.damage_type}
                    onValueChange={(value) => setFormData({ ...formData, damage_type: value })}
                  >
                    <SelectTrigger className={`mt-1.5 h-11 ${formData.damage_type ? getDamageTypeColor(formData.damage_type) : ""}`}>
                      <SelectValue placeholder="Select type" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="physical_damage_courier">
                        Physical Damage in Courier
                      </SelectItem>
                      <SelectItem value="near_expiry">
                        Near to Expiry
                      </SelectItem>
                      <SelectItem value="expired">
                        Expired
                      </SelectItem>
                      <SelectItem value="physical_damage_store">
                        Physical Damage in Store
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="identified_date" className="text-sm font-semibold flex items-center gap-1">
                    <Calendar className="h-4 w-4" />
                    Date of Identification <span className="text-red-600">*</span>
                  </Label>
                  <Input
                    id="identified_date"
                    type="date"
                    value={formData.identified_date}
                    onChange={(e) => setFormData({ ...formData, identified_date: e.target.value })}
                    required
                    max={new Date().toISOString().split("T")[0]}
                    className="mt-1.5 h-11"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Product Selection */}
          <Card className="border-l-4 border-l-blue-500">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base flex items-center gap-2">
                  <Package className="h-4 w-4 text-blue-600" />
                  Product Selection
                </CardTitle>
                <Badge variant="outline">{productLineItems.length} product{productLineItems.length !== 1 ? "s" : ""}</Badge>
              </div>
              <CardDescription>Search and add multiple products</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="relative">
                <Label className="text-sm font-semibold">Search Product</Label>
                <div className="relative mt-1.5">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <Input
                    placeholder="Search by name or code..."
                    value={productSearchQuery}
                    onChange={(e) => {
                      setProductSearchQuery(e.target.value)
                      setShowProductSearch(true)
                      setProductHighlightedIndex(0)
                    }}
                    onFocus={() => setShowProductSearch(true)}
                    onKeyDown={(e) => {
                      if (!filteredProducts.length) return

                      switch (e.key) {
                        case "ArrowDown":
                          e.preventDefault()
                          setProductHighlightedIndex((prev) =>
                            prev < filteredProducts.length - 1 ? prev + 1 : prev
                          )
                          break
                        case "ArrowUp":
                          e.preventDefault()
                          setProductHighlightedIndex((prev) => (prev > 0 ? prev - 1 : 0))
                          break
                        case "Enter":
                          e.preventDefault()
                          if (filteredProducts[productHighlightedIndex]) {
                            handleAddProduct(filteredProducts[productHighlightedIndex])
                          }
                          break
                        case "Escape":
                          setShowProductSearch(false)
                          setProductSearchQuery("")
                          setProductHighlightedIndex(0)
                          break
                      }
                    }}
                    className="pl-10 h-11"
                  />
                </div>

                {showProductSearch && productSearchQuery && (
                  <div className="absolute z-50 w-full mt-2 bg-white border border-slate-200 rounded-lg shadow-xl max-h-60 overflow-y-auto">
                    {filteredProducts.length === 0 ? (
                      <div className="p-4 text-center text-sm text-slate-500">
                        No products found
                      </div>
                    ) : (
                      filteredProducts.map((product, index) => (
                        <button
                          key={product.id}
                          type="button"
                          onClick={() => handleAddProduct(product)}
                          className={`w-full text-left p-3 border-b last:border-b-0 transition-colors ${
                            index === productHighlightedIndex
                              ? "bg-blue-100 hover:bg-blue-100"
                              : "hover:bg-blue-50"
                          }`}
                        >
                          <div className="font-medium text-slate-900">{product.name}</div>
                          <div className="text-sm text-slate-500 mt-0.5 flex gap-3">
                            <span>Code: {product.product_code || "N/A"}</span>
                            <span>DP: {formatINR(product.distributor_price || 0)}</span>
                            <span>Stock: {product.current_stock}</span>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>

              {/* Products Table */}
              {productLineItems.length > 0 && (
                <div className="border rounded-lg overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-slate-50">
                      <tr>
                        <th className="text-left p-3 font-semibold text-sm">Product</th>
                        <th className="text-left p-3 font-semibold text-sm" style={{minWidth: '160px'}}>Quantity *</th>
                        <th className="text-left p-3 font-semibold text-sm w-28">DP</th>
                        <th className="text-left p-3 font-semibold text-sm w-36">Batch Number</th>
                        <th className="text-left p-3 font-semibold text-sm w-36">Expiry Date</th>
                        <th className="text-right p-3 font-semibold text-sm w-28">Loss Value</th>
                        <th className="w-12"></th>
                      </tr>
                    </thead>
                    <tbody>
                      {productLineItems.map((item) => {
                        const qty = parseFloat(item.quantity) || 0
                        const dp = item.product.distributor_price || 0
                        const value = qty * dp

                        return (
                          <tr key={item.id} className="border-t hover:bg-slate-50">
                            <td className="p-3">
                              <div className="font-medium">{item.product.name}</div>
                              <div className="text-xs text-slate-500">{item.product.product_code}</div>
                            </td>
                            <td className="p-3">
                              <div className="flex items-center gap-1">
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  onClick={(e) => {
                                    e.preventDefault()
                                    const currentQty = parseFloat(item.quantity) || 0
                                    if (currentQty > 0) {
                                      handleUpdateQuantity(item.id, (currentQty - 1).toString())
                                    }
                                  }}
                                  className="h-8 w-8 p-0 shrink-0"
                                >
                                  <Minus className="h-3 w-3" />
                                </Button>
                                <Input
                                  type="number"
                                  min="0.01"
                                  step="0.01"
                                  value={item.quantity}
                                  onChange={(e) => handleUpdateQuantity(item.id, e.target.value)}
                                  className="w-16 text-center shrink-0"
                                  placeholder="1"
                                  required
                                />
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  onClick={(e) => {
                                    e.preventDefault()
                                    const currentQty = parseFloat(item.quantity) || 0
                                    handleUpdateQuantity(item.id, (currentQty + 1).toString())
                                  }}
                                  className="h-8 w-8 p-0 shrink-0"
                                >
                                  <Plus className="h-3 w-3" />
                                </Button>
                              </div>
                            </td>
                            <td className="p-3 text-sm">{formatINR(dp)}</td>
                            <td className="p-3">
                              <Input
                                type="text"
                                value={item.batch_number}
                                onChange={(e) => handleUpdateBatchNumber(item.id, e.target.value)}
                                className="w-32"
                                placeholder="Optional"
                              />
                            </td>
                            <td className="p-3">
                              <Input
                                type="date"
                                value={item.expiry_date}
                                onChange={(e) => handleUpdateExpiryDate(item.id, e.target.value)}
                                className="w-32"
                              />
                            </td>
                            <td className="p-3 text-right font-medium text-red-600">
                              {formatINR(value)}
                            </td>
                            <td className="p-3">
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => handleRemoveProduct(item.id)}
                              >
                                <Trash2 className="h-4 w-4 text-red-600" />
                              </Button>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Totals */}
          {productLineItems.length > 0 && (
            <div className="grid gap-3 md:grid-cols-3">
              <div className="bg-white p-4 rounded-lg border-2 border-slate-200 shadow-sm">
                <div className="text-sm text-slate-600 mb-1">Total Products</div>
                <div className="text-2xl font-bold text-slate-900">{totals.totalProducts}</div>
              </div>
              <div className="bg-white p-4 rounded-lg border-2 border-slate-200 shadow-sm">
                <div className="text-sm text-slate-600 mb-1">Total Quantity</div>
                <div className="text-2xl font-bold text-slate-900">{totals.totalQuantity.toFixed(2)}</div>
              </div>
              <div className="bg-white p-4 rounded-lg border-2 border-red-200 shadow-sm bg-red-50">
                <div className="text-sm text-red-700 mb-1">Total Loss Value</div>
                <div className="text-2xl font-bold text-red-600">{formatINR(totals.totalLossValue)}</div>
              </div>
            </div>
          )}

          {/* Reason & Notes */}
          <Card className="border-l-4 border-l-amber-500">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <FileText className="h-4 w-4 text-amber-600" />
                Reason & Documentation
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="reason_remarks" className="text-sm font-semibold">
                  Reason / Remarks <span className="text-red-600">*</span>
                </Label>
                <Textarea
                  id="reason_remarks"
                  value={formData.reason_remarks}
                  onChange={(e) => setFormData({ ...formData, reason_remarks: e.target.value })}
                  placeholder="Describe the reason for damage/expiry in detail..."
                  rows={3}
                  required
                  className="mt-1.5 resize-none"
                />
              </div>

              <div>
                <Label htmlFor="proof_upload_url" className="text-sm font-semibold">
                  Proof Upload URL (Optional)
                </Label>
                <Input
                  id="proof_upload_url"
                  type="url"
                  value={formData.proof_upload_url}
                  onChange={(e) => setFormData({ ...formData, proof_upload_url: e.target.value })}
                  placeholder="https://..."
                  className="mt-1.5 h-11"
                />
                <p className="text-xs text-slate-500 mt-1">Upload photo/document and paste the URL here</p>
              </div>

              <div>
                <Label htmlFor="notes" className="text-sm font-semibold">
                  Additional Notes (Optional)
                </Label>
                <Textarea
                  id="notes"
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  placeholder="Any additional information..."
                  rows={2}
                  className="mt-1.5 resize-none"
                />
              </div>
            </CardContent>
          </Card>

          {/* Important Notes */}
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-2 text-sm text-slate-700">
            <p>
              <strong>Auto-Audit Integration:</strong> Entries will automatically appear in audit calculations as loss.
            </p>
            <p>
              <strong>Finance Classification:</strong> All entries are classified as Loss (Quantity × DP).
            </p>
            <p>
              <strong>Approval Required:</strong> Entries require Manager/Owner confirmation before becoming final.
            </p>
          </div>

          {/* Action Buttons */}
          <div className="flex gap-3 pt-4 border-t">
            <Button
              type="button"
              variant="outline"
              onClick={() => router.back()}
              disabled={isLoading}
              className="h-11"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isLoading || productLineItems.length === 0}
              className="flex-1 h-11 bg-red-600 hover:bg-red-700"
            >
              {isLoading ? "Saving..." : `Record ${productLineItems.length} Product${productLineItems.length !== 1 ? "s" : ""}`}
            </Button>
          </div>
        </CardContent>
      </Card>
    </form>
  )
}
