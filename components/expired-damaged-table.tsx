"use client"

import { useState } from "react"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Search, Eye, Package, Calendar, FileText, User, Trash2 } from "lucide-react"
import type { ExpiredDamagedStock } from "@/lib/types"
import { formatINR } from "@/lib/currency"

interface ExpiredDamagedTableProps {
  data: (ExpiredDamagedStock & { products?: any })[]
  isManager: boolean
}

export function ExpiredDamagedTable({ data, isManager }: ExpiredDamagedTableProps) {
  const [search, setSearch] = useState("")
  const [viewingEntry, setViewingEntry] = useState<(ExpiredDamagedStock & { products?: any }) | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this entry?")) return
    
    setDeletingId(id)
    try {
      const response = await fetch(`/api/expired-damaged/${id}`, {
        method: "DELETE",
      })
      if (response.ok) {
        window.location.reload()
      } else {
        alert("Failed to delete entry")
      }
    } catch (error) {
      console.error("Failed to delete:", error)
      alert("Failed to delete entry")
    } finally {
      setDeletingId(null)
    }
  }

  const filtered = data.filter((item) => {
    const matchesSearch =
      item.products?.name.toLowerCase().includes(search.toLowerCase()) ||
      item.damage_type?.toLowerCase().includes(search.toLowerCase()) ||
      item.reason.toLowerCase().includes(search.toLowerCase())

    return matchesSearch
  })

  const getReasonBadge = (reason: string) => {
    const badges: any = {
      expired: <Badge className="bg-red-500">Expired</Badge>,
      damaged: <Badge className="bg-red-600">Damaged</Badge>,
      near_expiry: <Badge className="bg-amber-500">Near Expiry</Badge>,
      physical_damage: <Badge className="bg-red-600">Physical Damage</Badge>,
      theft: <Badge variant="destructive">Theft</Badge>,
      missing: <Badge className="bg-purple-600">Missing</Badge>,
    }
    return badges[reason] || <Badge>{reason}</Badge>
  }

  const getDamageTypeBadge = (damageType: string) => {
    const badges: any = {
      near_expiry: <Badge className="bg-amber-100 text-amber-800 border-amber-300 border">Near to Expiry</Badge>,
      expired: <Badge className="bg-red-100 text-red-800 border-red-300 border">Expired</Badge>,
      physical_damage_courier: <Badge className="bg-red-100 text-red-800 border-red-300 border">Physical Damage (Courier)</Badge>,
      physical_damage_store: <Badge className="bg-red-100 text-red-800 border-red-300 border">Physical Damage (Store)</Badge>,
    }
    return badges[damageType] || <Badge variant="outline">{damageType}</Badge>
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

  // Calculate days until expiry for near-expiry tracking
  const getDaysUntilExpiry = (expiryDate: string | null) => {
    if (!expiryDate) return null
    const today = new Date()
    const expiry = new Date(expiryDate)
    const diffTime = expiry.getTime() - today.getTime()
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
    return diffDays
  }

  const getExpiryBadge = (expiryDate: string | null) => {
    const days = getDaysUntilExpiry(expiryDate)
    if (days === null) return <span className="text-slate-400">—</span>
    
    if (days < 0) {
      return <Badge className="bg-red-600 text-white">Expired ({Math.abs(days)} days ago)</Badge>
    } else if (days === 0) {
      return <Badge className="bg-red-600 text-white">Expires Today</Badge>
    } else if (days <= 7) {
      return <Badge className="bg-red-100 text-red-800 border-red-300 border">{days} days left</Badge>
    } else if (days <= 15) {
      return <Badge className="bg-orange-100 text-orange-800 border-orange-300 border">{days} days left</Badge>
    } else if (days <= 30) {
      return <Badge className="bg-amber-100 text-amber-800 border-amber-300 border">{days} days left</Badge>
    } else {
      return <Badge className="bg-green-100 text-green-800 border-green-300 border">{days} days left</Badge>
    }
  }

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <Input
          placeholder="Search by product or type..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-10"
        />
      </div>

      <div className="rounded-md border overflow-auto max-h-[400px] w-full">
        <Table className="relative">
          <TableHeader className="sticky top-0 z-10 bg-white">
            <TableRow className="bg-slate-50">
              <TableHead className="sticky top-0 bg-slate-50 w-[220px]">Product</TableHead>
              <TableHead className="sticky top-0 bg-slate-50 w-[180px]">Type</TableHead>
              <TableHead className="text-right sticky top-0 bg-slate-50 w-[90px]">Quantity</TableHead>
              <TableHead className="text-right sticky top-0 bg-slate-50 w-[120px]">Loss Value</TableHead>
              <TableHead className="sticky top-0 bg-slate-50 w-[160px]">Expiry / Days Left</TableHead>
              <TableHead className="sticky top-0 bg-slate-50 w-[130px]">Identified Date</TableHead>
              <TableHead className="text-center sticky top-0 bg-slate-50 w-[100px]">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center text-slate-500 py-8">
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
                  <TableCell>
                    {item.damage_type ? getDamageTypeBadge(item.damage_type) : getReasonBadge(item.reason)}
                  </TableCell>
                  <TableCell className="text-right">{item.quantity.toFixed(2)}</TableCell>
                  <TableCell className="text-right text-red-600 font-semibold">
                    {formatINR(item.loss_value)}
                  </TableCell>
                  <TableCell>
                    {getExpiryBadge(item.expiry_date)}
                  </TableCell>
                  <TableCell>{new Date(item.identified_date || item.reported_date).toLocaleDateString()}</TableCell>
                  <TableCell className="text-center">
                    <div className="flex items-center justify-center gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setViewingEntry(item)}
                        className="hover:bg-slate-100"
                      >
                        <Eye className="h-4 w-4 text-slate-600" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDelete(item.id)}
                        disabled={deletingId === item.id}
                        className="hover:bg-red-50"
                      >
                        <Trash2 className="h-4 w-4 text-red-500" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <div className="text-sm text-slate-500">
        Showing {filtered.length} of {data.length} records
      </div>

      {/* View Details Dialog */}
      <Dialog open={!!viewingEntry} onOpenChange={() => setViewingEntry(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Package className="h-5 w-5 text-slate-600" />
              Entry Details
            </DialogTitle>
          </DialogHeader>
          
          {viewingEntry && (
            <div className="space-y-4">
              {/* Product Info */}
              <div className="bg-slate-50 p-4 rounded-lg space-y-2">
                <h4 className="font-semibold text-slate-900 flex items-center gap-2">
                  <Package className="h-4 w-4" />
                  Product Information
                </h4>
                <div className="grid gap-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-slate-600">Name:</span>
                    <span className="font-medium">{viewingEntry.products?.name || "Unknown"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Code:</span>
                    <span className="font-medium">{viewingEntry.products?.product_code || "—"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Quantity:</span>
                    <span className="font-medium">{viewingEntry.quantity.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Batch Number:</span>
                    <span className="font-medium">{viewingEntry.batch_number || "—"}</span>
                  </div>
                </div>
              </div>

              {/* Type & Status */}
              <div className="bg-slate-50 p-4 rounded-lg space-y-2">
                <h4 className="font-semibold text-slate-900 flex items-center gap-2">
                  <FileText className="h-4 w-4" />
                  Classification
                </h4>
                <div className="grid gap-2 text-sm">
                  <div className="flex justify-between items-center">
                    <span className="text-slate-600">Type:</span>
                    {viewingEntry.damage_type ? getDamageTypeBadge(viewingEntry.damage_type) : getReasonBadge(viewingEntry.reason)}
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-slate-600">Status:</span>
                    {getStatusBadge(viewingEntry.status)}
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Loss Value:</span>
                    <span className="font-semibold text-red-600">{formatINR(viewingEntry.loss_value)}</span>
                  </div>
                </div>
              </div>

              {/* Dates */}
              <div className="bg-slate-50 p-4 rounded-lg space-y-2">
                <h4 className="font-semibold text-slate-900 flex items-center gap-2">
                  <Calendar className="h-4 w-4" />
                  Expiry Information
                </h4>
                <div className="grid gap-2 text-sm">
                  <div className="flex justify-between items-center">
                    <span className="text-slate-600">Expiry Date:</span>
                    {viewingEntry.expiry_date ? (
                      <span className="font-medium">{new Date(viewingEntry.expiry_date).toLocaleDateString()}</span>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-slate-600">Days Remaining:</span>
                    {getExpiryBadge(viewingEntry.expiry_date)}
                  </div>
                </div>
              </div>

              {/* Entered By */}
              {(viewingEntry.entered_by_name || viewingEntry.entered_by_role) && (
                <div className="bg-slate-50 p-4 rounded-lg space-y-2">
                  <h4 className="font-semibold text-slate-900 flex items-center gap-2">
                    <User className="h-4 w-4" />
                    Recorded By
                  </h4>
                  <div className="grid gap-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-slate-600">Name:</span>
                      <span className="font-medium">{viewingEntry.entered_by_name || "—"}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">Role:</span>
                      <span className="font-medium capitalize">{viewingEntry.entered_by_role || "—"}</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Notes */}
              {viewingEntry.notes && (
                <div className="bg-amber-50 p-4 rounded-lg space-y-2 border border-amber-200">
                  <h4 className="font-semibold text-amber-900 flex items-center gap-2">
                    <FileText className="h-4 w-4" />
                    Notes / Remarks
                  </h4>
                  <p className="text-sm text-amber-800 whitespace-pre-wrap">{viewingEntry.notes}</p>
                </div>
              )}

              {/* Proof Link */}
              {viewingEntry.proof_upload_url && (
                <div className="text-sm">
                  <a 
                    href={viewingEntry.proof_upload_url} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="text-blue-600 hover:underline"
                  >
                    View Proof Document →
                  </a>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
