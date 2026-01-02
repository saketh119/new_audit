"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import type { WarehouseDue } from "@/lib/types"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Input } from "@/components/ui/input"
import { Search, Check, X } from "lucide-react"
import { format, isPast, isToday } from "date-fns"
import { supabase } from "@/lib/supabase/client"

interface WarehouseDueTableProps {
  data: (WarehouseDue & { products?: { id: string; name: string; category: string | null; unit: string } })[]
}

export function WarehouseDueTable({ data }: WarehouseDueTableProps) {
  const router = useRouter()
  const [search, setSearch] = useState("")
  const [loading, setLoading] = useState<string | null>(null)

  const filtered = data.filter(
    (item) =>
      item.products?.name.toLowerCase().includes(search.toLowerCase()) ||
      item.supplier?.toLowerCase().includes(search.toLowerCase()) ||
      item.order_reference?.toLowerCase().includes(search.toLowerCase()),
  )

  const getStatusColor = (status: string) => {
    switch (status) {
      case "pending":
        return "bg-yellow-100 text-yellow-800"
      case "received":
        return "bg-green-100 text-green-800"
      case "cancelled":
        return "bg-red-100 text-red-800"
      default:
        return "bg-gray-100 text-gray-800"
    }
  }

  const getDateColor = (date: string, status: string) => {
    if (status !== "pending") return ""
    const deliveryDate = new Date(date)
    if (isPast(deliveryDate) && !isToday(deliveryDate)) return "text-red-600 font-semibold"
    if (isToday(deliveryDate)) return "text-orange-600 font-semibold"
    return ""
  }

  const handleStatusUpdate = async (id: string, status: "received" | "cancelled") => {
    setLoading(id)

    try {
      const { error } = await supabase.from("warehouse_due").update({ status }).eq("id", id)

      if (error) throw error

      router.refresh()
    } catch (error) {
      console.error("Error updating status:", error)
    } finally {
      setLoading(null)
    }
  }

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <Input
          placeholder="Search by product, supplier, or order reference..."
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
              <TableHead>Expected Date</TableHead>
              <TableHead>Supplier</TableHead>
              <TableHead>Order Ref</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center py-8 text-slate-500">
                  No warehouse due records found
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
                  <TableCell className={getDateColor(item.expected_date, item.status)}>
                    {format(new Date(item.expected_date), "MMM dd, yyyy")}
                  </TableCell>
                  <TableCell>{item.supplier || "N/A"}</TableCell>
                  <TableCell>{item.order_reference || "N/A"}</TableCell>
                  <TableCell>
                    <Badge className={getStatusColor(item.status)} variant="secondary">
                      {item.status}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {item.status === "pending" && (
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleStatusUpdate(item.id, "received")}
                          disabled={loading === item.id}
                          className="text-green-600 hover:text-green-700 hover:bg-green-50"
                          title="Mark as received"
                        >
                          <Check className="h-4 w-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleStatusUpdate(item.id, "cancelled")}
                          disabled={loading === item.id}
                          className="text-red-600 hover:text-red-700 hover:bg-red-50"
                          title="Cancel delivery"
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
