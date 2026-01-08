"use client"

import { useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import type { Product } from "@/lib/types"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { toast } from "sonner"
import { Search } from "lucide-react"

interface WarehouseDispatchFormProps {
  products: Product[]
}

type ItemDraft = {
  product_id: string
  product_name: string
  product_code?: string | null
  unit?: string
  qty_given: string
  unit_price: string
  temp_id: string
}

export function WarehouseDispatchForm({ products }: WarehouseDispatchFormProps) {
  const router = useRouter()
  const [warehouseName, setWarehouseName] = useState("")
  const [dispatchDate, setDispatchDate] = useState<string>(new Date().toISOString().slice(0, 10))
  const [notes, setNotes] = useState("")
  const [search, setSearch] = useState("")
  const [items, setItems] = useState<ItemDraft[]>([])
  const [isSaving, setIsSaving] = useState(false)

  const filteredProducts = useMemo(() => {
    const term = search.toLowerCase()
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
        qty_given: "",
        unit_price: String(product.selling_price || product.cost_price || 0),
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
    if (!warehouseName.trim()) {
      toast.error("Warehouse name is required")
      return
    }
    if (items.length === 0) {
      toast.error("Add at least one product")
      return
    }
    
    // Validate quantities
    const invalidItems = items.filter(i => !i.qty_given || Number(i.qty_given) <= 0)
    if (invalidItems.length > 0) {
      toast.error("Please enter valid quantities for all products")
      return
    }
    
    setIsSaving(true)
    try {
      const payload = {
        warehouse_name: warehouseName.trim(),
        dispatch_date: dispatchDate,
        notes: notes || null,
        items: items.map((i) => ({
          product_id: i.product_id,
          qty_given: Number(i.qty_given || 0),
          unit_price: Number(i.unit_price || 0),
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
        const body = await res.json()
        console.error('Error response:', body)
        throw new Error(body.error || "Failed to save dispatch")
      }
      
      const result = await res.json()
      console.log('Success response:', result)
      
      toast.success("Dispatch saved successfully")
      setItems([])
      setWarehouseName("")
      setNotes("")
      router.refresh()
    } catch (e: any) {
      console.error('Save error:', e)
      toast.error(e.message || "Failed to save")
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Dispatch to Warehouse</CardTitle>
          <CardDescription>Record products given to warehouse on credit/due. Unit prices are auto-filled from product data.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-3">
            <div className="space-y-2">
              <Label>Warehouse <span className="text-red-600">*</span></Label>
              <Input value={warehouseName} onChange={(e) => setWarehouseName(e.target.value)} placeholder="Enter warehouse name" required />
            </div>
            <div className="space-y-2">
              <Label>Dispatch Date</Label>
              <Input type="date" value={dispatchDate} onChange={(e) => setDispatchDate(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Notes</Label>
              <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional" />
            </div>
          </div>

          <div className="space-y-3">
            <Label>Add products (search by name or code)</Label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input className="pl-10" placeholder="Search product name or code" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <div className="max-h-56 overflow-auto rounded border p-2 space-y-1 bg-white">
              {filteredProducts.slice(0, 50).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className="w-full text-left px-2 py-1 rounded hover:bg-slate-100"
                  onClick={() => addItem(p)}
                >
                  <div className="flex justify-between text-sm">
                    <span>{p.name}</span>
                    <span className="text-slate-500">{p.product_code || p.unit}</span>
                  </div>
                </button>
              ))}
              {filteredProducts.length === 0 && <p className="text-sm text-slate-500 px-2">No matches</p>}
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
                <Card key={item.temp_id} className="border border-slate-200">
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-semibold">{item.product_name}</p>
                        <p className="text-sm text-slate-500">{item.product_code || item.unit}</p>
                      </div>
                      <Button variant="ghost" size="sm" onClick={() => removeItem(item.temp_id)}>
                        Remove
                      </Button>
                    </div>
                    <div className="grid gap-3 md:grid-cols-2">
                      <div className="space-y-2">
                        <Label>Qty Given</Label>
                        <Input
                          type="number"
                          step="0.01"
                          min="0"
                          value={item.qty_given}
                          onChange={(e) => updateItem(item.temp_id, { qty_given: e.target.value })}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Unit Price (₹)</Label>
                        <Input
                          type="number"
                          step="0.01"
                          min="0"
                          value={item.unit_price}
                          onChange={(e) => updateItem(item.temp_id, { unit_price: e.target.value })}
                        />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>

          <div className="flex justify-end">
            <Button onClick={handleSave} disabled={isSaving}>
              {isSaving ? "Saving..." : "Save Dispatch"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
