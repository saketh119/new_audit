"use client"

import { useState } from "react"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Search, CheckCircle, XCircle, AlertCircle, Package } from "lucide-react"
import type { ExpiredDamagedStock } from "@/lib/types"
import { formatINR } from "@/lib/currency"

interface ExpiredDamagedTableProps {
  data: (ExpiredDamagedStock & { products?: any })[]
  isManager: boolean
}

export function ExpiredDamagedTable({ data, isManager }: ExpiredDamagedTableProps) {
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState<"all" | "pending" | "approved" | "rejected">("all")

  const filtered = data.filter((item) => {
    const matchesSearch =
      item.products?.name.toLowerCase().includes(search.toLowerCase()) ||
      item.reason.toLowerCase().includes(search.toLowerCase())

    const matchesStatus = statusFilter === "all" || item.status === statusFilter

    return matchesSearch && matchesStatus
  })

  const getReasonBadge = (reason: string) => {
    const badges: any = {
      expired: <Badge className="bg-orange-500">Expired</Badge>,
      damaged: <Badge className="bg-yellow-600">Damaged</Badge>,
      theft: <Badge variant="destructive">Theft</Badge>,
      missing: <Badge className="bg-purple-600">Missing</Badge>,
    }
    return badges[reason] || <Badge>{reason}</Badge>
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "pending":
        return <Badge variant="secondary">Pending</Badge>
      case "approved":
        return <Badge className="bg-green-500">Approved</Badge>
      case "rejected":
        return <Badge variant="destructive">Rejected</Badge>
      default:
        return <Badge>{status}</Badge>
    }
  }

  const handleApprove = async (id: string) => {
    try {
      const response = await fetch(`/api/expired-damaged/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "approved" }),
      })
      if (response.ok) {
        window.location.reload()
      }
    } catch (error) {
      console.error("Failed to approve:", error)
    }
  }

  const handleReject = async (id: string) => {
    try {
      const response = await fetch(`/api/expired-damaged/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "rejected" }),
      })
      if (response.ok) {
        window.location.reload()
      }
    } catch (error) {
      console.error("Failed to reject:", error)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            placeholder="Search by product or reason..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>
        <div className="flex gap-2">
          {["all", "pending", "approved", "rejected"].map((filter) => (
            <button
              key={filter}
              onClick={() => setStatusFilter(filter as any)}
              className={`px-3 py-2 text-sm font-medium rounded-md transition-colors ${
                statusFilter === filter
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              {filter.charAt(0).toUpperCase() + filter.slice(1)}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-md border overflow-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Product</TableHead>
              <TableHead>Reason</TableHead>
              <TableHead className="text-right">Quantity</TableHead>
              <TableHead className="text-right">Loss Value</TableHead>
              <TableHead>Reported Date</TableHead>
              <TableHead>Status</TableHead>
              {isManager && <TableHead className="text-right">Actions</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={isManager ? 7 : 6} className="text-center text-slate-500 py-8">
                  No records found
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="font-medium">
                    <div className="flex items-center gap-2">
                      <Package className="h-4 w-4 text-slate-400" />
                      <div>
                        <div>{item.products?.name || "Unknown"}</div>
                        {item.products?.product_code && (
                          <div className="text-xs text-slate-500">{item.products.product_code}</div>
                        )}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>{getReasonBadge(item.reason)}</TableCell>
                  <TableCell className="text-right">{item.quantity.toFixed(2)}</TableCell>
                  <TableCell className="text-right text-red-600 font-semibold">
                    {formatINR(item.loss_value)}
                  </TableCell>
                  <TableCell>{new Date(item.reported_date).toLocaleDateString()}</TableCell>
                  <TableCell>{getStatusBadge(item.status)}</TableCell>
                  {isManager && (
                    <TableCell className="text-right">
                      {item.status === "pending" ? (
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-green-600 hover:text-green-700"
                            onClick={() => handleApprove(item.id)}
                          >
                            <CheckCircle className="h-4 w-4 mr-1" />
                            Approve
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-red-600 hover:text-red-700"
                            onClick={() => handleReject(item.id)}
                          >
                            <XCircle className="h-4 w-4 mr-1" />
                            Reject
                          </Button>
                        </div>
                      ) : (
                        <span className="text-sm text-slate-500">No action needed</span>
                      )}
                    </TableCell>
                  )}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <div className="text-sm text-slate-500">
        Showing {filtered.length} of {data.length} records
      </div>
    </div>
  )
}
