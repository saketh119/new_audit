"use client"

import React, { useState, useMemo, useRef, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Search, Package, Plus, Minus, Trash2, AlertCircle, CheckCircle2 } from "lucide-react"
import { formatINR } from "@/lib/currency"
import { supabase } from "@/lib/supabase/client"
import { toast } from "sonner"

interface Product {
  id: string
  product_name: string
  product_code: string
  dp: number
  pv: number
  current_stock: number
}

interface LineItem {
  product: Product
  quantity: number
  unit_price: number
}

interface AllocatedProduct {
  product_id: string
  product_name: string
  product_code: string
  quantity_due: number
  unit_price: number
  total_value: number
}

interface Props {
  isOpen: boolean
  onClose: () => void
  recordId: string
  recordNumber: string
  customerName: string
  invoiceAmount: number
  currentProducts: AllocatedProduct[]
  onProductsAllocated: () => void
}

export function ProductAllocationDialog({
  isOpen,
  onClose,
  recordId,
  recordNumber,
  customerName,
  invoiceAmount,
  currentProducts,
  onProductsAllocated
}: Props) {
  const [products, setProducts] = useState<Product[]>([])
  const [searchQuery, setSearchQuery] = useState("")
  const [filteredProducts, setFilteredProducts] = useState<Product[]>([])
  const [selectedProducts, setSelectedProducts] = useState<LineItem[]>([])
  const [showDropdown, setShowDropdown] = useState(false)
  const [highlightedIndex, setHighlightedIndex] = useState(0)
  const [isSaving, setIsSaving] = useState(false)
  
  const searchInputRef = useRef<HTMLInputElement>(null)
  const dropdownRef = useRef<HTMLDivElement>(null)

  // Load products on mount
  useEffect(() => {
    if (isOpen) {
      loadProducts()
      // Load existing products if any
      if (currentProducts.length > 0) {
        const items: LineItem[] = currentProducts.map(p => ({
          product: {
            id: p.product_id,
            product_name: p.product_name,
            product_code: p.product_code,
            dp: p.unit_price,
            pv: 0, // Not stored in allocation
            current_stock: 0
          },
          quantity: p.quantity_due,
          unit_price: p.unit_price
        }))
        setSelectedProducts(items)
      }
    }
  }, [isOpen])

  const loadProducts = async () => {
    const { data, error } = await supabase
      .from("products")
      .select("id, product_name, product_code, dp, pv, current_stock")
      .order("product_name")

    if (error) {
      toast.error("Failed to load products")
      return
    }

    setProducts(data || [])
  }

  // Filter products based on search
  useEffect(() => {
    console.log("Search query:", searchQuery, "Products count:", products.length)
    
    if (!searchQuery.trim()) {
      setFilteredProducts([])
      setShowDropdown(false)
      return
    }

    const term = searchQuery.toLowerCase().trim()
    const results = products.filter(p => 
      p.product_name.toLowerCase().includes(term) ||
      p.product_code.toLowerCase().includes(term)
    ).slice(0, 10)

    console.log("Filtered results:", results.length)
    setFilteredProducts(results)
    setShowDropdown(results.length > 0)
    setHighlightedIndex(0)
  }, [searchQuery, products])

  // Keyboard navigation
  useEffect(() => {
    if (!showDropdown) return

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowDown") {
        e.preventDefault()
        setHighlightedIndex(prev => 
          prev < filteredProducts.length - 1 ? prev + 1 : prev
        )
      } else if (e.key === "ArrowUp") {
        e.preventDefault()
        setHighlightedIndex(prev => prev > 0 ? prev - 1 : prev)
      } else if (e.key === "Enter") {
        e.preventDefault()
        if (filteredProducts[highlightedIndex]) {
          handleSelectProduct(filteredProducts[highlightedIndex])
        }
      } else if (e.key === "Escape") {
        setShowDropdown(false)
        setSearchQuery("")
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [showDropdown, highlightedIndex, filteredProducts])

  const handleSelectProduct = (product: Product) => {
    console.log("Product clicked:", product.product_name)
    
    const existing = selectedProducts.find(item => item.product.id === product.id)
    
    if (existing) {
      toast.info("Product already added")
      return
    }
    
    const newProduct = {
      product,
      quantity: 1,
      unit_price: product.dp
    }
    
    setSelectedProducts([...selectedProducts, newProduct])
    toast.success(`Added ${product.product_name}`)
    setSearchQuery("")
    setShowDropdown(false)
    searchInputRef.current?.focus()
  }

  const updateQuantity = (productId: string, delta: number) => {
    setSelectedProducts(prev => prev.map(item => {
      if (item.product.id === productId) {
        const newQty = Math.max(1, item.quantity + delta)
        return { ...item, quantity: newQty }
      }
      return item
    }))
  }

  const updatePrice = (productId: string, newPrice: number) => {
    setSelectedProducts(prev => prev.map(item => {
      if (item.product.id === productId) {
        return { ...item, unit_price: newPrice }
      }
      return item
    }))
  }

  const removeProduct = (productId: string) => {
    setSelectedProducts(prev => prev.filter(item => item.product.id !== productId))
  }

  const totals = useMemo(() => {
    const totalItems = selectedProducts.length
    const totalQuantity = selectedProducts.reduce((sum, item) => sum + item.quantity, 0)
    const totalValue = selectedProducts.reduce((sum, item) => sum + (item.quantity * item.unit_price), 0)
    return { totalItems, totalQuantity, totalValue }
  }, [selectedProducts])

  const valueDifference = totals.totalValue - invoiceAmount
  const isValueMatching = Math.abs(valueDifference) < 0.01 // Allow 1 paisa difference

  const handleSave = async () => {
    if (selectedProducts.length === 0) {
      toast.error("Please add at least one product")
      return
    }

    if (!isValueMatching) {
      toast.error(`Total value must match invoice amount. Current difference: ${formatINR(Math.abs(valueDifference))}`)
      return
    }

    setIsSaving(true)

    try {
      // Delete existing products
      if (currentProducts.length > 0) {
        const { error: deleteError } = await supabase
          .from("customer_due_products")
          .delete()
          .eq("due_stock_id", recordId)

        if (deleteError) throw deleteError
      }

      // Insert new products
      const productsToInsert = selectedProducts.map(item => ({
        due_stock_id: recordId,
        product_id: item.product.id,
        product_name: item.product.product_name,
        product_code: item.product.product_code,
        quantity_due: item.quantity,
        unit_price: item.unit_price,
      }))

      const { error: insertError } = await supabase
        .from("customer_due_products")
        .insert(productsToInsert)

      if (insertError) throw insertError

      // Update header status to pending if it was pending_allocation
      const { error: updateError } = await supabase
        .from("customer_due_stock")
        .update({
          status: "pending",
          total_quantity: totals.totalQuantity,
          updated_at: new Date().toISOString()
        })
        .eq("id", recordId)

      if (updateError) throw updateError

      toast.success("Products allocated successfully")
      onProductsAllocated()
      onClose()
    } catch (err: any) {
      toast.error(err.message || "Failed to allocate products")
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Allocate Products to Invoice</DialogTitle>
          <DialogDescription>
            Add products for record {recordNumber}. Total must match invoice amount.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 px-1">
          {/* Invoice Info */}
          <div className="p-5 bg-slate-50 rounded-xl border border-slate-200 grid grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-slate-600 mb-1">Customer</p>
              <p className="font-semibold">{customerName}</p>
            </div>
            <div>
              <p className="text-sm text-slate-600 mb-1">Invoice Amount</p>
              <p className="font-semibold text-lg text-blue-600">{formatINR(invoiceAmount)}</p>
            </div>
          </div>

          {/* Product Search */}
          <div className="space-y-2">
            <Label>Search & Add Products</Label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 z-10" />
              <Input
                ref={searchInputRef}
                placeholder="Search by product name or code..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => {
                  if (searchQuery.trim() && filteredProducts.length > 0) {
                    setShowDropdown(true)
                  }
                }}
                className="pl-10 rounded-lg"
              />
              
              {/* Dropdown */}
              {showDropdown && (
                <div 
                  ref={dropdownRef}
                  className="absolute top-full left-0 right-0 mt-2 bg-white border border-slate-200 rounded-xl shadow-xl z-[100] max-h-80 overflow-y-auto"
                >
                  {filteredProducts.map((product, idx) => (
                    <div
                      key={product.id}
                      className={`p-4 cursor-pointer border-b last:border-b-0 transition-colors ${
                        idx === highlightedIndex ? "bg-blue-50" : "hover:bg-slate-50"
                      }`}
                      onClick={(e) => {
                        e.preventDefault()
                        e.stopPropagation()
                        handleSelectProduct(product)
                      }}
                      onMouseDown={(e) => {
                        e.preventDefault()
                        handleSelectProduct(product)
                      }}
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="font-medium">{product.product_name}</p>
                          <p className="text-sm text-slate-500">{product.product_code}</p>
                        </div>
                        <div className="text-right">
                          <p className="font-medium text-blue-600">{formatINR(product.dp)}</p>
                          <p className="text-xs text-slate-500">Stock: {product.current_stock}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <p className="text-xs text-slate-500">
              Use ↑↓ to navigate, Enter to select, Esc to close
            </p>
          </div>

          {/* Selected Products */}
          <div className="space-y-3">
            <Label>Selected Products ({selectedProducts.length})</Label>
            {selectedProducts.length === 0 ? (
              <div className="p-8 bg-slate-50 rounded-xl border border-slate-200 text-center">
                <Package className="h-12 w-12 text-slate-300 mx-auto mb-2" />
                <p className="text-sm text-slate-600">No products added yet</p>
                <p className="text-xs text-slate-500 mt-1">Search and add products above</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {selectedProducts.map((item) => (
                  <Card key={item.product.id} className="relative rounded-xl border-slate-200">
                    <CardContent className="p-4 space-y-3">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <p className="font-medium">{item.product.product_name}</p>
                          <p className="text-sm text-slate-500">{item.product.product_code}</p>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 w-8 p-0 text-red-600"
                          onClick={() => removeProduct(item.product.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <Label className="text-xs">Quantity</Label>
                          <div className="flex items-center gap-1">
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-8 w-8 p-0"
                              onClick={() => updateQuantity(item.product.id, -1)}
                            >
                              <Minus className="h-3 w-3" />
                            </Button>
                            <Input
                              type="number"
                              min={1}
                              value={item.quantity}
                              onChange={(e) => {
                                const val = parseInt(e.target.value) || 1
                                setSelectedProducts(prev => prev.map(p => 
                                  p.product.id === item.product.id ? { ...p, quantity: val } : p
                                ))
                              }}
                              className="h-8 text-center"
                            />
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-8 w-8 p-0"
                              onClick={() => updateQuantity(item.product.id, 1)}
                            >
                              <Plus className="h-3 w-3" />
                            </Button>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <Label className="text-xs">Unit Price</Label>
                          <Input
                            type="number"
                            min={0}
                            step="0.01"
                            value={item.unit_price}
                            onChange={(e) => updatePrice(item.product.id, parseFloat(e.target.value) || 0)}
                            className="h-8"
                          />
                        </div>
                      </div>

                      <div className="pt-2 border-t">
                        <p className="text-sm text-slate-600">Total Value</p>
                        <p className="font-semibold text-green-600">
                          {formatINR(item.quantity * item.unit_price)}
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>

          {/* Summary & Validation */}
          <Card className={`${
            isValueMatching ? "border-green-500 bg-green-50" : 
            selectedProducts.length > 0 ? "border-amber-500 bg-amber-50" : ""
          }`}>
            <CardContent className="p-4 space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-600">Total Items</span>
                <span className="font-semibold">{totals.totalItems}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-600">Total Quantity</span>
                <span className="font-semibold">{totals.totalQuantity}</span>
              </div>
              <div className="flex items-center justify-between pt-2 border-t">
                <span className="font-semibold">Total Value</span>
                <span className="font-bold text-lg text-blue-600">{formatINR(totals.totalValue)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-semibold">Invoice Amount</span>
                <span className="font-bold text-lg">{formatINR(invoiceAmount)}</span>
              </div>
              <div className={`flex items-center justify-between pt-2 border-t ${
                isValueMatching ? "text-green-600" : "text-amber-600"
              }`}>
                <span className="font-semibold">Difference</span>
                <span className="font-bold">{formatINR(valueDifference)}</span>
              </div>

              {isValueMatching ? (
                <div className="flex items-center gap-2 p-2 bg-green-100 rounded text-green-800 text-sm">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Value matches invoice amount</span>
                </div>
              ) : selectedProducts.length > 0 ? (
                <div className="flex items-center gap-2 p-2 bg-amber-100 rounded text-amber-800 text-sm">
                  <AlertCircle className="h-4 w-4" />
                  <span>Adjust quantities/prices to match invoice amount</span>
                </div>
              ) : null}
            </CardContent>
          </Card>

          <DialogFooter>
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button 
              onClick={handleSave} 
              disabled={isSaving || !isValueMatching || selectedProducts.length === 0}
              className="gap-2"
            >
              {isSaving ? "Saving..." : "Save Products"}
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  )
}
