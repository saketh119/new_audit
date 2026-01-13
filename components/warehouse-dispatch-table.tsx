"use client"

import { useState, useMemo } from "react"
import { useRouter } from "next/navigation"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Search, Edit, CheckCircle, X } from "lucide-react"
import type { WarehouseDispatch, WarehouseDispatchItem } from "@/lib/types"
import { format } from "date-fns"
import { toast } from "sonner"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"

interface Props {
  data: (WarehouseDispatch & { warehouse_dispatch_items?: (WarehouseDispatchItem & { products?: { name: string; product_code?: string | null; unit?: string | null } })[] })[]
}

export function WarehouseDispatchTable({ data }: Props) {
  const router = useRouter()
  const [search, setSearch] = useState("")
  const [loadingId, setLoadingId] = useState<string | null>(null)
  const [editingDispatch, setEditingDispatch] = useState<string | null>(null)
  const [editReturns, setEditReturns] = useState<Record<string, number>>({})
  const [paymentDialog, setPaymentDialog] = useState<string | null>(null)
  const [paymentAmount, setPaymentAmount] = useState("")

  const filtered = useMemo(() => {
    const term = search.toLowerCase()
    return data.filter((row) => {
      const matchHeader = (row.warehouse_name || "").toLowerCase().includes(term)
      const matchItem = (row.warehouse_dispatch_items || []).some((i) =>
        (i.products?.name || "").toLowerCase().includes(term) || (i.products?.product_code || "").toLowerCase().includes(term)
      )
      return matchHeader || matchItem
    })
  }, [data, search])

  const openEditReturns = (dispatch: any) => {
    setEditingDispatch(dispatch.id)
    const returns: Record<string, number> = {}
    ;(dispatch.warehouse_dispatch_items || []).forEach((item: any) => {
      returns[item.id] = Number(item.qty_returned || 0)
    })
    setEditReturns(returns)
  }

  const saveReturns = async () => {
    if (!editingDispatch) return
    setLoadingId(editingDispatch)
    try {
      const dispatch = data.find((d) => d.id === editingDispatch)
      if (!dispatch) throw new Error("Dispatch not found")

      const items = (dispatch.warehouse_dispatch_items || []).map((item) => ({
        id: item.id,
        qty_returned: editReturns[item.id] ?? item.qty_returned ?? 0,
      }))

      const res = await fetch("/api/warehouse-dispatch", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dispatch_id: editingDispatch, items }),
      })
      if (!res.ok) {
        const body = await res.json()
        throw new Error(body.error || "Failed to update")
      }
      toast.success("Returns updated")
      setEditingDispatch(null)
      window.location.reload()
    } catch (e: any) {
      toast.error(e.message || "Failed")
    } finally {
      setLoadingId(null)
    }
  }

  const markAllReturned = async (dispatchId: string) => {
    setLoadingId(dispatchId)
    try {
      const res = await fetch("/api/warehouse-dispatch", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dispatch_id: dispatchId, mark_all_returned: true }),
      })
      if (!res.ok) {
        const body = await res.json()
        throw new Error(body.error || "Failed to mark returned")
      }
      toast.success("All products marked returned")
      window.location.reload()
    } catch (e: any) {
      toast.error(e.message || "Failed")
    } finally {
      setLoadingId(null)
    }
  }

  const calculateBillAmount = (dispatch: any) => {
    let total = 0
    ;(dispatch.warehouse_dispatch_items || []).forEach((item: any) => {
      const qtySold = Number(item.qty_given) - Number(item.qty_returned || 0)
      const amount = qtySold * Number(item.unit_price || 0)
      total += amount
    })
    return total
  }

  const handleAddPayment = async (dispatchId: string) => {
    if (!paymentAmount || Number(paymentAmount) <= 0) {
      toast.error("Enter a valid payment amount")
      return
    }

    setLoadingId(dispatchId)
    try {
      console.log('Adding payment:', { dispatch_id: dispatchId, add_payment: Number(paymentAmount) })
      
      const res = await fetch("/api/warehouse-dispatch", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          dispatch_id: dispatchId, 
          add_payment: Number(paymentAmount) 
        }),
      })
      
      console.log('Payment response status:', res.status)
      
      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        console.error('Payment error response:', body)
        throw new Error(body.error || `Failed to add payment (${res.status})`)
      }
      
      const result = await res.json()
      console.log('Payment saved successfully:', result)
      
      toast.success("Payment recorded successfully!")
      setPaymentDialog(null)
      setPaymentAmount("")
      
      // Force page reload to get updated data
      setTimeout(() => {
        window.location.reload()
      }, 500)
    } catch (e: any) {
      console.error('Payment error:', e)
      toast.error(e.message || "Failed to record payment")
    } finally {
      setLoadingId(null)
    }
  }

  const handleMarkCompleted = async (dispatchId: string) => {
    if (!confirm("Mark this order as completed?")) return

    setLoadingId(dispatchId)
    try {
      const res = await fetch("/api/warehouse-dispatch", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          dispatch_id: dispatchId, 
          mark_completed: true 
        }),
      })
      if (!res.ok) {
        const body = await res.json()
        throw new Error(body.error || "Failed to mark completed")
      }
      toast.success("Order marked as completed")
      router.refresh()
    } catch (e: any) {
      toast.error(e.message || "Failed")
    } finally {
      setLoadingId(null)
    }
  }

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <Input className="pl-10" placeholder="Search warehouse or product..." value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Customer/Order</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Items</TableHead>
              <TableHead className="text-right">Bill Amount</TableHead>
              <TableHead className="text-right">Amount Paid</TableHead>
              <TableHead className="text-right">Due Amount</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center py-8 text-slate-500">No records</TableCell>
              </TableRow>
            ) : (
              filtered.map((row) => (
                <TableRow key={row.id} className="align-top">
                  <TableCell>
                    <div className="font-semibold">{row.warehouse_name || "Order"}</div>
                    <div className="text-sm text-slate-500">ID: {row.id.slice(0, 8)}</div>
                  </TableCell>
                  <TableCell>{row.dispatch_date ? format(new Date(row.dispatch_date), "MMM dd, yyyy") : ""}</TableCell>
                  <TableCell>
                    <Badge variant={row.status === "all_returned" ? "default" : "secondary"}>{row.status}</Badge>
                  </TableCell>
                  <TableCell className="space-y-2">
                    {(row.warehouse_dispatch_items || []).map((item) => {
                      const qtySold = Number(item.qty_given) - Number(item.qty_returned || 0)
                      const itemAmount = qtySold * Number(item.unit_price || 0)
                      return (
                        <div key={item.id} className="border rounded p-2 space-y-1 bg-slate-50">
                          <div className="flex justify-between text-sm">
                            <span className="font-semibold">{item.products?.name}</span>
                            <span className="text-slate-500">{item.products?.product_code || item.products?.unit}</span>
                          </div>
                          <div className="grid grid-cols-2 gap-2 text-xs text-slate-600">
                            <span>Given: {item.qty_given}</span>
                            <span>Returned: {item.qty_returned || 0}</span>
                            <span>Sold: {qtySold}</span>
                            <span>Unit: ₹{Number(item.unit_price || 0).toFixed(2)}</span>
                          </div>
                          <div className="text-xs font-semibold text-green-700">
                            Item Total: ₹{itemAmount.toFixed(2)}
                          </div>
                        </div>
                      )
                    })}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="font-bold text-lg text-green-700">
                      ₹{calculateBillAmount(row).toFixed(2)}
                    </div>
                    <div className="text-xs text-slate-500">
                      Total for sold items
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="font-semibold text-blue-700">
                      ₹{(Number(row.amount_paid || 0)).toFixed(2)}
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="font-semibold text-orange-700">
                      ₹{(calculateBillAmount(row) - Number(row.amount_paid || 0)).toFixed(2)}
                    </div>
                  </TableCell>
                  <TableCell className="text-right space-y-2">
                    {/* Edit Returns Dialog */}
                    <Dialog open={editingDispatch === row.id} onOpenChange={(open: boolean) => {
                      if (open) {
                        openEditReturns(row)
                      } else {
                        setEditingDispatch(null)
                      }
                    }}>
                      <DialogTrigger asChild>
                        <Button
                          size="sm"
                          variant="outline"
                          className="w-full flex items-center justify-center gap-1"
                          onClick={() => openEditReturns(row)}
                          disabled={loadingId === row.id}
                        >
                          <Edit className="h-4 w-4" /> Edit Returns
                        </Button>
                      </DialogTrigger>
                      <DialogContent className="max-w-2xl max-h-[80vh] overflow-auto">
                        <DialogHeader>
                          <DialogTitle>Edit Returned Quantities</DialogTitle>
                          <DialogDescription>
                            Update the quantities returned by warehouse for each product
                          </DialogDescription>
                        </DialogHeader>
                        <div className="space-y-4 py-4">
                          {(row.warehouse_dispatch_items || []).map((item) => (
                            <div key={item.id} className="border rounded p-3 space-y-2">
                              <div>
                                <p className="font-semibold">{item.products?.name}</p>
                                <p className="text-sm text-slate-500">{item.products?.product_code || item.products?.unit}</p>
                              </div>
                              <div className="grid grid-cols-2 gap-4">
                                <div>
                                  <Label className="text-xs">Qty Given</Label>
                                  <div className="text-sm font-semibold">{item.qty_given}</div>
                                </div>
                                <div className="space-y-1">
                                  <Label className="text-xs" htmlFor={`return-${item.id}`}>Qty Returned</Label>
                                  <Input
                                    id={`return-${item.id}`}
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    max={item.qty_given}
                                    value={editReturns[item.id] ?? item.qty_returned ?? 0}
                                    onChange={(e) => setEditReturns((prev) => ({ ...prev, [item.id]: Number(e.target.value) }))}
                                  />
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                        <div className="flex justify-end gap-2">
                          <Button variant="outline" onClick={() => setEditingDispatch(null)}>
                            <X className="h-4 w-4 mr-1" /> Cancel
                          </Button>
                          <Button onClick={saveReturns} disabled={loadingId === row.id}>
                            <CheckCircle className="h-4 w-4 mr-1" /> {loadingId === row.id ? "Saving..." : "Save Returns"}
                          </Button>
                        </div>
                      </DialogContent>
                    </Dialog>

                    {/* Payment Dialog */}
                    <Dialog open={paymentDialog === row.id} onOpenChange={(open: boolean) => {
                      if (open) {
                        setPaymentDialog(row.id)
                      } else {
                        setPaymentDialog(null)
                        setPaymentAmount("")
                      }
                    }}>
                      <DialogTrigger asChild>
                        <Button
                          size="sm"
                          variant="outline"
                          className="w-full flex items-center justify-center gap-1 text-blue-600"
                          disabled={loadingId === row.id}
                          onClick={() => setPaymentDialog(row.id)}
                        >
                          💰 Add Payment
                        </Button>
                      </DialogTrigger>
                      <DialogContent className="max-w-sm">
                        <DialogHeader>
                          <DialogTitle>Record Payment</DialogTitle>
                          <DialogDescription>
                            Due: ₹{(calculateBillAmount(row) - Number(row.amount_paid || 0)).toFixed(2)}
                          </DialogDescription>
                        </DialogHeader>
                        <div className="space-y-4 py-4">
                          <div className="space-y-2">
                            <Label htmlFor="payment-amount">Payment Amount</Label>
                            <Input
                              id="payment-amount"
                              type="number"
                              step="0.01"
                              min="0"
                              placeholder="Enter amount"
                              value={paymentAmount}
                              onChange={(e) => setPaymentAmount(e.target.value)}
                              autoFocus
                            />
                          </div>
                        </div>
                        <div className="flex justify-end gap-2">
                          <Button variant="outline" onClick={() => {
                            setPaymentDialog(null)
                            setPaymentAmount("")
                          }}>
                            Cancel
                          </Button>
                          <Button 
                            onClick={() => handleAddPayment(row.id)} 
                            disabled={loadingId === row.id}
                          >
                            {loadingId === row.id ? "Recording..." : "Record Payment"}
                          </Button>
                        </div>
                      </DialogContent>
                    </Dialog>

                    {/* Mark Completed Button */}
                    <Button
                      size="sm"
                      className="w-full flex items-center justify-center gap-1 bg-green-600 hover:bg-green-700"
                      disabled={loadingId === row.id || calculateBillAmount(row) - Number(row.amount_paid || 0) > 0}
                      onClick={() => handleMarkCompleted(row.id)}
                      title={calculateBillAmount(row) - Number(row.amount_paid || 0) > 0 ? "Pay full amount first" : "Mark as completed"}
                    >
                      <CheckCircle className="h-4 w-4" /> Complete Order
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
