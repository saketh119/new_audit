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
import { Plus, Minus, X, RefreshCw, User, Trash2, Search } from "lucide-react"
import { toast } from "sonner"

interface Customer {
  id: string
  name: string
  mobile_number: string
}

interface ExcessStockItem {
  id: string
  product_id: string
  product_name: string
  product_code: string
  available_quantity: number
  expiry_date: string | null
}

interface ProductSubstitutionFormProps {
  products: Product[]
  userId: string
}

interface BilledLineItem {
  id: string
  product: Product
  quantity: number
}

interface GivenLineItem {
  id: string
  excessItem: ExcessStockItem
  quantity: number
}

export function ProductSubstitutionForm({ products, userId }: ProductSubstitutionFormProps) {
  const router = useRouter()
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Customer state
  const [customerSearch, setCustomerSearch] = useState("")
  const [customers, setCustomers] = useState<Customer[]>([])
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null)
  const [customerHighlightedIndex, setCustomerHighlightedIndex] = useState(0)

  // Product search states
  const [productSearch, setProductSearch] = useState("")
  const [productHighlightedIndex, setProductHighlightedIndex] = useState(0)

  // Excess stock search states
  const [excessSearch, setExcessSearch] = useState("")
  const [excessHighlightedIndex, setExcessHighlightedIndex] = useState(0)
  const [availableExcess, setAvailableExcess] = useState<ExcessStockItem[]>([])
  const [showExcessDropdown, setShowExcessDropdown] = useState(false)

  // Form data
  const [formData, setFormData] = useState({
    substitution_date: new Date().toISOString().split("T")[0],
    notes: "",
  })

  // Line items
  const [billedItems, setBilledItems] = useState<BilledLineItem[]>([])
  const [givenItems, setGivenItems] = useState<GivenLineItem[]>([])

  // Load customers and excess stock on mount
  useEffect(() => {
    loadCustomers()
  }, [])

  // Load excess stock when products are available
  useEffect(() => {
    if (products.length > 0) {
      loadAvailableExcess()
    }
  }, [products])

  const loadCustomers = async () => {
    try {
      const { data, error } = await supabase
        .from("customers")
        .select("id, name, mobile_number")
        .order("name")

      if (error) throw error
      setCustomers(data || [])
    } catch (error) {
      console.error("Error loading customers:", error)
    }
  }

  const loadAvailableExcess = async () => {
    try {
      const { data, error } = await supabase
        .from("excess_stock")
        .select("*")
        .gt("available_quantity", 0)
        .order("recorded_date", { ascending: false })

      if (error) {
        console.error("Excess stock query error:", error)
        return
      }

      // Map product names and codes from the products prop
      const formatted: ExcessStockItem[] = (data || []).map((item: any) => {
        const product = products.find(p => p.id === item.product_id)
        return {
          id: item.id,
          product_id: item.product_id,
          product_name: product?.name || "Unknown Product",
          product_code: product?.product_code || "",
          available_quantity: item.available_quantity,
          expiry_date: item.expiry_date,
        }
      })

      setAvailableExcess(formatted)
    } catch (error) {
      console.error("Error loading excess stock:", error)
    }
  }

  // Filtered customers
  const filteredCustomers = useMemo(() => {
    if (!customerSearch.trim() || selectedCustomer) return []
    const query = customerSearch.toLowerCase()
    return customers
      .filter(c =>
        c.name.toLowerCase().includes(query) ||
        c.mobile_number?.includes(query)
      )
      .slice(0, 10)
  }, [customers, customerSearch, selectedCustomer])

  // Filtered products
  const filteredProducts = useMemo(() => {
    if (!productSearch.trim()) return []
    const query = productSearch.toLowerCase()
    return products
      .filter(p =>
        p.name.toLowerCase().includes(query) ||
        (p.category && p.category.toLowerCase().includes(query)) ||
        (p.product_code && p.product_code.toLowerCase().includes(query))
      )
      .slice(0, 10)
  }, [products, productSearch])

  // Filtered excess stock - show all when empty, filter when typing
  const filteredExcess = useMemo(() => {
    if (!excessSearch.trim()) return availableExcess.slice(0, 15) // Show all available when empty
    const query = excessSearch.toLowerCase()
    return availableExcess
      .filter(e => {
        const nameMatch = e.product_name.toLowerCase().includes(query)
        const codeMatch = e.product_code ? e.product_code.toLowerCase().includes(query) : false
        return nameMatch || codeMatch
      })
      .slice(0, 15)
  }, [availableExcess, excessSearch])

  // Customer selection handlers
  const handleSelectCustomer = (customer: Customer) => {
    setSelectedCustomer(customer)
    setCustomerSearch(customer.name)
    setCustomerHighlightedIndex(0)
  }

  const handleCustomerSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!filteredCustomers.length) return

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault()
        setCustomerHighlightedIndex(prev => Math.min(prev + 1, filteredCustomers.length - 1))
        break
      case 'ArrowUp':
        e.preventDefault()
        setCustomerHighlightedIndex(prev => Math.max(prev - 1, 0))
        break
      case 'Enter':
        e.preventDefault()
        if (filteredCustomers[customerHighlightedIndex]) {
          handleSelectCustomer(filteredCustomers[customerHighlightedIndex])
        }
        break
      case 'Escape':
        setCustomerSearch("")
        setCustomerHighlightedIndex(0)
        break
    }
  }

  // Product selection handlers
  const handleAddBilledProduct = (product: Product) => {
    const exists = billedItems.find(item => item.product.id === product.id)
    if (exists) {
      toast.error("Product already added")
      return
    }

    setBilledItems([...billedItems, {
      id: Date.now().toString(),
      product,
      quantity: 1,
    }])
    setProductSearch("")
    setProductHighlightedIndex(0)
  }

  const handleProductSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!filteredProducts.length) return

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault()
        setProductHighlightedIndex(prev => Math.min(prev + 1, filteredProducts.length - 1))
        break
      case 'ArrowUp':
        e.preventDefault()
        setProductHighlightedIndex(prev => Math.max(prev - 1, 0))
        break
      case 'Enter':
        e.preventDefault()
        if (filteredProducts[productHighlightedIndex]) {
          handleAddBilledProduct(filteredProducts[productHighlightedIndex])
        }
        break
      case 'Escape':
        setProductSearch("")
        setProductHighlightedIndex(0)
        break
    }
  }

  // Excess stock selection handlers
  const handleAddExcessProduct = (excessItem: ExcessStockItem) => {
    const exists = givenItems.find(item => item.excessItem.id === excessItem.id)
    if (exists) {
      toast.error("Product already added")
      return
    }

    setGivenItems([...givenItems, {
      id: Date.now().toString(),
      excessItem,
      quantity: 1,
    }])
    setExcessSearch("")
    setExcessHighlightedIndex(0)
  }

  const handleExcessSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!filteredExcess.length) return

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault()
        setExcessHighlightedIndex(prev => Math.min(prev + 1, filteredExcess.length - 1))
        break
      case 'ArrowUp':
        e.preventDefault()
        setExcessHighlightedIndex(prev => Math.max(prev - 1, 0))
        break
      case 'Enter':
        e.preventDefault()
        if (filteredExcess[excessHighlightedIndex]) {
          handleAddExcessProduct(filteredExcess[excessHighlightedIndex])
        }
        break
      case 'Escape':
        setExcessSearch("")
        setExcessHighlightedIndex(0)
        break
    }
  }

  // Quantity update handlers
  const updateBilledQuantity = (itemId: string, delta: number) => {
    setBilledItems(billedItems.map(item => {
      if (item.id === itemId) {
        return { ...item, quantity: Math.max(1, item.quantity + delta) }
      }
      return item
    }))
  }

  const updateGivenQuantity = (itemId: string, delta: number) => {
    setGivenItems(givenItems.map(item => {
      if (item.id === itemId) {
        const newQty = Math.max(1, item.quantity + delta)
        if (newQty > item.excessItem.available_quantity) {
          toast.error(`Only ${item.excessItem.available_quantity} available`)
          return item
        }
        return { ...item, quantity: newQty }
      }
      return item
    }))
  }

  const removeBilledItem = (itemId: string) => {
    setBilledItems(billedItems.filter(item => item.id !== itemId))
  }

  const removeGivenItem = (itemId: string) => {
    setGivenItems(givenItems.filter(item => item.id !== itemId))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!selectedCustomer) {
      toast.error("Please select a customer")
      return
    }

    if (billedItems.length === 0) {
      toast.error("Add at least one billed product")
      return
    }

    if (givenItems.length === 0) {
      toast.error("Add at least one excess stock product")
      return
    }

    // Validate quantities
    for (const item of givenItems) {
      if (item.quantity > item.excessItem.available_quantity) {
        toast.error(`${item.excessItem.product_name}: only ${item.excessItem.available_quantity} available`)
        return
      }
    }

    setIsSubmitting(true)

    try {
      // Prepare billed products data
      const billedProducts = billedItems.map(item => ({
        product_id: item.product.id,
        product_name: item.product.name,
        quantity: item.quantity,
      }))

      // Prepare given products data
      const givenProducts = givenItems.map(item => ({
        product_id: item.excessItem.product_id,
        product_name: item.excessItem.product_name,
        quantity: item.quantity,
        excess_stock_id: item.excessItem.id,
      }))

      // Insert substitution record
      const { error: subError } = await supabase
        .from("product_substitutions")
        .insert({
          customer_name: selectedCustomer.name,
          customer_mobile: selectedCustomer.mobile_number || null,
          customer_address: null,
          substitution_date: formData.substitution_date,
          billed_products: billedProducts,
          given_products: givenProducts,
          notes: formData.notes || null,
          created_by: userId,
        })

      if (subError) throw subError

      // Update available quantities in excess_stock - Manual frontend update (Required as trigger script was rejected)
      for (const item of givenItems) {
        // Ensure standard numbers
        const currentQty = Number(item.excessItem.available_quantity)
        const deducatedQty = Number(item.quantity)
        const newAvailableQty = currentQty - deducatedQty

        if (newAvailableQty <= 0) {
          // Delete the excess stock record if quantity reaches zero
          const { error: deleteError } = await supabase
            .from("excess_stock")
            .delete()
            .eq("id", item.excessItem.id)

          if (deleteError) {
            console.error("Error deleting fully used excess stock:", deleteError)
            // Clean error handling needed? For now just log it.
            // throw deleteError // Don't block success message if primary insert worked? 
            // Ideally we should throw, but let's be careful not to break the main flow if it's a minor sync issue.
            // User requested careful check. 
            throw deleteError
          }
        } else {
          // Update the quantity
          const { error: updateError } = await supabase
            .from("excess_stock")
            .update({ available_quantity: newAvailableQty })
            .eq("id", item.excessItem.id)

          if (updateError) {
            console.error("Error updating excess stock quantity:", updateError)
            throw updateError
          }
        }
      }

      toast.success("Product substitution recorded successfully")

      // Reset form
      setSelectedCustomer(null)
      setCustomerSearch("")
      setFormData({
        substitution_date: new Date().toISOString().split("T")[0],
        notes: "",
      })
      setBilledItems([])
      setGivenItems([])
      loadAvailableExcess() // Refresh available excess
      router.refresh()
    } catch (error: any) {
      console.error("Submission error:", error)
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
          {/* Customer Selection */}
          <div className="space-y-4">
            <h3 className="font-semibold text-slate-900 flex items-center gap-2">
              <User className="h-4 w-4" />
              Customer Details
            </h3>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="customer_search">
                  Select Customer <span className="text-red-600">*</span>
                </Label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <Input
                    id="customer_search"
                    type="text"
                    placeholder="Search by name or mobile..."
                    value={customerSearch}
                    onChange={(e) => {
                      setCustomerSearch(e.target.value)
                      setCustomerHighlightedIndex(0)
                      if (selectedCustomer) {
                        setSelectedCustomer(null)
                      }
                    }}
                    onKeyDown={handleCustomerSearchKeyDown}
                    className="pl-10"
                    autoComplete="off"
                  />
                  {filteredCustomers.length > 0 && (
                    <div className="absolute z-50 w-full mt-1 bg-white border rounded-md shadow-lg max-h-48 overflow-y-auto">
                      {filteredCustomers.map((customer, index) => (
                        <div
                          key={customer.id}
                          onClick={() => handleSelectCustomer(customer)}
                          className={`p-3 cursor-pointer border-b last:border-b-0 ${index === customerHighlightedIndex
                            ? 'bg-blue-600 text-white'
                            : 'hover:bg-blue-50'
                            }`}
                        >
                          <div className="font-medium">{customer.name}</div>
                          <div className={`text-sm ${index === customerHighlightedIndex ? 'text-blue-100' : 'text-slate-600'}`}>
                            {customer.mobile_number || 'No mobile'}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                {selectedCustomer && (
                  <div className="p-3 bg-blue-50 border border-blue-200 rounded-md flex items-center justify-between">
                    <div>
                      <div className="font-medium text-blue-900">{selectedCustomer.name}</div>
                      <div className="text-sm text-blue-700">{selectedCustomer.mobile_number || 'No mobile'}</div>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-blue-900 hover:text-red-600 hover:bg-red-50"
                      onClick={() => {
                        setSelectedCustomer(null)
                        setCustomerSearch("")
                      }}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                )}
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
          </div>

          {/* System Billed Products */}
          <div className="space-y-4">
            <h3 className="font-semibold text-slate-900">System Billed Products</h3>
            <div className="space-y-2 relative">
              <Label>Add Product</Label>
              <Input
                type="text"
                placeholder="Search by name, code or category..."
                value={productSearch}
                onChange={(e) => {
                  setProductSearch(e.target.value)
                  setProductHighlightedIndex(0)
                }}
                onKeyDown={handleProductSearchKeyDown}
                autoComplete="off"
              />
              {filteredProducts.length > 0 && (
                <div className="absolute z-50 w-full mt-1 bg-white border rounded-md shadow-lg max-h-48 overflow-y-auto">
                  {filteredProducts.map((product, index) => (
                    <div
                      key={product.id}
                      onClick={() => handleAddBilledProduct(product)}
                      className={`p-3 cursor-pointer border-b last:border-b-0 ${index === productHighlightedIndex
                        ? 'bg-blue-600 text-white'
                        : 'hover:bg-blue-50'
                        }`}
                    >
                      <div className="font-medium">{product.name}</div>
                      <div className={`text-sm ${index === productHighlightedIndex ? 'text-blue-100' : 'text-slate-600'}`}>
                        {product.product_code && `${product.product_code} • `}{product.category}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            {billedItems.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-3">
                {billedItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center gap-2 px-3 py-2 bg-blue-50 border border-blue-200 rounded-lg"
                  >
                    <span className="font-medium text-blue-900 text-sm">{item.product.name}</span>
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="h-6 w-6"
                        onClick={() => updateBilledQuantity(item.id, -1)}
                        disabled={item.quantity <= 1}
                      >
                        <Minus className="h-3 w-3" />
                      </Button>
                      <span className="w-8 text-center font-semibold text-sm">{item.quantity}</span>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="h-6 w-6"
                        onClick={() => updateBilledQuantity(item.id, 1)}
                      >
                        <Plus className="h-3 w-3" />
                      </Button>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6 text-red-600 hover:bg-red-50"
                      onClick={() => removeBilledItem(item.id)}
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Actually Given Products (Excess Stock) */}
          <div className="space-y-4">
            <h3 className="font-semibold text-slate-900">Actually Given Products (Excess Stock)</h3>
            <div className="space-y-2 relative">
              <Label>Add Excess Stock Product</Label>
              <Input
                type="text"
                placeholder="Click to see available excess stock..."
                value={excessSearch}
                onChange={(e) => {
                  setExcessSearch(e.target.value)
                  setExcessHighlightedIndex(0)
                }}
                onFocus={() => setShowExcessDropdown(true)}
                onBlur={() => setTimeout(() => setShowExcessDropdown(false), 200)}
                onKeyDown={handleExcessSearchKeyDown}
                autoComplete="off"
              />
              {showExcessDropdown && filteredExcess.length > 0 && (
                <div className="absolute z-50 w-full mt-1 bg-white border rounded-md shadow-lg max-h-48 overflow-y-auto">
                  {filteredExcess.map((excess, index) => (
                    <div
                      key={excess.id}
                      onClick={() => handleAddExcessProduct(excess)}
                      className={`p-3 cursor-pointer border-b last:border-b-0 ${index === excessHighlightedIndex
                        ? 'bg-green-600 text-white'
                        : 'hover:bg-green-50'
                        }`}
                    >
                      <div className="font-medium">
                        {excess.product_code && <span className="text-xs mr-2">[{excess.product_code}]</span>}
                        {excess.product_name}
                      </div>
                      <div className={`text-sm ${index === excessHighlightedIndex ? 'text-green-100' : 'text-slate-600'}`}>
                        Available: {excess.available_quantity}
                        {excess.expiry_date && ` • Expires: ${new Date(excess.expiry_date).toLocaleDateString()}`}
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {availableExcess.length === 0 && (
                <p className="text-sm text-amber-600">No excess stock available. Add excess stock first.</p>
              )}
            </div>
            {givenItems.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-3">
                {givenItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center gap-2 px-3 py-2 bg-green-50 border border-green-200 rounded-lg"
                  >
                    <div className="flex-1">
                      <div className="font-medium text-green-900 text-sm">
                        {item.excessItem.product_code && <span className="text-xs mr-1">[{item.excessItem.product_code}]</span>}
                        {item.excessItem.product_name}
                      </div>
                      <div className="text-xs text-green-700">Avail: {item.excessItem.available_quantity}</div>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="h-6 w-6"
                        onClick={() => updateGivenQuantity(item.id, -1)}
                        disabled={item.quantity <= 1}
                      >
                        <Minus className="h-3 w-3" />
                      </Button>
                      <span className="w-8 text-center font-semibold text-sm">{item.quantity}</span>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="h-6 w-6"
                        onClick={() => updateGivenQuantity(item.id, 1)}
                        disabled={item.quantity >= item.excessItem.available_quantity}
                      >
                        <Plus className="h-3 w-3" />
                      </Button>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6 text-red-600 hover:bg-red-50"
                      onClick={() => removeGivenItem(item.id)}
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  </div>
                ))}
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

          <Button
            type="submit"
            disabled={isSubmitting || !selectedCustomer || billedItems.length === 0 || givenItems.length === 0}
            className="w-full"
          >
            {isSubmitting ? "Recording..." : "Record Substitution"}
          </Button>
        </CardContent>
      </Card>
    </form>
  )
}
