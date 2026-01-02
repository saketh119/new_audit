"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import type { StaffUsage } from "@/lib/types"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Input } from "@/components/ui/input"
import { Search, Check, X } from "lucide-react"
import { format } from "date-fns"
import { supabase } from "@/lib/supabase/client"

interface StaffUsageTableProps {
  data: (StaffUsage & { products?: { id: string; name: string; category: string | null; unit: string } })[]
  currentUserId: string
  userRole: string
}

export function StaffUsageTable({ data, currentUserId, userRole }: StaffUsageTableProps) {
  const router = useRouter()
  const [search, setSearch] = useState("")
  const [loading, setLoading] = useState<string | null>(null)

  const filtered = data.filter(
    (item) =>
      item.products?.name.toLowerCase().includes(search.toLowerCase()) ||
      item.purpose?.toLowerCase().includes(search.toLowerCase()),
  )

  const getStatusColor = (status: string) => {
    switch (status) {
      case "pending":
        return "bg-yellow-100 text-yellow-800"
      case "approved":
        return "bg-green-100 text-green-800"
      case "rejected":
        return "bg-red-100 text-red-800"
      default:
        return "bg-gray-100 text-gray-800"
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
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <Input
          placeholder="Search by product or purpose..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-10"
        />
      </div>

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Product</TableHead>
              <TableHead>Quantity</TableHead>
              <TableHead>Usage Date</TableHead>
              <TableHead>Purpose</TableHead>
              <TableHead>Status</TableHead>
              {canApprove && <TableHead>Actions</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={canApprove ? 6 : 5} className="text-center py-8 text-slate-500">
                  No staff usage records found
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="font-medium">
                    <div>
                      <p>{item.products?.name}</p>
                      <p className="text-sm text-slate-500">{item.products?.category}</p>
                    </div>
                  </TableCell>
                  <TableCell>
                    {item.quantity} {item.products?.unit}
                  </TableCell>
                  <TableCell>{format(new Date(item.usage_date), "MMM dd, yyyy")}</TableCell>
                  <TableCell>{item.purpose || "N/A"}</TableCell>
                  <TableCell>
                    <Badge className={getStatusColor(item.status)} variant="secondary">
                      {item.status}
                    </Badge>
                  </TableCell>
                  {canApprove && (
                    <TableCell>
                      {item.status === "pending" && (
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleApproval(item.id, "approved")}
                            disabled={loading === item.id}
                            className="text-green-600 hover:text-green-700 hover:bg-green-50"
                          >
                            <Check className="h-4 w-4" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleApproval(item.id, "rejected")}
                            disabled={loading === item.id}
                            className="text-red-600 hover:text-red-700 hover:bg-red-50"
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      )}
                    </TableCell>
                  )}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
