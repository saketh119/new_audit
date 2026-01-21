"use client"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { formatINR } from "@/lib/currency"
import { Eye } from "lucide-react"

interface StaffUsageDetailsModalProps {
  staffUsageId: string
  isOpen: boolean
  onClose: () => void
  staffUsageData?: any
}

export function StaffUsageDetailsModal({
  staffUsageId,
  isOpen,
  onClose,
  staffUsageData,
}: StaffUsageDetailsModalProps) {
  const staffName = staffUsageData?.staff_name || "N/A"
  const usageDate = staffUsageData?.usage_date || new Date()
  const products = Array.isArray(staffUsageData?.products) ? staffUsageData.products : [staffUsageData?.products].filter(Boolean)
  const totalBillAmount = staffUsageData?.total_value || 0
  const advanceAmount = staffUsageData?.advance_amount || 0
  const totalReturnValue = staffUsageData?.total_return_value || 0
  const finalBillAmount = staffUsageData?.final_bill_amount || 0
  const totalPaidAmount = staffUsageData?.total_paid_amount || 0
  const remainingDue = staffUsageData?.remaining_due || 0
  const paymentStatus = staffUsageData?.payment_status || "pending"
  const returnStatus = staffUsageData?.return_status || "none"
  const paymentHistory = staffUsageData?.payment_history || []
  const returnHistory = staffUsageData?.returned_items || []

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Eye className="h-5 w-5 text-blue-600" />
            Staff Usage Details
          </DialogTitle>
          <DialogDescription>Complete view of staff usage, returns, and payments</DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {/* Staff Information */}
          <div className="grid grid-cols-2 gap-4 p-4 bg-slate-50 rounded-md border">
            <div>
              <p className="text-xs text-slate-600 mb-1">Staff Name</p>
              <p className="text-sm font-semibold text-slate-900">{staffName}</p>
            </div>
            <div>
              <p className="text-xs text-slate-600 mb-1">Usage Date</p>
              <p className="text-sm font-semibold text-slate-900">{new Date(usageDate).toLocaleDateString()}</p>
            </div>
            <div>
              <p className="text-xs text-slate-600 mb-1">Reference ID</p>
              <p className="text-xs font-mono text-slate-600">{staffUsageId.slice(0, 8)}</p>
            </div>
            <div>
              <p className="text-xs text-slate-600 mb-1">Status</p>
              <Badge className="text-xs mt-1">{staffUsageData?.status || "N/A"}</Badge>
            </div>
          </div>

          <Separator />

          {/* Products Section */}
          <div>
            <h4 className="font-semibold text-slate-900 mb-3">Products Taken</h4>
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {products && products.length > 0 ? (
                products.map((product: any, idx: number) => (
                  <div key={idx} className="flex items-center justify-between p-3 border rounded-md bg-slate-50">
                    <div>
                      <p className="text-sm font-medium text-slate-900">{product.name || "Product"}</p>
                      <p className="text-xs text-slate-500">{staffUsageData?.quantity || 1} × {formatINR(staffUsageData?.unit_price || 0)}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold text-slate-900">{formatINR(staffUsageData?.total_value || 0)}</p>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center text-xs text-slate-500 p-4 border rounded-md bg-slate-50">No products recorded</div>
              )}
            </div>
          </div>

          <Separator />

          {/* Financial Summary */}
          <div className="space-y-3">
            <h4 className="font-semibold text-slate-900">Financial Summary</h4>
            <div className="grid gap-3">
              <div className="flex items-center justify-between p-3 border rounded-md bg-white">
                <span className="text-sm text-slate-600">Original Bill Amount</span>
                <span className="font-semibold text-slate-900">{formatINR(totalBillAmount)}</span>
              </div>
              {totalReturnValue > 0 && (
                <div className="flex items-center justify-between p-3 border rounded-md bg-orange-50">
                  <span className="text-sm text-slate-600">Less: Returned Items</span>
                  <span className="font-semibold text-orange-600">-{formatINR(totalReturnValue)}</span>
                </div>
              )}
              {advanceAmount > 0 && (
                <div className="flex items-center justify-between p-3 border rounded-md bg-blue-50">
                  <span className="text-sm text-slate-600">Less: Advance Paid</span>
                  <span className="font-semibold text-blue-600">-{formatINR(advanceAmount)}</span>
                </div>
              )}
              <div className="flex items-center justify-between p-4 border-2 border-slate-300 rounded-md bg-slate-100 font-semibold">
                <span className="text-slate-900">Final Bill Amount</span>
                <span className="text-lg text-slate-900">{formatINR(finalBillAmount)}</span>
              </div>
            </div>
          </div>

          {/* Returns Section */}
          {returnHistory && returnHistory.length > 0 && (
            <>
              <Separator />
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h4 className="font-semibold text-slate-900">Returns</h4>
                  <Badge variant="outline" className="bg-orange-100 text-orange-800">
                    {returnStatus === "full_return" ? "Full Return" : "Partial Return"}
                  </Badge>
                </div>
                <div className="space-y-2 max-h-40 overflow-y-auto">
                  {returnHistory.map((ret: any, idx: number) => (
                    <div key={idx} className="flex items-center justify-between p-3 border rounded-md bg-orange-50">
                      <div>
                        <p className="text-sm font-medium text-slate-900">{ret.product_name}</p>
                        <p className="text-xs text-slate-500">
                          Returned: {ret.quantity_returned} on {new Date(ret.return_date).toLocaleDateString()}
                        </p>
                      </div>
                      <p className="text-sm font-semibold text-orange-600">{formatINR(ret.return_value)}</p>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* Payments Section */}
          <Separator />
          <div>
            <div className="flex items-center justify-between mb-3">
              <h4 className="font-semibold text-slate-900">Payments Received</h4>
              <Badge variant="outline" className={paymentStatus === "completed" ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"}>
                {paymentStatus === "completed" ? "Paid" : paymentStatus === "partial" ? "Partial" : "Pending"}
              </Badge>
            </div>

            {paymentHistory && paymentHistory.length > 0 ? (
              <div className="space-y-2 max-h-40 overflow-y-auto mb-3">
                {paymentHistory.map((payment: any, idx: number) => (
                  <div key={idx} className="flex items-center justify-between p-3 border rounded-md bg-green-50">
                    <div>
                      <p className="text-sm font-medium text-slate-900">{formatINR(payment.amount_paid)}</p>
                      <p className="text-xs text-slate-500">
                        {new Date(payment.payment_date).toLocaleDateString()} • {payment.payment_mode}
                        {payment.reference_number && ` • Ref: ${payment.reference_number}`}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-3 text-center text-xs text-slate-500 border rounded-md bg-slate-50 mb-3">
                No payments recorded yet
              </div>
            )}

            <div className="grid grid-cols-2 gap-4 p-4 bg-slate-50 rounded-md border">
              <div>
                <p className="text-xs text-slate-600 mb-1">Total Paid</p>
                <p className="text-lg font-bold text-slate-900">{formatINR(totalPaidAmount)}</p>
              </div>
              <div>
                <p className="text-xs text-slate-600 mb-1">Remaining Due</p>
                <p className={`text-lg font-bold ${remainingDue > 0 ? "text-amber-600" : "text-green-600"}`}>
                  {formatINR(remainingDue)}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2 mt-6">
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
