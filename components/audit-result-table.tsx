"use client"

import { useState } from "react"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Search, TrendingDown, TrendingUp, Minus } from "lucide-react"
import type { AuditResult } from "@/lib/types"
import { formatINR } from "@/lib/currency"

interface AuditResultTableProps {
  data: AuditResult[]
}

export function AuditResultTable({ data }: AuditResultTableProps) {
  const [search, setSearch] = useState("")
  const [varianceFilter, setVarianceFilter] = useState<"all" | "shortage" | "excess" | "match">("all")

  const filtered = data.filter((item) => {
    const matchesSearch =
      item.product_name.toLowerCase().includes(search.toLowerCase()) ||
      item.product_code?.toLowerCase().includes(search.toLowerCase()) ||
      item.category?.toLowerCase().includes(search.toLowerCase())

    const matchesVariance = varianceFilter === "all" || item.variance_type === varianceFilter

    return matchesSearch && matchesVariance
  })

  const getVarianceBadge = (type: string) => {
    switch (type) {
      case "shortage":
        return (
          <Badge variant="destructive" className="gap-1">
            <TrendingDown className="h-3 w-3" />
            Shortage
          </Badge>
        )
      case "excess":
        return (
          <Badge variant="default" className="gap-1 bg-blue-500">
            <TrendingUp className="h-3 w-3" />
            Excess
          </Badge>
        )
      case "match":
        return (
          <Badge variant="default" className="gap-1 bg-green-500">
            <Minus className="h-3 w-3" />
            Match
          </Badge>
        )
      default:
        return null
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            placeholder="Search by product name, code, or category..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>
        <div className="flex gap-2">
          {["all", "shortage", "excess", "match"].map((filter) => (
            <button
              key={filter}
              onClick={() => setVarianceFilter(filter as any)}
              className={`px-3 py-2 text-sm font-medium rounded-md transition-colors ${
                varianceFilter === filter
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              {filter.charAt(0).toUpperCase() + filter.slice(1)}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-md border max-h-[320px] overflow-x-scroll overflow-y-scroll w-full">
        <div style={{ minWidth: '1800px' }}>
          <Table className="overflow-visible">
            <TableHeader>
            <TableRow>
              <TableHead>Product</TableHead>
              <TableHead>Category</TableHead>
              <TableHead className="text-right">System Qty</TableHead>
              <TableHead className="text-right">Physical Qty</TableHead>
              <TableHead className="text-right">Unbilled</TableHead>
              <TableHead className="text-right">Staff Usage</TableHead>
              <TableHead className="text-right">Warehouse Due</TableHead>
              <TableHead className="text-right">Variance Qty</TableHead>
              <TableHead className="text-right">Variance Value</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={10} className="text-center text-slate-500 py-8">
                  No results found
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((item) => (
                <TableRow key={item.product_id}>
                  <TableCell className="font-medium">
                    <div>{item.product_name}</div>
                    {item.product_code && (
                      <div className="text-xs text-slate-500">{item.product_code}</div>
                    )}
                  </TableCell>
                  <TableCell>{item.category || "-"}</TableCell>
                  <TableCell className="text-right">{item.system_qty.toFixed(2)}</TableCell>
                  <TableCell className="text-right">{item.total_physical_qty.toFixed(2)}</TableCell>
                  <TableCell className="text-right text-blue-600">
                    {item.unbilled_qty.toFixed(2)}
                  </TableCell>
                  <TableCell className="text-right text-purple-600">
                    {item.staff_usage_qty.toFixed(2)}
                  </TableCell>
                  <TableCell className="text-right text-orange-600">
                    {item.warehouse_due_qty.toFixed(2)}
                  </TableCell>
                  <TableCell
                    className={`text-right font-semibold ${
                      item.variance_type === "shortage"
                        ? "text-red-600"
                        : item.variance_type === "excess"
                        ? "text-blue-600"
                        : "text-green-600"
                    }`}
                  >
                    {item.variance_qty.toFixed(2)}
                  </TableCell>
                  <TableCell
                    className={`text-right font-semibold ${
                      item.variance_type === "shortage"
                        ? "text-red-600"
                        : item.variance_type === "excess"
                        ? "text-blue-600"
                        : "text-green-600"
                    }`}
                  >
                    {formatINR(Math.abs(item.variance_value))}
                  </TableCell>
                  <TableCell>{getVarianceBadge(item.variance_type)}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
        </div>
      </div>

      <div className="text-sm text-slate-500">
        Showing {filtered.length} of {data.length} products
      </div>
    </div>
  )
}
