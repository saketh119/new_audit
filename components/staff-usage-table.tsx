"use client"

import React, { useState, useMemo } from "react"
import { useRouter } from "next/navigation"
import type { StaffUsage } from "@/lib/types"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Input } from "@/components/ui/input"
import { Search, Check, X, Eye, Trash2, User, Phone, Calendar, Package, Undo2, DollarSign, ChevronDown, ChevronRight } from "lucide-react"
import { format } from "date-fns"
import { supabase } from "@/lib/supabase/client"
import { formatINR } from "@/lib/currency"
import { StaffUsageReturnModal } from "./staff-usage-return-modal"
import { StaffUsagePaymentModal } from "./staff-usage-payment-modal"
import { StaffUsageDetailsModal } from "./staff-usage-details-modal"
import { StaffUsageBillingModal } from "./staff-usage-billing-modal"

interface StaffUsageTableProps {
  data: (StaffUsage & { products?: { id: string; name: string; category: string | null; unit: string } })[]
  currentUserId: string
  userRole: string
}

interface GroupedTransaction {
  reference_code: string
  staff_name: string
  employee_code: string | null
  phone_number: string | null
  designation: string | null
  usage_date: string
  reason: string
  recovery_method: string
  status: string
  total_bill_amount: number
  total_pv: number
  advance_amount: number
  remaining_due: number
  amount_paid: number
  last_payment_date: string | null
  items: (StaffUsage & { products?: { id: string; name: string; category: string | null; unit: string } })[]
  created_at: string
  notes: string | null
}

export function StaffUsageTable({ data, currentUserId, userRole }: StaffUsageTableProps) {
  const router = useRouter()
  const [search, setSearch] = useState("")
  const [loading, setLoading] = useState<string | null>(null)
  const [statusFilter, setStatusFilter] = useState<string>("all")
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set())
  
  // Modal states
  const [returnModal, setReturnModal] = useState<{ isOpen: boolean; staffUsageId: string | null }>({ isOpen: false, staffUsageId: null })
  const [paymentModal, setPaymentModal] = useState<{ isOpen: boolean; referenceCode: string | null }>({ isOpen: false, referenceCode: null })
  const [detailsModal, setDetailsModal] = useState<{ isOpen: boolean; referenceCode: string | null }>({ isOpen: false, referenceCode: null })
  const [billingModal, setBillingModal] = useState<{ isOpen: boolean; referenceCode: string | null }>({ isOpen: false, referenceCode: null })

  // Group records by reference_code
  const groupedTransactions = useMemo(() => {
    const groups = new Map<string, GroupedTransaction>()
    
    data.forEach((item: any) => {
      const refCode = item.reference_code || item.id // fallback to id for old records
      
      if (!groups.has(refCode)) {
        // For new records with staff_usage_products
        const hasProducts = item.staff_usage_products && item.staff_usage_products.length > 0
        
        groups.set(refCode, {
          reference_code: refCode,
          staff_name: item.staff_name,
          employee_code: item.employee_code || item.employee_id,
          phone_number: item.phone_number || item.mobile,
          designation: item.designation,
          usage_date: item.usage_date,
          reason: item.reason,
          recovery_method: item.recovery_method,
          status: item.status,
          total_bill_amount: item.total_bill_amount || item.total_value || 0,
          total_pv: item.total_pv || item.pv_value || 0,
          advance_amount: item.advance_amount || 0,
          remaining_due: item.remaining_due || (item.total_bill_amount - (item.advance_amount || 0) - (item.amount_paid || 0)),
          amount_paid: item.amount_paid || 0,
          last_payment_date: item.last_payment_date || null,
          items: hasProducts ? item.staff_usage_products.map((p: any) => ({
            ...item,
            id: p.id,
            products: {
              id: p.product_id,
              name: p.product_name,
              category: null,
              unit: null
            },
            quantity_used: p.quantity_used,
            unit_price: p.unit_price,
            total_value: p.total_value,
            pv_value: p.pv_value
          })) : [],
          created_at: item.created_at,
          notes: item.notes,
        })
      }
      
      // For legacy records with product_id directly in staff_usage table
      if (item.product_id && !item.staff_usage_products) {
        groups.get(refCode)!.items.push(item)
      }
    })
    
    return Array.from(groups.values()).sort((a, b) => 
      new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    )
  }, [data])

  const filtered = groupedTransactions.filter((transaction) => {
    const matchesSearch =
      transaction.staff_name?.toLowerCase().includes(search.toLowerCase()) ||
      transaction.items.some(item => 
        item.products?.name.toLowerCase().includes(search.toLowerCase())
      ) ||
      transaction.reference_code?.toLowerCase().includes(search.toLowerCase())
    
    const matchesStatus = statusFilter === "all" || transaction.status === statusFilter
    
    return matchesSearch && matchesStatus
  })

  const toggleRow = (refCode: string) => {
    const newExpanded = new Set(expandedRows)
    if (newExpanded.has(refCode)) {
      newExpanded.delete(refCode)
    } else {
      newExpanded.add(refCode)
    }
    setExpandedRows(newExpanded)
  }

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

  const handleDelete = async (referenceCode: string) => {
    if (!confirm("Are you sure you want to delete this transaction? This will delete all products in this transaction.")) return
    
    setLoading(referenceCode)
    try {
      const { error } = await supabase
        .from("staff_usage")
        .delete()
        .eq("reference_code", referenceCode)
      
      if (error) throw error
      router.refresh()
    } catch (error) {
      console.error("Error deleting:", error)
    } finally {
      setLoading(null)
    }
  }

  const handleApproval = async (referenceCode: string, status: "approved" | "rejected") => {
    setLoading(referenceCode)

    try {
      // Update all records with the same reference_code
      const { error } = await supabase
        .from("staff_usage")
        .update({
          status,
          approved_by: currentUserId,
          approved_at: new Date().toISOString(),
        })
        .eq("reference_code", referenceCode)

      if (error) throw error

      router.refresh()
    } catch (error) {
      console.error("Error updating status:", error)
    } finally {
      setLoading(null)
    }
  }

  const handleMarkPaid = async (referenceCode: string) => {
    setLoading(referenceCode)
    try {
      // Mark all records in this transaction as fully paid
      const { error } = await supabase
        .from("staff_usage")
        .update({
          status: "recovered",
          remaining_due: 0,
          amount_paid: supabase.rpc('get_total_bill_amount', { ref_code: referenceCode }),
          last_payment_date: new Date().toISOString(),
        })
        .eq("reference_code", referenceCode)

      if (error) throw error
      router.refresh()
    } catch (error) {
      console.error("Error marking as paid:", error)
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
            className="min-w-20"
          >
            All
          </Button>
          <Button
            variant={statusFilter === "pending" ? "default" : "outline"}
            onClick={() => setStatusFilter("pending")}
            className="min-w-25"
          >
            Pending
          </Button>
          <Button
            variant={statusFilter === "approved" ? "default" : "outline"}
            onClick={() => setStatusFilter("approved")}
            className="min-w-25"
          >
            Approved
          </Button>
          <Button
            variant={statusFilter === "rejected" ? "default" : "outline"}
            onClick={() => setStatusFilter("rejected")}
            className="min-w-25"
          >
            Rejected
          </Button>
        </div>
      </div>

      <div className="rounded-md border">
        <div className="max-h-[600px] overflow-auto w-full">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50">
                <TableHead className="w-12"></TableHead>
                <TableHead>Reference / Staff Details</TableHead>
                <TableHead>Products</TableHead>
                <TableHead className="text-right">Total Amount</TableHead>
                <TableHead className="text-right">Advance Paid</TableHead>
                <TableHead className="text-right">Amount Paid</TableHead>
                <TableHead className="text-right">Due Amount</TableHead>
                <TableHead>Usage Date</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={10} className="text-center py-8 text-slate-500">
                    No staff usage records found
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((transaction) => (
                  <React.Fragment key={transaction.reference_code}>
                    <TableRow className="hover:bg-slate-50">
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 w-8 p-0"
                          onClick={() => toggleRow(transaction.reference_code)}
                        >
                          {expandedRows.has(transaction.reference_code) ? (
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
                            <span className="font-medium">{transaction.staff_name || "N/A"}</span>
                          </div>
                          <p className="text-xs text-slate-500">Ref: {transaction.reference_code}</p>
                          {transaction.employee_code && (
                            <p className="text-xs text-slate-500">ID: {transaction.employee_code}</p>
                          )}
                          {transaction.phone_number && (
                            <div className="flex items-center gap-1 text-xs text-slate-500">
                              <Phone className="h-3 w-3" />
                              {transaction.phone_number}
                            </div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Package className="h-4 w-4 text-slate-400" />
                          <span className="font-medium">{transaction.items.length} product(s)</span>
                        </div>
                        <p className="text-xs text-slate-500 mt-1">
                          {getReasonLabel(transaction.reason)}
                        </p>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="font-semibold text-purple-900">
                          {formatINR(transaction.total_bill_amount)}
                        </div>
                        <div className="text-xs text-slate-500">
                          PV: {transaction.total_pv.toFixed(2)}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="font-medium text-blue-700">
                          {formatINR(transaction.advance_amount)}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="font-medium text-green-700">
                          {formatINR(transaction.amount_paid)}
                        </div>
                        {transaction.last_payment_date && (
                          <div className="text-xs text-slate-500">
                            {format(new Date(transaction.last_payment_date), "MMM dd")}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className={`font-semibold ${transaction.remaining_due > 0 ? 'text-red-700' : 'text-green-700'}`}>
                          {formatINR(transaction.remaining_due)}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1 text-sm">
                          <Calendar className="h-3 w-3 text-slate-400" />
                          {format(new Date(transaction.usage_date), "MMM dd, yyyy")}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge className={getStatusColor(transaction.status)} variant="secondary">
                          {transaction.status}
                        </Badge>
                        {transaction.recovery_method && (
                          <p className="text-xs text-slate-500 mt-1">
                            {transaction.recovery_method.replace(/_/g, ' ')}
                          </p>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center justify-end gap-1">
                          {transaction.remaining_due > 0 && transaction.status === "approved" && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setPaymentModal({ isOpen: true, referenceCode: transaction.reference_code })}
                              className="gap-1 h-8 text-xs border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                              title="Record payment"
                            >
                              <DollarSign className="h-3 w-3" />
                              Pay
                            </Button>
                          )}
                          {transaction.remaining_due === 0 && transaction.status === "approved" && (
                            <Badge className="bg-green-100 text-green-800 text-xs">
                              ✓ Paid
                            </Badge>
                          )}
                          {canApprove && transaction.status === "pending" && (
                            <>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleApproval(transaction.reference_code, "approved")}
                                disabled={loading === transaction.reference_code}
                                className="gap-1 h-8 border-green-200 text-green-700 hover:bg-green-50"
                                title="Approve"
                              >
                                <Check className="h-4 w-4" />
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleApproval(transaction.reference_code, "rejected")}
                                disabled={loading === transaction.reference_code}
                                className="gap-1 h-8 border-red-200 text-red-700 hover:bg-red-50"
                                title="Reject"
                              >
                                <X className="h-4 w-4" />
                              </Button>
                            </>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                    
                    {/* Expanded product details */}
                    {expandedRows.has(transaction.reference_code) && (
                      <TableRow className="bg-slate-50">
                        <TableCell colSpan={10}>
                          <div className="p-4 space-y-4">
                            <h4 className="font-semibold text-sm text-slate-900">Product Details</h4>
                            <div className="rounded-lg border bg-white">
                              <Table>
                                <TableHeader>
                                  <TableRow>
                                    <TableHead>Product Name</TableHead>
                                    <TableHead>Category</TableHead>
                                    <TableHead className="text-right">Quantity</TableHead>
                                    <TableHead className="text-right">Unit Price (DP)</TableHead>
                                    <TableHead className="text-right">PV</TableHead>
                                    <TableHead className="text-right">Total Value</TableHead>
                                  </TableRow>
                                </TableHeader>
                                <TableBody>
                                  {transaction.items.map((item: any) => (
                                    <TableRow key={item.id}>
                                      <TableCell className="font-medium">{item.products?.name || 'N/A'}</TableCell>
                                      <TableCell>{item.products?.category || '-'}</TableCell>
                                      <TableCell className="text-right">
                                        {item.quantity_used || item.quantity} {item.products?.unit}
                                      </TableCell>
                                      <TableCell className="text-right">{formatINR(item.unit_price || 0)}</TableCell>
                                      <TableCell className="text-right">{(item.pv_value || 0).toFixed(2)}</TableCell>
                                      <TableCell className="text-right font-semibold">
                                        {formatINR(item.total_value || 0)}
                                      </TableCell>
                                    </TableRow>
                                  ))}
                                </TableBody>
                              </Table>
                            </div>
                            
                            {/* Additional transaction details */}
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm p-4 bg-white rounded-lg border">
                              <div>
                                <p className="text-slate-500">Recovery Method</p>
                                <p className="font-medium capitalize">{transaction.recovery_method?.replace(/_/g, ' ') || "N/A"}</p>
                              </div>
                              <div>
                                <p className="text-slate-500">Created</p>
                                <p className="font-medium">{format(new Date(transaction.created_at), "MMM dd, yyyy HH:mm")}</p>
                              </div>
                              <div>
                                <p className="text-slate-500">Designation</p>
                                <p className="font-medium">{transaction.designation || "N/A"}</p>
                              </div>
                              <div>
                                <p className="text-slate-500">Reason</p>
                                <p className="font-medium">{getReasonLabel(transaction.reason)}</p>
                              </div>
                            </div>
                            
                            {transaction.notes && (
                              <div className="p-4 bg-white rounded-lg border">
                                <p className="text-slate-500 text-sm font-medium mb-1">Notes</p>
                                <p className="text-sm">{transaction.notes}</p>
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

      {/* Modals */}
      {paymentModal.isOpen && paymentModal.referenceCode && (
        <StaffUsagePaymentModal
          staffUsageId={paymentModal.referenceCode}
          isOpen={paymentModal.isOpen}
          onClose={() => setPaymentModal({ isOpen: false, referenceCode: null })}
          staffUsageData={filtered.find((t) => t.reference_code === paymentModal.referenceCode) as any}
          onSuccess={() => {
            setPaymentModal({ isOpen: false, referenceCode: null })
            router.refresh()
          }}
        />
      )}

      {detailsModal.isOpen && detailsModal.referenceCode && (
        <StaffUsageDetailsModal
          staffUsageId={detailsModal.referenceCode}
          isOpen={detailsModal.isOpen}
          onClose={() => setDetailsModal({ isOpen: false, referenceCode: null })}
          staffUsageData={filtered.find((t) => t.reference_code === detailsModal.referenceCode) as any}
        />
      )}

      {billingModal.isOpen && billingModal.referenceCode && (
        <StaffUsageBillingModal
          staffUsageId={billingModal.referenceCode}
          isOpen={billingModal.isOpen}
          onClose={() => setBillingModal({ isOpen: false, referenceCode: null })}
          staffUsageData={filtered.find((t) => t.reference_code === billingModal.referenceCode) as any}
          onSuccess={() => {
            setBillingModal({ isOpen: false, referenceCode: null })
            router.refresh()
          }}
        />
      )}
    </div>
  )
}
