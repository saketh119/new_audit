"use client"

import { useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import type { Product, Customer } from "@/lib/types"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { toast } from "sonner"
import { Search } from "lucide-react"
import { supabase } from "@/lib/supabase/client"

interface WarehouseDispatchFormProps {
  products: Product[]
}

type ItemDraft = {
  product_id: string
  product_name: string
  product_code?: string | null
  unit?: string
  pv?: number
  distributor_price?: number
  qty_given: string
  unit_price: string
  temp_id: string
}

export function WarehouseDispatchForm({ products }: WarehouseDispatchFormProps) {
  const router = useRouter()
  const [customers, setCustomers] = useState<{ id: string; name: string }[]>([])
  const [customerId, setCustomerId] = useState("")
  const [dispatchDate, setDispatchDate] = useState<string>(new Date().toISOString().slice(0, 10))
  const [notes, setNotes] = useState("")
  const [amountPaid, setAmountPaid] = useState("")
  const [search, setSearch] = useState("")
  const [highlightedIndex, setHighlightedIndex] = useState(0)
  const [items, setItems] = useState<ItemDraft[]>([])
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    const fetchCustomers = async () => {
      try {
        const { data, error } = await supabase.from("customers").select("id, name")
        if (error) throw error
        if (data) setCustomers(data)
      } catch (err) {
        console.error("Error fetching customers:", err)
        toast.error("Failed to load customers")
      }
    }
    fetchCustomers()
  }, [])

  const filteredProducts = useMemo(() => {
    const term = search.trim().toLowerCase()
    if (!term) return []
    return products.filter((p) =>
      p.name.toLowerCase().includes(term) || (p.product_code || "").toLowerCase().includes(term)
    )
  }, [products, search])

  const addItem = (product: Product) => {
    if (items.some((i) => i.product_id === product.id)) {
      toast.info("Already added")
      return
    }
    setItems((prev) => [
      ...prev,
      {
        product_id: product.id,
        product_name: product.name,
        product_code: product.product_code,
        unit: product.unit,
        pv: product.pv || 0,
        distributor_price: product.distributor_price || product.selling_price || 0,
        qty_given: "",
        unit_price: String(product.distributor_price || product.selling_price || product.cost_price || 0),
        temp_id: crypto.randomUUID(),
      },
    ])
  }

  const updateItem = (tempId: string, patch: Partial<ItemDraft>) => {
    setItems((prev) => prev.map((i) => (i.temp_id === tempId ? { ...i, ...patch } : i)))
  }

  const removeItem = (tempId: string) => {
    setItems((prev) => prev.filter((i) => i.temp_id !== tempId))
  }

  const handleSave = async () => {
    console.log('handleSave called')
    console.log('Customer ID:', customerId)
    console.log('Items:', items)
    
    if (!customerId.trim()) {
      toast.error("Customer is required")
      return
    }
    if (items.length === 0) {
      toast.error("Add at least one product")
      return
    }
    
    // Validate quantities and prices
    const invalidItems = items.filter(i => !i.qty_given || Number(i.qty_given) <= 0)
    if (invalidItems.length > 0) {
      console.error('Invalid items:', invalidItems)
      toast.error(`Please enter valid quantities for all products (${invalidItems.length} items missing quantity)`)
      return
    }
    
    // Validate prices
    const invalidPrices = items.filter(i => !i.unit_price || Number(i.unit_price) <= 0)
    if (invalidPrices.length > 0) {
      console.error('Invalid prices:', invalidPrices)
      toast.error(`Please enter valid prices for all products (${invalidPrices.length} items missing price)`)
      return
    }
    
    setIsSaving(true)
    try {
      const selectedCustomer = customers.find(c => c.id === customerId)
      const payload = {
        customer_id: customerId,
        warehouse_name: selectedCustomer?.name || `Order-${customerId.slice(0, 8)}`,
        dispatch_date: dispatchDate,
        notes: notes || null,
        amount_paid: amountPaid ? Number(amountPaid) : 0,
        items: items.map((i) => ({
          product_id: i.product_id,
          qty_given: Number(i.qty_given),
          unit_price: Number(i.unit_price),
        })),
      }
      
      console.log('Sending payload:', payload)
      
      const res = await fetch("/api/warehouse-dispatch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      
      console.log('Response status:', res.status)
      
      if (!res.ok) {
        const body = await res.json().catch(() => ({ error: 'Unknown error' }))
        console.error('Error response:', body)
        toast.error(body.error || `Failed to save dispatch (Status: ${res.status})`)
        return
      }
      
      const result = await res.json()
      console.log('Success response:', result)
      
      toast.success("Dynamic order saved successfully!")
      
      // Reset form
      setItems([])
      setCustomerId("")
      setNotes("")
      setAmountPaid("")
      setSearch("")
      
      router.refresh()
    } catch (e: any) {
      console.error('Save error:', e)
      toast.error(e.message || "An unexpected error occurred")
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Create Dynamic Order</CardTitle>
          <CardDescription>Create a dynamic order for a customer. Record products given and track payments.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-3">
            <div className="space-y-2">
              <Label>Customer <span className="text-red-600">*</span></Label>
              <Select value={customerId} onValueChange={setCustomerId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select customer" />
                </SelectTrigger>
                <SelectContent>
                  {customers.map((customer) => (
                    <SelectItem key={customer.id} value={customer.id}>
                      {customer.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Order Date</Label>
              <Input type="date" value={dispatchDate} onChange={(e) => setDispatchDate(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Amount Paid (optional)</Label>
              <Input 
                type="number" 
                step="0.01"
                min="0"
                value={amountPaid} 
                onChange={(e) => setAmountPaid(e.target.value)} 
                placeholder="Initial payment (optional)" 
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Notes</Label>
            <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional" />
          </div>

          <div className="space-y-3">
            <Label>Add products (search by name or code)</Label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input 
                className="pl-10" 
                placeholder="Search product name or code" 
                value={search} 
                onChange={(e) => {
                  setSearch(e.target.value)
                  setHighlightedIndex(0)
                }}
                onKeyDown={(e) => {
                  if (!filteredProducts.length) return

                  switch (e.key) {
                    case "ArrowDown":
                      e.preventDefault()
                      setHighlightedIndex((prev) =>
                        prev < Math.min(filteredProducts.length - 1, 49) ? prev + 1 : prev
                      )
                      break
                    case "ArrowUp":
                      e.preventDefault()
                      setHighlightedIndex((prev) => (prev > 0 ? prev - 1 : 0))
                      break
                    case "Enter":
                      e.preventDefault()
                      const product = filteredProducts.slice(0, 50)[highlightedIndex]
                      if (product) {
                        addItem(product)
                      }
                      break
                    case "Escape":
                      setSearch("")
                      setHighlightedIndex(0)
                      break
                  }
                }}
              />
            </div>
            <div className="max-h-56 overflow-auto rounded border p-2 space-y-1 bg-white">
              {filteredProducts.length === 0 ? (
                <p className="text-sm text-slate-500 px-2">
                  {search.trim()
                    ? "No matches"
                    : "Start typing to search for products"}
                </p>
              ) : (
                filteredProducts.slice(0, 50).map((p, index) => (
                  <button
                    key={p.id}
                    type="button"
                    className={`w-full text-left px-3 py-2 rounded border-b last:border-b-0 ${
                      index === highlightedIndex
                        ? "bg-blue-100 hover:bg-blue-100"
                        : "hover:bg-slate-100"
                    }`}
                    onClick={() => addItem(p)}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <p className="font-medium text-sm">{p.name}</p>
                        <div className="flex gap-4 mt-1 text-xs text-slate-500">
                          <span>Code: {p.product_code || "-"}</span>
                          <span>DP: ₹{p.distributor_price || p.selling_price || 0}</span>
                          <span>PV: {p.pv || 0}</span>
                          <span>Unit: {p.unit}</span>
                        </div>
                      </div>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold">Items</h3>
              <p className="text-sm text-slate-500">Add multiple products; adjust quantities and prices</p>
            </div>
            <div className="space-y-2">
              {items.length === 0 && <p className="text-sm text-slate-500">No items added yet.</p>}
              {items.map((item) => (
                <Card key={item.temp_id} className="border border-slate-200 bg-slate-50">
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <p className="font-semibold">{item.product_name}</p>
                        <div className="flex gap-4 mt-1 text-xs text-slate-500">
                          <span>Code: {item.product_code || "-"}</span>
                          <span>DP: ₹{item.distributor_price || 0}</span>
                          <span>PV: {item.pv || 0}</span>
                          <span>Unit: {item.unit}</span>
                        </div>
                      </div>
                      <Button variant="ghost" size="sm" onClick={() => removeItem(item.temp_id)} className="text-red-600 hover:text-red-700 hover:bg-red-50">
                        Remove
                      </Button>
                    </div>
                    <div className="grid gap-3 md:grid-cols-2">
                      <div className="space-y-2">
                        <Label>Qty Given *</Label>
                        <div className="flex gap-2">
                          <Input
                            type="number"
                            step="0.01"
                            min="0"
                            placeholder="Enter quantity"
                            value={item.qty_given}
                            onChange={(e) => updateItem(item.temp_id, { qty_given: e.target.value })}
                            required
                          />
                          <Input type="text" disabled value={item.unit || "unit"} className="w-20 bg-slate-100" />
                        </div>
                      </div>
                      <div className="space-y-2">
                        <Label>Unit Price (DP) *</Label>
                        <Input
                          type="number"
                          step="0.01"
                          min="0"
                          placeholder="Enter price"
                          value={item.unit_price}
                          onChange={(e) => updateItem(item.temp_id, { unit_price: e.target.value })}
                          required
                        />
                      </div>
                    </div>
                    {item.qty_given && item.unit_price && (
                      <div className="pt-2 border-t">
                        <p className="text-sm text-slate-600">
                          Total: <span className="font-semibold text-green-700">₹{(parseFloat(item.qty_given) * parseFloat(item.unit_price)).toFixed(2)}</span>
                        </p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
            
            {items.length > 0 && (
              <div className="p-3 bg-green-50 rounded-md border border-green-200 mt-3">
                <p className="text-sm font-semibold text-green-900">
                  Grand Total: ₹{items.reduce((sum, item) => {
                    const qty = parseFloat(item.qty_given) || 0
                    const price = parseFloat(item.unit_price) || 0
                    return sum + (qty * price)
                  }, 0).toFixed(2)}
                </p>
                <p className="text-xs text-green-700 mt-1">
                  {items.length} product{items.length > 1 ? 's' : ''} added
                </p>
              </div>
            )}
          </div>

          <div className="flex justify-end">
            <Button onClick={handleSave} disabled={isSaving || items.length === 0}>
              {isSaving ? "Saving..." : "Save Dispatch"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
