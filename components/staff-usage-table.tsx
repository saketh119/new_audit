"use client"

import React, { useState } from "react"
import { useRouter } from "next/navigation"
import type { StaffUsage } from "@/lib/types"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Input } from "@/components/ui/input"
import { Search, Check, X, Eye, Trash2, User, Phone, Calendar, Package } from "lucide-react"
import { format } from "date-fns"
import { supabase } from "@/lib/supabase/client"
import { formatINR } from "@/lib/currency"

interface StaffUsageTableProps {
  data: (StaffUsage & { products?: { id: string; name: string; category: string | null; unit: string } })[]
  currentUserId: string
  userRole: string
}

export function StaffUsageTable({ data, currentUserId, userRole }: StaffUsageTableProps) {
  const router = useRouter()
  const [search, setSearch] = useState("")
  const [loading, setLoading] = useState<string | null>(null)
  const [statusFilter, setStatusFilter] = useState<string>("all")
  const [expandedRow, setExpandedRow] = useState<string | null>(null)

  const filtered = data.filter((item) => {
    const matchesSearch =
      item.products?.name.toLowerCase().includes(search.toLowerCase()) ||
      item.purpose?.toLowerCase().includes(search.toLowerCase()) ||
      (item as any).staff_name?.toLowerCase().includes(search.toLowerCase())
    
    const matchesStatus = statusFilter === "all" || item.status === statusFilter
    
    return matchesSearch && matchesStatus
  })

  const getStatusColor = (status: string) => {
    switch (status) {
      case "pending":
        return "bg-yellow-100 text-yellow-800 border-yellow-300"
      case "approved":
        return "bg-green-100 text-green-800 border-green-300"
      case "rejected":
        return "bg-red-100 text-red-800 border-red-300"
      case "recovered":
        return "bg-blue-100 text-blue-800 border-blue-300"
      default:
        return "bg-gray-100 text-gray-800 border-gray-300"
    }
  }

  const getReasonLabel = (reason: string) => {
    const labels: Record<string, string> = {
      personal_use: "Personal Use",
      family_consumption: "Family Consumption",
      testing: "Testing",
      demonstration: "Demonstration",
      gift: "Gift/Complimentary",
      damaged_handling: "Damaged",
      other: "Other"
    }
    return labels[reason] || reason
  }

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this entry?")) return
    
    setLoading(id)
    try {
      const { error } = await supabase.from("staff_usage").delete().eq("id", id)
      if (error) throw error
      router.refresh()
    } catch (error) {
      console.error("Error deleting:", error)
    } finally {
      setLoading(null)
    }
  }

  const handleApproval = async (id: string, status: "approved" | "rejected") => {
    setLoading(id)

    try {
      const { error } = await supabase
        .from("staff_usage")
        .update({
          status,
          approved_by: currentUserId,
        })
        .eq("id", id)

      if (error) throw error

      router.refresh()
    } catch (error) {
      console.error("Error updating status:", error)
    } finally {
      setLoading(null)
    }
  }

  const canApprove = userRole === "admin" || userRole === "manager"

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            placeholder="Search by product or staff..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>
        
        <div className="flex gap-2">
          <Button
            variant={statusFilter === "all" ? "default" : "outline"}
            onClick={() => setStatusFilter("all")}
            className="min-w-[80px]"
          >
            All
          </Button>
          <Button
            variant={statusFilter === "pending" ? "default" : "outline"}
            onClick={() => setStatusFilter("pending")}
            className="min-w-[100px]"
          >
            Pending
          </Button>
          <Button
            variant={statusFilter === "approved" ? "default" : "outline"}
            onClick={() => setStatusFilter("approved")}
            className="min-w-[100px]"
          >
            Approved
          </Button>
          <Button
            variant={statusFilter === "rejected" ? "default" : "outline"}
            onClick={() => setStatusFilter("rejected")}
            className="min-w-[100px]"
          >
            Rejected
          </Button>
        </div>
      </div>

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow className="bg-slate-50">
              <TableHead>Staff Details</TableHead>
              <TableHead>Product</TableHead>
              <TableHead>Quantity</TableHead>
              <TableHead>Value</TableHead>
              <TableHead>Reason</TableHead>
              <TableHead>Usage Date</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center py-8 text-slate-500">
                  No staff usage records found
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((item: any) => (
                <React.Fragment key={item.id}>
                  <TableRow className="hover:bg-slate-50">
                    <TableCell>
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <User className="h-4 w-4 text-slate-400" />
                          <span className="font-medium">{item.staff_name || "N/A"}</span>
                        </div>
                        {item.employee_id && (
                          <p className="text-xs text-slate-500">ID: {item.employee_id}</p>
                        )}
                        {item.mobile && (
                          <div className="flex items-center gap-1 text-xs text-slate-500">
                            <Phone className="h-3 w-3" />
                            {item.mobile}
                          </div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div>
                        <p className="font-medium">{item.products?.name}</p>
                        <p className="text-sm text-slate-500">{item.products?.category}</p>
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="font-semibold">{item.quantity_used || item.quantity}</span>
                      <span className="text-slate-500 ml-1">{item.products?.unit}</span>
                    </TableCell>
                    <TableCell>
                      <div className="space-y-0.5">
                        <p className="font-semibold text-purple-900">
                          {formatINR(item.total_value || 0)}
                        </p>
                        <p className="text-xs text-slate-500">
                          @{formatINR(item.unit_price || 0)}
                        </p>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-xs">
                        {getReasonLabel(item.reason || item.purpose || "N/A")}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1 text-sm">
                        <Calendar className="h-3 w-3 text-slate-400" />
                        {format(new Date(item.usage_date), "MMM dd, yyyy")}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge className={getStatusColor(item.status)} variant="secondary">
                        {item.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setExpandedRow(expandedRow === item.id ? null : item.id)}
                          className="h-8 w-8 p-0"
                          title="View Details"
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                        {canApprove && item.status === "pending" && (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleApproval(item.id, "approved")}
                              disabled={loading === item.id}
                              className="gap-2 border-green-200 text-green-700 hover:bg-green-50 hover:text-green-800 hover:border-green-300"
                            >
                              <Check className="h-4 w-4" />
                              Approve
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleApproval(item.id, "rejected")}
                              disabled={loading === item.id}
                              className="gap-2 border-red-200 text-red-700 hover:bg-red-50 hover:text-red-800 hover:border-red-300"
                            >
                              <X className="h-4 w-4" />
                              Reject
                            </Button>
                          </>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                  {expandedRow === item.id && (
                    <TableRow className="bg-slate-50">
                      <TableCell colSpan={8}>
                        <div className="p-4 space-y-3">
                          <h4 className="font-semibold text-sm text-slate-900">Additional Details</h4>
                          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                            <div>
                              <p className="text-slate-500">Recovery Method</p>
                              <p className="font-medium">{item.recovery_method?.replace("_", " ") || "N/A"}</p>
                            </div>
                            <div>
                              <p className="text-slate-500">Unit Price (DP)</p>
                              <p className="font-medium">{formatINR(item.unit_price || 0)}</p>
                            </div>
                            <div>
                              <p className="text-slate-500">Created</p>
                              <p className="font-medium">{format(new Date(item.created_at), "MMM dd, yyyy HH:mm")}</p>
                            </div>
                            {item.approved_at && (
                              <div>
                                <p className="text-slate-500">Approved</p>
                                <p className="font-medium">{format(new Date(item.approved_at), "MMM dd, yyyy HH:mm")}</p>
                              </div>
                            )}
                          </div>
                          {item.notes && (
                            <div>
                              <p className="text-slate-500 text-sm">Notes</p>
                              <p className="text-sm bg-white p-2 rounded border">{item.notes}</p>
                            </div>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                </React.Fragment>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
