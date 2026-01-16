"use client"

import { useState, useMemo } from "react"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { TrendingUp, TrendingDown, Calendar, X } from "lucide-react"
import { formatINR } from "@/lib/currency"

interface Product {
  id: string
  name: string
  category: string
  unit: string
  product_code: string
}

interface Adjustment {
  id: string
  adjustment_date: string
  invoice_number: string
  product_id: string
  adjustment_type: "increase" | "decrease"
  quantity_adjusted: number
  adjustment_value: number
  reference_type: string
  status: string
  products: Product
}

interface DynamicAdjustmentsTableProps {
  adjustments: Adjustment[]
}

export function DynamicAdjustmentsTable({ adjustments }: DynamicAdjustmentsTableProps) {
  const [searchTerm, setSearchTerm] = useState("")
  const [dateRangeStart, setDateRangeStart] = useState("")
  const [dateRangeEnd, setDateRangeEnd] = useState("")
  const [filterType, setFilterType] = useState<"all" | "increase" | "decrease">("all")

  // Filter and search
  const filteredAdjustments = useMemo(() => {
    return adjustments.filter((adj) => {
      // Search filter
      const matchesSearch =
        adj.invoice_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
        adj.products.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        adj.products.product_code?.toLowerCase().includes(searchTerm.toLowerCase())

      // Type filter
      const matchesType = filterType === "all" || adj.adjustment_type === filterType

      // Date range filter
      let matchesDateRange = true
      if (dateRangeStart || dateRangeEnd) {
        const adjDate = new Date(adj.adjustment_date).getTime()
        if (dateRangeStart) {
          const startDate = new Date(dateRangeStart).getTime()
          if (adjDate < startDate) matchesDateRange = false
        }
        if (dateRangeEnd) {
          const endDate = new Date(dateRangeEnd).getTime()
          // Add 1 day to include the entire end date
          if (adjDate > endDate + 86400000) matchesDateRange = false
        }
      }

      return matchesSearch && matchesType && matchesDateRange
    })
  }, [adjustments, searchTerm, filterType, dateRangeStart, dateRangeEnd])

  const handleClearFilters = () => {
    setSearchTerm("")
    setDateRangeStart("")
    setDateRangeEnd("")
    setFilterType("all")
  }

  const hasActiveFilters = searchTerm || dateRangeStart || dateRangeEnd || filterType !== "all"

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end">
        <div className="flex-1 space-y-2">
          <label className="text-sm font-medium text-slate-600">Search</label>
          <Input
            placeholder="Invoice #, product name or code..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="h-10"
          />
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium text-slate-600">From Date</label>
          <Input
            type="date"
            value={dateRangeStart}
            onChange={(e) => setDateRangeStart(e.target.value)}
            className="h-10"
          />
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium text-slate-600">To Date</label>
          <Input
            type="date"
            value={dateRangeEnd}
            onChange={(e) => setDateRangeEnd(e.target.value)}
            className="h-10"
          />
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium text-slate-600">Type</label>
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value as any)}
            className="h-10 px-3 border border-slate-200 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">All Types</option>
            <option value="increase">Increase</option>
            <option value="decrease">Decrease</option>
          </select>
        </div>

        {hasActiveFilters && (
          <Button
            variant="outline"
            size="sm"
            onClick={handleClearFilters}
            className="h-10"
          >
            <X className="h-4 w-4 mr-1" />
            Clear
          </Button>
        )}
      </div>

      {/* Results info */}
      <div className="text-sm text-slate-600">
        Showing {filteredAdjustments.length} of {adjustments.length} records
        {dateRangeStart || dateRangeEnd ? (
          <span className="ml-2 inline-flex items-center gap-1 text-slate-500">
            <Calendar className="h-3 w-3" />
            {dateRangeStart && `From ${new Date(dateRangeStart).toLocaleDateString()}`}
            {dateRangeStart && dateRangeEnd && " to "}
            {dateRangeEnd && `${new Date(dateRangeEnd).toLocaleDateString()}`}
          </span>
        ) : null}
      </div>

      {/* Table */}
      {filteredAdjustments.length === 0 ? (
        <div className="text-center py-12 border border-dashed rounded-lg">
          <Calendar className="mx-auto h-12 w-12 text-slate-400" />
          <p className="mt-4 text-slate-600">No adjustments found for the selected filters</p>
        </div>
      ) : (
        <div className="max-h-[320px] overflow-x-scroll overflow-y-scroll w-full rounded-lg border">
          <div style={{ minWidth: '1800px' }}>
            <table className="enterprise-table w-full overflow-visible">
            <thead className="bg-slate-50 border-b">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium text-slate-600 uppercase">Date</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-slate-600 uppercase">Invoice #</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-slate-600 uppercase">Product</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-slate-600 uppercase">Warehouse</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-slate-600 uppercase">Type</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-slate-600 uppercase">Quantity</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-slate-600 uppercase">Value</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-slate-600 uppercase">Reference</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-slate-600 uppercase">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredAdjustments.map((adj) => (
                <tr key={adj.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 text-sm">
                    {new Date(adj.adjustment_date).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3 text-sm font-medium text-blue-900">
                    {adj.invoice_number}
                  </td>
                  <td className="px-4 py-3">
                    <div>
                      <p className="text-sm font-medium text-slate-900">{adj.products?.name}</p>
                      <p className="text-xs text-slate-500">{adj.products?.product_code}</p>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-sm text-slate-600">
                    {(adj as any).warehouse_name || "-"}
                  </td>
                  <td className="px-4 py-3">
                    {adj.adjustment_type === "increase" ? (
                      <Badge variant="outline" className="bg-green-100 text-green-800 border-green-300">
                        <TrendingUp className="h-3 w-3 mr-1" />
                        Increase
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="bg-red-50 text-red-700 border-red-200">
                        <TrendingDown className="h-3 w-3 mr-1" />
                        Decrease
                      </Badge>
                    )}
                  </td>
                  <td className="px-4 py-3 text-sm font-normal">
                    {adj.adjustment_type === "increase" ? "+" : "-"}
                    {adj.quantity_adjusted} {adj.products?.unit}
                  </td>
                  <td className="px-4 py-3 text-sm font-medium">
                    <span className={adj.adjustment_type === "increase" ? "text-emerald-600" : "text-red-600"}>
                      {adj.adjustment_type === "increase" ? "+" : "-"}
                      {formatINR(adj.adjustment_value)}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">
                    {adj.reference_type?.replace(/_/g, " ") || "N/A"}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200">
                      {adj.status}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </div>
      )}
    </div>
  )
}
