"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Search, User, Wallet, TrendingUp, TrendingDown, Calendar, Package } from "lucide-react"
import { formatINR } from "@/lib/currency"
import { format } from "date-fns"
import { toast } from "sonner"

interface StaffUsageHistoryProps {
  onClose?: () => void
}

export function StaffUsageHistoryView({ onClose }: StaffUsageHistoryProps) {
  const [searchTerm, setSearchTerm] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [historyData, setHistoryData] = useState<any>(null)

  const handleSearch = async () => {
    if (!searchTerm.trim()) {
      toast.error("Please enter a staff name to search")
      return
    }

    setIsLoading(true)
    try {
      const response = await fetch(
        `/api/staff-usage/history?staffName=${encodeURIComponent(searchTerm)}`
      )

      if (!response.ok) {
        throw new Error("Failed to fetch staff usage history")
      }

      const data = await response.json()
      setHistoryData(data)
    } catch (error: any) {
      toast.error(error.message || "Failed to load history")
      setHistoryData(null)
    } finally {
      setIsLoading(false)
    }
  }

  const getBillingStatusBadge = (status: string) => {
    switch (status) {
      case "BILLED":
        return <Badge className="bg-green-100 text-green-800 border-green-300">Billed</Badge>
      case "PENDING":
        return <Badge className="bg-yellow-100 text-yellow-800 border-yellow-300">Pending</Badge>
      case "PARTIAL_BILLED":
        return <Badge className="bg-orange-100 text-orange-800 border-orange-300">Partial Billed</Badge>
      case "RETURN":
        return <Badge className="bg-blue-100 text-blue-800 border-blue-300">Returned</Badge>
      default:
        return <Badge className="bg-gray-100 text-gray-800 border-gray-300">Unknown</Badge>
    }
  }

  return (
    <div className="space-y-6">
      {/* Search Section */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Search className="h-5 w-5" />
            Staff Usage History Search
          </CardTitle>
          <CardDescription>
            Search for staff member to view complete usage history and billing status
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2">
            <Input
              placeholder="Enter staff name..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSearch()}
              className="flex-1"
            />
            <Button onClick={handleSearch} disabled={isLoading}>
              {isLoading ? "Searching..." : "Search"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Results Section */}
      {historyData && (
        <>
          {/* Staff Summary */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <User className="h-5 w-5" />
                {historyData.staff_name}
              </CardTitle>
              {historyData.staff_mobile && (
                <CardDescription>Mobile: {historyData.staff_mobile}</CardDescription>
              )}
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="p-3 bg-slate-50 rounded-lg">
                  <div className="text-xs text-slate-600 mb-1">Total Records</div>
                  <div className="text-xl font-bold text-slate-900">{historyData.total_records}</div>
                </div>
                <div className="p-3 bg-blue-50 rounded-lg">
                  <div className="text-xs text-blue-600 mb-1">Total Usage Value</div>
                  <div className="text-xl font-bold text-blue-900">
                    {formatINR(historyData.summary.total_usage_value)}
                  </div>
                </div>
                <div className="p-3 bg-green-50 rounded-lg">
                  <div className="text-xs text-green-600 mb-1">Billed Amount</div>
                  <div className="text-xl font-bold text-green-900">
                    {formatINR(historyData.summary.total_billed_amount)}
                  </div>
                </div>
                <div className="p-3 bg-yellow-50 rounded-lg">
                  <div className="text-xs text-yellow-600 mb-1">Pending Amount</div>
                  <div className="text-xl font-bold text-yellow-900">
                    {formatINR(historyData.summary.total_pending_amount)}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Financial Summary */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Wallet className="h-5 w-5" />
                Financial Summary
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="flex justify-between items-center p-3 bg-slate-50 rounded">
                  <span className="text-sm font-medium text-slate-700">Total Advance Received (Till Date)</span>
                  <span className="text-lg font-bold text-purple-700">
                    {formatINR(historyData.summary.total_advance_received)}
                  </span>
                </div>
                <div className="flex justify-between items-center p-3 bg-slate-50 rounded">
                  <span className="text-sm font-medium text-slate-700">Total Returned Value</span>
                  <span className="text-lg font-bold text-blue-700">
                    {formatINR(historyData.summary.total_returned_value)}
                  </span>
                </div>
                <div className="h-px bg-slate-200 my-2" />
                <div
                  className={`flex justify-between items-center p-4 rounded-lg ${
                    historyData.summary.final_balance > 0
                      ? "bg-red-50 border border-red-200"
                      : historyData.summary.final_balance < 0
                      ? "bg-green-50 border border-green-200"
                      : "bg-gray-50 border border-gray-200"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    {historyData.summary.final_balance > 0 ? (
                      <TrendingUp className="h-5 w-5 text-red-600" />
                    ) : historyData.summary.final_balance < 0 ? (
                      <TrendingDown className="h-5 w-5 text-green-600" />
                    ) : (
                      <Package className="h-5 w-5 text-gray-600" />
                    )}
                    <span className="text-sm font-semibold">
                      {historyData.summary.balance_type === "due_from_staff"
                        ? "Amount Due from Staff"
                        : historyData.summary.balance_type === "refund_to_staff"
                        ? "Refundable to Staff"
                        : "Settled"}
                    </span>
                  </div>
                  <span
                    className={`text-2xl font-bold ${
                      historyData.summary.final_balance > 0
                        ? "text-red-700"
                        : historyData.summary.final_balance < 0
                        ? "text-green-700"
                        : "text-gray-700"
                    }`}
                  >
                    {formatINR(Math.abs(historyData.summary.final_balance))}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Status Breakdown */}
          <Card>
            <CardHeader>
              <CardTitle>Status Breakdown</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-4 gap-3">
                <div className="text-center p-3 bg-green-50 rounded-lg border border-green-200">
                  <div className="text-2xl font-bold text-green-700">
                    {historyData.status_breakdown.BILLED}
                  </div>
                  <div className="text-xs text-green-600 mt-1">Billed</div>
                </div>
                <div className="text-center p-3 bg-yellow-50 rounded-lg border border-yellow-200">
                  <div className="text-2xl font-bold text-yellow-700">
                    {historyData.status_breakdown.PENDING}
                  </div>
                  <div className="text-xs text-yellow-600 mt-1">Pending</div>
                </div>
                <div className="text-center p-3 bg-orange-50 rounded-lg border border-orange-200">
                  <div className="text-2xl font-bold text-orange-700">
                    {historyData.status_breakdown.PARTIAL_BILLED}
                  </div>
                  <div className="text-xs text-orange-600 mt-1">Partial</div>
                </div>
                <div className="text-center p-3 bg-blue-50 rounded-lg border border-blue-200">
                  <div className="text-2xl font-bold text-blue-700">
                    {historyData.status_breakdown.RETURN}
                  </div>
                  <div className="text-xs text-blue-600 mt-1">Returned</div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Usage History Table */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Calendar className="h-5 w-5" />
                Complete Usage History
              </CardTitle>
              <CardDescription>Read-only view of all transactions</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="border rounded-lg overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-slate-50">
                      <TableHead>Date</TableHead>
                      <TableHead>Product</TableHead>
                      <TableHead className="text-center">Quantity</TableHead>
                      <TableHead className="text-right">Unit Price</TableHead>
                      <TableHead className="text-right">Total Value</TableHead>
                      <TableHead className="text-center">Status</TableHead>
                      <TableHead>Invoice</TableHead>
                      <TableHead className="text-right">Advance</TableHead>
                      <TableHead className="text-right">Remaining</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {historyData.usage_history.map((record: any) => (
                      <TableRow key={record.id}>
                        <TableCell className="font-medium">
                          {format(new Date(record.stock_taken_date || record.usage_date), "dd MMM yyyy")}
                        </TableCell>
                        <TableCell>{record.product_name}</TableCell>
                        <TableCell className="text-center">{record.quantity}</TableCell>
                        <TableCell className="text-right">{formatINR(record.unit_price)}</TableCell>
                        <TableCell className="text-right font-semibold">
                          {formatINR(record.total_value)}
                        </TableCell>
                        <TableCell className="text-center">
                          {getBillingStatusBadge(record.billing_status)}
                        </TableCell>
                        <TableCell className="text-sm text-slate-600">
                          {record.invoice_number || "-"}
                        </TableCell>
                        <TableCell className="text-right text-purple-700">
                          {record.advance_amount ? formatINR(record.advance_amount) : "-"}
                        </TableCell>
                        <TableCell className="text-right text-yellow-700 font-semibold">
                          {record.remaining_due ? formatINR(record.remaining_due) : "-"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </>
      )}

      {historyData && historyData.total_records === 0 && (
        <Card>
          <CardContent className="py-8 text-center text-slate-600">
            No usage records found for "{searchTerm}"
          </CardContent>
        </Card>
      )}
    </div>
  )
}
