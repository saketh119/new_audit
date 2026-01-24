"use client"

import React, { useState, useMemo, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import type { StaffUsage } from "@/lib/types"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Input } from "@/components/ui/input"
import { Search, Check, X, Eye, Trash2, User, Phone, Calendar, Package, ChevronDown, ChevronRight } from "lucide-react"
import { IndianRupee } from "@/components/ui/rupee-icon"
import { format } from "date-fns"
import { supabase } from "@/lib/supabase/client"
import { formatINR } from "@/lib/currency"
import { StaffUsageReturnModal } from "./staff-usage-return-modal"
import { StaffUsagePaymentModal } from "./staff-usage-payment-modal"
import { StaffUsageDetailsModal } from "./staff-usage-details-modal"
import { StaffUsageBillingModal } from "./staff-usage-billing-modal"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

interface StaffUsageItem {
  id: string
  staff_name: string
  employee_id?: string
  mobile?: string
  usage_date: string
  products?: { id: string; name: string; category: string | null; unit: string }
  product_id?: string
  product_name?: string
  quantity_used?: number
  quantity?: number
  unit_price?: number
  total_value?: number
  reason?: string
  purpose?: string
  status: string
  salary_deduction_status?: string
  invoice_number?: string
  return_status?: string
  remaining_due?: number
  recovery_method?: string
  notes?: string
  created_at: string
  approved_at?: string
  approved_by?: string
  billing_status?: "BILLED" | "PENDING" | "PARTIAL_BILLED" | "RETURN"
  billed_date?: string
  stock_taken_date?: string
  billing_method?: string
  total_paid_amount?: number
  total_billed_amount?: number
  total_returned_value?: number
  total_return_value?: number
  advance_amount?: number
}

interface GroupedStaffUsage {
  groupId: string
  staff_name: string
  employee_id?: string
  mobile?: string
  usage_date: string
  status: string
  items: StaffUsageItem[]
  total_quantity: number
  total_value: number
  created_at: string
}

interface Props {
  data: StaffUsageItem[]
  currentUserId: string
  userRole: string
}

export function StaffUsageComprehensiveTable({ data, currentUserId, userRole }: Props) {
  const router = useRouter()
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set())
  const [loading, setLoading] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  // Modal states
  const [returnModal, setReturnModal] = useState<{ isOpen: boolean; staffUsageId: string | null }>({ isOpen: false, staffUsageId: null })
  const [paymentModal, setPaymentModal] = useState<{ isOpen: boolean; staffUsageId: string | null }>({ isOpen: false, staffUsageId: null })
  const [detailsModal, setDetailsModal] = useState<{ isOpen: boolean; staffUsageId: string | null }>({ isOpen: false, staffUsageId: null })
  const [billingModal, setBillingModal] = useState<{ isOpen: boolean; staffUsageId: string | null }>({ isOpen: false, staffUsageId: null })

  // Centralized financial computation for a group's items
  const computeFinancials = (items: StaffUsageItem[]) => {
    const activeItems = (items || []).filter((item) => item.return_status !== "full_return")

    // Row-level fields: Sum these up
    const totalValue = activeItems.reduce((sum, item) => sum + (item.total_value || 0), 0)

    // Group-level fields: These are shared across all rows in the group
    // We take from the first item to avoid double-counting during aggregation
    const firstItem = activeItems[0] || items[0] || {}
    const totalReturnValue = firstItem.total_returned_value || firstItem.total_return_value || 0
    const totalAdvance = firstItem.advance_amount || 0
    const totalPaid = firstItem.total_paid_amount || 0
    const totalBilled = firstItem.total_billed_amount || 0

    // Final Bill is what NEEDS to be paid (Total - Returns - Advance)
    const finalBillAmount = Math.max(0, totalValue - totalAdvance - totalReturnValue)
    // Remaining Due is what is NOT yet handled (Final Bill - Paid - Billed)
    const remainingDue = Math.max(0, finalBillAmount - totalPaid - totalBilled)

    return {
      activeItems,
      totalValue,
      totalReturnValue,
      totalAdvance,
      totalPaid,
      totalBilled,
      finalBillAmount,
      remainingDue
    }
  }

  // Group records by staff + usage_date
  const groupedData = useMemo(() => {
    const groups: Record<string, GroupedStaffUsage> = {}

    data.forEach(item => {
      // Include recovery_method in key so different recovery options are kept separate
      const recoveryMethod = item.recovery_method || 'none'
      const groupKey = `${item.staff_name}|${item.usage_date}|${recoveryMethod}`
      if (!groups[groupKey]) {
        groups[groupKey] = {
          groupId: groupKey,
          staff_name: item.staff_name,
          employee_id: item.employee_id,
          mobile: item.mobile,
          usage_date: item.usage_date,
          status: item.status,
          items: [],
          total_quantity: 0,
          total_value: 0,
          created_at: item.created_at,
        }
      }
      groups[groupKey].items.push(item)
      groups[groupKey].total_quantity += (item.quantity_used || item.quantity || 0)
      // Only add to total_value if item is not fully returned
      if ((item as any).return_status !== "full_return") {
        groups[groupKey].total_value += (item.total_value || 0)
      }
    })

    return Object.values(groups)
  }, [data])

  // Filter grouped data
  const filteredData = useMemo(() => {
    const term = search.toLowerCase()
    return groupedData.filter(group => {
      const matchesSearch =
        (group.staff_name?.toLowerCase() || "").includes(term) ||
        (group.employee_id?.toLowerCase() || "").includes(term) ||
        (group.mobile?.includes(search) || false)

      const matchesStatus = statusFilter === "all" || group.status === statusFilter

      return matchesSearch && matchesStatus
    })
  }, [groupedData, search, statusFilter])

  // Toggle row expansion
  const toggleRowExpansion = (id: string) => {
    setExpandedRows(prev => {
      const newSet = new Set(prev)
      if (newSet.has(id)) {
        newSet.delete(id)
      } else {
        newSet.add(id)
      }
      return newSet
    })
  }

  // Calculate summary stats
  const stats = useMemo(() => {
    return {
      totalRecords: filteredData.length,
      totalQuantity: filteredData.reduce((sum, r) => sum + r.total_quantity, 0),
      totalValue: filteredData.reduce((sum, r) => sum + r.total_value, 0),
      pendingCount: filteredData.filter(r => r.status === "pending").length,
      approvedCount: filteredData.filter(r => r.status === "approved").length,
    }
  }, [filteredData])

  const getStatusColor = (status: string) => {
    switch (status) {
      case "pending":
        return "bg-yellow-100 text-yellow-800 border-yellow-300"
      case "approved":
        return "bg-green-100 text-green-800 border-green-300"
      case "rejected":
      case "cancelled":
        return "bg-red-100 text-red-800 border-red-300"
      case "recovered":
        return "bg-blue-100 text-blue-800 border-blue-300"
      case "returned":
        return "bg-orange-100 text-orange-800 border-orange-300"
      default:
        return "bg-gray-100 text-gray-800 border-gray-300"
    }
  }

  const getBillingStatusColor = (billingStatus?: string) => {
    switch (billingStatus) {
      case "BILLED":
        return "bg-green-100 text-green-800 border-green-300"
      case "PENDING":
        return "bg-yellow-100 text-yellow-800 border-yellow-300"
      case "PARTIAL_BILLED":
        return "bg-orange-100 text-orange-800 border-orange-300"
      case "RETURN":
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

  const handleDelete = async (ids: string | string[]) => {
    if (!confirm("Delete this entry?")) return

    const idArray = Array.isArray(ids) ? ids : [ids]
    setLoading(idArray[0])
    try {
      const results = await Promise.all(
        idArray.map(id => supabase.from("staff_usage").delete().eq("id", id))
      )
      const hasError = results.some(r => r.error)
      if (hasError) throw new Error("Failed to delete")
      router.refresh()
    } catch (error) {
      console.error("Error deleting:", error)
    } finally {
      setLoading(null)
    }
  }

  const handleApproval = async (ids: string[], status: "approved" | "rejected") => {
    setLoading(ids[0])
    try {
      const results = await Promise.all(
        ids.map(id =>
          supabase.from("staff_usage").update({
            status,
            approved_by: currentUserId,
            approved_at: new Date().toISOString(),
          }).eq("id", id)
        )
      )

      // Check for errors
      const hasError = results.some(result => result.error)
      if (hasError) {
        const errorMsg = results.find(r => r.error)?.error?.message || "Failed to update status"
        throw new Error(errorMsg)
      }

      // Show success toast
      if (status === "rejected") {
        toast.success("Record rejected successfully")
      } else {
        toast.success("Record approved successfully")
      }

      // Small delay to ensure DB commits, then refresh
      setTimeout(() => {
        router.refresh()
      }, 300)
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : "Failed to update status"
      console.error("Error updating status:", error)
      toast.error(errorMsg)
    } finally {
      setLoading(null)
    }
  }

  const canApprove = userRole === "admin" || userRole === "manager"

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Total Forms</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{stats.totalRecords}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Total Quantity</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-blue-600">{stats.totalQuantity.toFixed(2)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Total Value</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-purple-600">{formatINR(stats.totalValue)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Pending</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-amber-600">{stats.pendingCount}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Approved</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-green-600">{stats.approvedCount}</p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            placeholder="Search by staff name or ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>

        <div className="flex gap-2">
          <Button
            variant={statusFilter === "all" ? "default" : "outline"}
            onClick={() => setStatusFilter("all")}
          >
            All
          </Button>
          <Button
            variant={statusFilter === "pending" ? "default" : "outline"}
            onClick={() => setStatusFilter("pending")}
          >
            Pending
          </Button>
          <Button
            variant={statusFilter === "approved" ? "default" : "outline"}
            onClick={() => setStatusFilter("approved")}
          >
            Approved
          </Button>
          <Button
            variant={statusFilter === "rejected" ? "default" : "outline"}
            onClick={() => setStatusFilter("rejected")}
          >
            Rejected
          </Button>
        </div>
      </div>

      {/* Table */}
      <div className="border rounded-lg overflow-auto max-h-[600px] w-full">
        <Table className="relative">
          <TableHeader className="sticky top-0 z-10 bg-white">
            <TableRow className="bg-slate-50">
              <TableHead className="w-10 sticky top-0 bg-slate-50"></TableHead>
              <TableHead className="sticky top-0 bg-slate-50 w-[180px]">Staff Details</TableHead>
              <TableHead className="sticky top-0 bg-slate-50 w-[130px]">Date</TableHead>
              <TableHead className="sticky top-0 bg-slate-50 w-[100px]">Recovery</TableHead>
              <TableHead className="text-right sticky top-0 bg-slate-50 w-[90px]">Quantity</TableHead>
              <TableHead className="text-right sticky top-0 bg-slate-50 w-[110px]">Value</TableHead>
              <TableHead className="sticky top-0 bg-slate-50 w-[100px]">Approval</TableHead>
              <TableHead className="sticky top-0 bg-slate-50 w-[120px]">Billing Status</TableHead>
              <TableHead className="text-right sticky top-0 bg-slate-50">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredData.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} className="text-center py-8 text-slate-500">
                  No records found
                </TableCell>
              </TableRow>
            ) : (
              filteredData.map((group) => (
                <React.Fragment key={group.groupId}>
                  <TableRow className="hover:bg-slate-50">
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 w-8 p-0"
                        onClick={() => toggleRowExpansion(group.groupId)}
                      >
                        {expandedRows.has(group.groupId) ? (
                          <ChevronDown className="h-4 w-4" />
                        ) : (
                          <ChevronRight className="h-4 w-4" />
                        )}
                      </Button>
                    </TableCell>
                    <TableCell>
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <User className="h-4 w-4 text-slate-400" />
                          <span className="font-medium">{group.staff_name}</span>
                        </div>
                        {group.employee_id && (
                          <p className="text-xs text-slate-500">ID: {group.employee_id}</p>
                        )}
                        {group.mobile && (
                          <div className="flex items-center gap-1 text-xs text-slate-500">
                            <Phone className="h-3 w-3" />
                            {group.mobile}
                          </div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1 text-sm">
                        <Calendar className="h-3 w-3 text-slate-400" />
                        {format(new Date(group.usage_date), "MMM dd, yyyy")}
                      </div>
                    </TableCell>
                    <TableCell>
                      {(() => {
                        const method = group.items[0]?.recovery_method
                        if (!method) return <span className="text-xs text-slate-400">Not set</span>
                        const colors: Record<string, string> = {
                          salary_deduction: "bg-orange-100 text-orange-700 border-orange-200",
                          billed: "bg-blue-100 text-blue-700 border-blue-200",
                          approved_consumption: "bg-green-100 text-green-700 border-green-200",
                        }
                        const labels: Record<string, string> = {
                          salary_deduction: "Salary Deduction",
                          billed: "Billed",
                          approved_consumption: "Approved",
                        }
                        return (
                          <Badge variant="outline" className={`text-xs ${colors[method] || ''}`}>
                            {labels[method] || method}
                          </Badge>
                        )
                      })()}
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      {group.total_quantity.toFixed(2)}
                    </TableCell>
                    <TableCell className="text-right">
                      <div>
                        <div className="font-medium">{formatINR(group.total_value)}</div>
                        {(() => {
                          const f = computeFinancials(group.items)
                          // Debug breakdown for validation
                          console.debug("StaffUsage Group Financials", {
                            staff: group.staff_name,
                            date: group.usage_date,
                            totalValue: f.totalValue,
                            totalAdvance: f.totalAdvance,
                            totalReturnValue: f.totalReturnValue,
                            totalPaid: f.totalPaid,
                            finalBillAmount: f.finalBillAmount,
                            remainingDue: f.remainingDue,
                          })
                          if (f.remainingDue > 0) {
                            return (
                              <div className="text-xs text-amber-600 font-medium mt-0.5" title={`Val: ${formatINR(f.totalValue)} • Adv: ${formatINR(f.totalAdvance)} • Ret: ${formatINR(f.totalReturnValue)} • Paid: ${formatINR(f.totalPaid)} • Final: ${formatINR(f.finalBillAmount)} • Due: ${formatINR(f.remainingDue)}`}>
                                Due: {formatINR(f.remainingDue)}
                              </div>
                            )
                          }
                          return null
                        })()}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge className={getStatusColor(group.items.some(i => (i as any).return_status === "full_return") ? "returned" : group.status)} variant="secondary">
                        {group.items.some(i => (i as any).return_status === "full_return") ? "returned" : group.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {group.items[0].billing_status ? (
                        <Badge className={getBillingStatusColor(group.items[0].billing_status)} variant="secondary">
                          {group.items[0].billing_status.replace(/_/g, " ")}
                        </Badge>
                      ) : (
                        <Badge className="bg-gray-100 text-gray-600 border-gray-300" variant="secondary">
                          PENDING
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex gap-1 justify-end items-center">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setDetailsModal({ isOpen: true, staffUsageId: group.items[0].id })}
                          className="h-7 w-7 p-0"
                          title="View Details"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </Button>

                        {group.status === "rejected" ? (
                          <span className="text-xs text-slate-500 px-2">Rejected</span>
                        ) : group.items.some(i => (i as any).billing_status === "BILLED") ? (
                          <Badge className={(group.items[0] as any).billing_method === "deducted" ? "bg-green-600" : "bg-blue-600"}>
                            {(group.items[0] as any).billing_method === "deducted" ? "Deducted from Salary" : "Paid (Billed)"}
                          </Badge>
                        ) : (
                          <>
                            {group.status === "pending" && canApprove && (
                              <>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleApproval(group.items.map(i => i.id), "approved")}
                                  disabled={loading === group.items[0].id}
                                  className="h-7 w-7 p-0 border-green-200 text-green-700 hover:bg-green-50"
                                  title="Approve"
                                >
                                  <Check className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleApproval(group.items.map(i => i.id), "rejected")}
                                  disabled={loading === group.items[0].id}
                                  className="h-7 w-7 p-0 border-red-200 text-red-700 hover:bg-red-50"
                                  title="Reject"
                                >
                                  <X className="h-3.5 w-3.5" />
                                </Button>
                              </>
                            )}

                            {group.items.some(i => (i as any).remaining_due > 0) && group.items.every(i => (i as any).return_status !== "full_return") && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setPaymentModal({ isOpen: true, staffUsageId: group.items[0].id })}
                                className="h-7 px-2 text-xs border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                                title="Record payment"
                              >
                                <IndianRupee className="h-3 w-3 mr-1" style={{ transform: 'scaleX(-1)' }} />
                                Pay
                              </Button>
                            )}

                            {/* Show Mark Billed until ALL items are fully billed OR ALL items are fully returned */}
                            {group.status === "approved" &&
                              !group.items.every(i => (i as any).billing_status === "BILLED") &&
                              !group.items.every(i => (i as any).return_status === "full_return") && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => setBillingModal({ isOpen: true, staffUsageId: group.items[0].id })}
                                  className="h-7 px-2 text-xs border-purple-200 text-purple-700 hover:bg-purple-50"
                                  title="Mark as billed / Record return"
                                >
                                  Mark Billed
                                </Button>
                              )}
                          </>
                        )}

                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => handleDelete(group.items.map(i => i.id))}
                          disabled={loading === group.items[0].id}
                          className="h-7 w-7 p-0"
                          title="Delete"
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>

                  {/* Expanded Product Details */}
                  {expandedRows.has(group.groupId) && (
                    <TableRow className="bg-slate-50">
                      <TableCell colSpan={9}>
                        <div className="p-6">
                          <h4 className="font-semibold mb-4 flex items-center gap-2">
                            <Package className="h-4 w-4" />
                            Items ({group.items.length})
                          </h4>
                          <div className="space-y-3">
                            {group.items.map((item, idx) => {
                              const isReturned = (item as any).return_status === "full_return"
                              return (
                                <div
                                  key={idx}
                                  className={`p-3 border rounded-lg grid grid-cols-2 md:grid-cols-5 gap-4 ${isReturned ? "bg-orange-50 border-orange-200" : "bg-white"
                                    }`}
                                >
                                  <div>
                                    <p className="text-xs text-slate-600">Product</p>
                                    <div className="flex items-center gap-2">
                                      <p className="font-medium">{item.products?.name || item.product_name || "N/A"}</p>
                                      {isReturned && (
                                        <Badge variant="outline" className="text-xs bg-orange-100 text-orange-700 border-orange-300">
                                          Returned
                                        </Badge>
                                      )}
                                    </div>
                                    <p className="text-xs text-slate-500">{item.products?.category}</p>
                                  </div>
                                  <div>
                                    <p className="text-xs text-slate-600">Reason</p>
                                    <Badge variant="outline" className="text-xs">
                                      {getReasonLabel(item.reason || item.purpose || "N/A")}
                                    </Badge>
                                  </div>
                                  <div>
                                    <p className="text-xs text-slate-600">Quantity</p>
                                    <p className="font-medium">
                                      {(item.quantity_used || item.quantity || 0).toFixed(2)} {item.products?.unit}
                                    </p>
                                  </div>
                                  <div>
                                    <p className="text-xs text-slate-600">Unit Price</p>
                                    {isReturned ? (
                                      <p className="font-medium text-slate-400 line-through">{formatINR(item.unit_price || 0)}</p>
                                    ) : (
                                      <p className="font-medium">{formatINR(item.unit_price || 0)}</p>
                                    )}
                                  </div>
                                  <div>
                                    <p className="text-xs text-slate-600">Total Value</p>
                                    {isReturned ? (
                                      <p className="font-bold text-slate-400 line-through">
                                        {formatINR(item.total_value || 0)}
                                      </p>
                                    ) : (
                                      <p className="font-bold text-purple-600">
                                        {formatINR(item.total_value || 0)}
                                      </p>
                                    )}
                                  </div>
                                </div>
                              )
                            })}
                          </div>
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

      {/* Modals */}
      {returnModal.isOpen && returnModal.staffUsageId && (() => {
        const group = filteredData.find(g => g.items.some(i => i.id === returnModal.staffUsageId))
        const firstItem = group?.items[0]
        const groupItems = group?.items || []

        // Create a combined products array from all items
        const allProducts = groupItems.map((item: any) => ({
          id: item.id,
          name: item.products?.name || 'Unknown Product',
          unit: item.products?.unit || '',
          quantity: item.quantity_used || item.quantity || 0,
          unit_price: item.unit_price || 0,
          total_value: item.total_value || 0,
        }))

        const totalValue = groupItems.reduce((sum, item) => sum + ((item as any).total_value || 0), 0)
        const advanceAmount = (groupItems[0] as any)?.advance_amount || 0
        const totalPaidAmount = groupItems.reduce((sum, item) => sum + ((item as any).total_paid_amount || 0), 0)
        const finalBillAmount = totalValue - advanceAmount
        const remainingDue = Math.max(0, finalBillAmount - totalPaidAmount)

        return (
          <StaffUsageReturnModal
            staffUsageId={returnModal.staffUsageId}
            staffUsageIds={group?.items?.map(i => i.id)}
            isOpen={returnModal.isOpen}
            onClose={() => setReturnModal({ isOpen: false, staffUsageId: null })}
            staffUsageData={{
              ...firstItem,
              staff_name: group?.staff_name,
              products: allProducts,
              total_value: totalValue,
              advance_amount: advanceAmount,
              total_paid_amount: totalPaidAmount,
              final_bill_amount: finalBillAmount,
              remaining_due: remainingDue,
            } as any}
            onSuccess={() => {
              setReturnModal({ isOpen: false, staffUsageId: null })
              setTimeout(() => {
                startTransition(() => {
                  router.refresh()
                })
              }, 100)
            }}
          />
        )
      })()}

      {paymentModal.isOpen && paymentModal.staffUsageId && (() => {
        const group = filteredData.find(g => g.items.some(i => i.id === paymentModal.staffUsageId))
        const firstItem = group?.items[0]
        const f = computeFinancials(group?.items || [])

        return (
          <StaffUsagePaymentModal
            staffUsageId={paymentModal.staffUsageId}
            staffUsageIds={group?.items?.map(i => i.id)}
            isOpen={paymentModal.isOpen}
            onClose={() => setPaymentModal({ isOpen: false, staffUsageId: null })}
            staffUsageData={{
              ...firstItem,
              staff_name: group?.staff_name,
              total_value: f.totalValue,
              advance_amount: f.totalAdvance,
              total_return_value: f.totalReturnValue,
              total_paid_amount: f.totalPaid,
              final_bill_amount: f.finalBillAmount,
              remaining_due: f.remainingDue,
            } as any}
            onSuccess={() => {
              setPaymentModal({ isOpen: false, staffUsageId: null })
              setTimeout(() => {
                startTransition(() => {
                  router.refresh()
                })
              }, 100)
            }}
          />
        )
      })()}

      {detailsModal.isOpen && detailsModal.staffUsageId && (() => {
        const group = filteredData.find(g => g.items.some(i => i.id === detailsModal.staffUsageId))
        const firstItem = group?.items[0]
        const f = computeFinancials(group?.items || [])

        return (
          <StaffUsageDetailsModal
            staffUsageId={detailsModal.staffUsageId}
            isOpen={detailsModal.isOpen}
            onClose={() => setDetailsModal({ isOpen: false, staffUsageId: null })}
            staffUsageData={{
              ...firstItem,
              staff_name: group?.staff_name,
              total_value: f.totalValue,
              advance_amount: f.totalAdvance,
              total_return_value: f.totalReturnValue,
              total_paid_amount: f.totalPaid,
              final_bill_amount: f.finalBillAmount,
              remaining_due: f.remainingDue,
            } as any}
          />
        )
      })()}

      {billingModal.isOpen && billingModal.staffUsageId && (() => {
        const group = filteredData.find(g => g.items.some(i => i.id === billingModal.staffUsageId))
        const firstItem = group?.items[0]
        const f = computeFinancials(group?.items || [])

        // Transform items to match what billing modal expects
        const billingItems = (group?.items || []).map((item: any) => ({
          product_id: item.product_id || item.products?.id,
          product_name: item.products?.name || item.product_name || "Product",
          quantity: item.quantity_used || item.quantity || 0,
          quantity_billed: item.quantity_billed || 0,
          quantity_returned: item.quantity_returned || 0,
          unit_price: item.unit_price || 0,
          billed_amount: item.billed_amount || 0,
          returned_value: item.total_return_value || 0,
          billing_status: item.billing_status || "pending",
          products: item.products,
        }))

        return (
          <StaffUsageBillingModal
            staffUsageId={billingModal.staffUsageId}
            staffUsageIds={group?.items?.map(i => i.id)} // Pass all item IDs for batch update
            isOpen={billingModal.isOpen}
            onClose={() => setBillingModal({ isOpen: false, staffUsageId: null })}
            staffUsageData={{
              ...firstItem,
              staff_name: group?.staff_name,
              items: billingItems,
              total_quantity: group?.total_quantity,
              total_value: f.totalValue,
              advance_amount: f.totalAdvance,
              total_return_value: f.totalReturnValue,
              total_paid_amount: f.totalPaid,
              final_bill_amount: f.finalBillAmount,
              remaining_due: f.remainingDue,
            } as any}
            onSuccess={() => {
              setBillingModal({ isOpen: false, staffUsageId: null })
              setTimeout(() => {
                startTransition(() => {
                  router.refresh()
                })
              }, 100)
            }}
          />
        )
      })()}
    </div>
  )
}
