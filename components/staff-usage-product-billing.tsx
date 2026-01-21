"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Check, Undo2, Package } from "lucide-react"
import { formatINR } from "@/lib/currency"
import type { ProductBillingStatus } from "@/lib/types"

interface ProductBillingActionsProps {
  products: ProductBillingStatus[]
  onUpdate: (updatedProducts: ProductBillingStatus[]) => void
  readOnly?: boolean
}

export function StaffUsageProductBilling({
  products,
  onUpdate,
  readOnly = false,
}: ProductBillingActionsProps) {
  const [productDetails, setProductDetails] = useState<ProductBillingStatus[]>(products)

  const handleMarkAsBilled = (productId: string) => {
    const updated = productDetails.map(p => {
      if (p.product_id === productId) {
        const quantityToBill = p.quantity_taken - p.quantity_returned - p.quantity_billed
        return {
          ...p,
          quantity_billed: p.quantity_billed + quantityToBill,
          billed_amount: (p.quantity_billed + quantityToBill) * p.unit_price,
          status: p.quantity_returned > 0 ? "partial" as const : "billed" as const,
          billed_date: new Date().toISOString(),
        }
      }
      return p
    })
    setProductDetails(updated)
    onUpdate(updated)
  }

  const handlePartialBilling = (productId: string, quantity: number) => {
    const updated = productDetails.map(p => {
      if (p.product_id === productId) {
        const maxBillable = p.quantity_taken - p.quantity_returned - p.quantity_billed
        const billedQty = Math.min(Math.max(0, quantity), maxBillable)
        const totalBilled = p.quantity_billed + billedQty
        
        return {
          ...p,
          quantity_billed: totalBilled,
          billed_amount: totalBilled * p.unit_price,
          status: totalBilled === p.quantity_taken 
            ? "billed" as const 
            : totalBilled > 0 
            ? "partial" as const 
            : "pending" as const,
          billed_date: billedQty > 0 ? new Date().toISOString() : p.billed_date,
        }
      }
      return p
    })
    setProductDetails(updated)
    onUpdate(updated)
  }

  const handleMarkAsReturned = (productId: string) => {
    const updated = productDetails.map(p => {
      if (p.product_id === productId) {
        const quantityToReturn = p.quantity_taken - p.quantity_billed - p.quantity_returned
        return {
          ...p,
          quantity_returned: p.quantity_returned + quantityToReturn,
          returned_value: (p.quantity_returned + quantityToReturn) * p.unit_price,
          status: p.quantity_billed > 0 ? "partial" as const : "returned" as const,
          return_date: new Date().toISOString(),
        }
      }
      return p
    })
    setProductDetails(updated)
    onUpdate(updated)
  }

  const handlePartialReturn = (productId: string, quantity: number) => {
    const updated = productDetails.map(p => {
      if (p.product_id === productId) {
        const maxReturnable = p.quantity_taken - p.quantity_billed - p.quantity_returned
        const returnedQty = Math.min(Math.max(0, quantity), maxReturnable)
        const totalReturned = p.quantity_returned + returnedQty
        
        return {
          ...p,
          quantity_returned: totalReturned,
          returned_value: totalReturned * p.unit_price,
          status: totalReturned === p.quantity_taken 
            ? "returned" as const
            : totalReturned > 0 || p.quantity_billed > 0 
            ? "partial" as const 
            : "pending" as const,
          return_date: returnedQty > 0 ? new Date().toISOString() : p.return_date,
        }
      }
      return p
    })
    setProductDetails(updated)
    onUpdate(updated)
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "billed":
        return <Badge className="bg-green-100 text-green-800 border-green-300">Billed</Badge>
      case "returned":
        return <Badge className="bg-blue-100 text-blue-800 border-blue-300">Returned</Badge>
      case "partial":
        return <Badge className="bg-yellow-100 text-yellow-800 border-yellow-300">Partial</Badge>
      case "pending":
      default:
        return <Badge className="bg-gray-100 text-gray-800 border-gray-300">Pending</Badge>
    }
  }

  const calculateTotals = () => {
    return productDetails.reduce(
      (acc, p) => ({
        totalValue: acc.totalValue + p.quantity_taken * p.unit_price,
        billedAmount: acc.billedAmount + p.billed_amount,
        returnedValue: acc.returnedValue + p.returned_value,
        pendingAmount: acc.pendingAmount + ((p.quantity_taken - p.quantity_billed - p.quantity_returned) * p.unit_price),
      }),
      { totalValue: 0, billedAmount: 0, returnedValue: 0, pendingAmount: 0 }
    )
  }

  const totals = calculateTotals()

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 mb-3">
        <Package className="h-5 w-5 text-slate-600" />
        <h3 className="text-sm font-semibold text-slate-900">Product Billing Details</h3>
      </div>

      <div className="border rounded-lg overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-slate-50">
              <TableHead className="font-semibold">Product</TableHead>
              <TableHead className="text-center font-semibold">Taken</TableHead>
              <TableHead className="text-center font-semibold">Billed</TableHead>
              <TableHead className="text-center font-semibold">Returned</TableHead>
              <TableHead className="text-center font-semibold">Pending</TableHead>
              <TableHead className="text-right font-semibold">Unit Price</TableHead>
              <TableHead className="text-center font-semibold">Status</TableHead>
              {!readOnly && <TableHead className="text-center font-semibold">Actions</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {productDetails.map((product) => {
              const pendingQty = product.quantity_taken - product.quantity_billed - product.quantity_returned
              const canBill = pendingQty > 0
              const canReturn = pendingQty > 0

              return (
                <TableRow key={product.product_id}>
                  <TableCell className="font-medium">
                    {product.product_name}
                  </TableCell>
                  <TableCell className="text-center">{product.quantity_taken}</TableCell>
                  <TableCell className="text-center">
                    <span className="font-semibold text-green-700">{product.quantity_billed}</span>
                  </TableCell>
                  <TableCell className="text-center">
                    <span className="font-semibold text-blue-700">{product.quantity_returned}</span>
                  </TableCell>
                  <TableCell className="text-center">
                    <span className={pendingQty > 0 ? "font-semibold text-yellow-700" : "text-gray-500"}>
                      {pendingQty}
                    </span>
                  </TableCell>
                  <TableCell className="text-right">{formatINR(product.unit_price)}</TableCell>
                  <TableCell className="text-center">{getStatusBadge(product.status)}</TableCell>
                  {!readOnly && (
                    <TableCell>
                      <div className="flex items-center justify-center gap-1">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleMarkAsBilled(product.product_id)}
                          disabled={!canBill}
                          className="h-7 px-2 text-xs"
                        >
                          <Check className="h-3 w-3 mr-1" />
                          Bill
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleMarkAsReturned(product.product_id)}
                          disabled={!canReturn}
                          className="h-7 px-2 text-xs"
                        >
                          <Undo2 className="h-3 w-3 mr-1" />
                          Return
                        </Button>
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </div>

      {/* Summary Totals */}
      <div className="grid grid-cols-4 gap-3 p-4 bg-slate-50 rounded-lg border">
        <div>
          <div className="text-xs text-slate-600 mb-1">Total Value</div>
          <div className="text-sm font-bold text-slate-900">{formatINR(totals.totalValue)}</div>
        </div>
        <div>
          <div className="text-xs text-slate-600 mb-1">Billed Amount</div>
          <div className="text-sm font-bold text-green-700">{formatINR(totals.billedAmount)}</div>
        </div>
        <div>
          <div className="text-xs text-slate-600 mb-1">Returned Value</div>
          <div className="text-sm font-bold text-blue-700">{formatINR(totals.returnedValue)}</div>
        </div>
        <div>
          <div className="text-xs text-slate-600 mb-1">Pending Amount</div>
          <div className="text-sm font-bold text-yellow-700">{formatINR(totals.pendingAmount)}</div>
        </div>
      </div>
    </div>
  )
}
