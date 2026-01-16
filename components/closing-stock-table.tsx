"use client"

import { useState } from "react"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Input } from "@/components/ui/input"
import { Search } from "lucide-react"
import { format } from "date-fns"

interface ClosingStockTableProps {
  data: Array<{
    id: string
    product_id: string
    quantity: number
    closing_date: string
    notes: string | null
    products?: { id: string; name: string; category: string | null; unit: string }
  }>
}

export function ClosingStockTable({ data }: ClosingStockTableProps) {
  const [search, setSearch] = useState("")

  const filtered = data.filter((item) => item.products?.name.toLowerCase().includes(search.toLowerCase()))

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <Input
          placeholder="Search by product..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-10"
        />
      </div>

      <div className="rounded-md border max-h-[320px] overflow-x-scroll overflow-y-scroll w-full">
        <div style={{ minWidth: '1800px' }}>
          <Table className="overflow-visible">
            <TableHeader>
            <TableRow>
              <TableHead>Product</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Quantity</TableHead>
              <TableHead>Closing Date</TableHead>
              <TableHead>Notes</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-8 text-slate-500">
                  No closing stock records found
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="font-medium">{item.products?.name}</TableCell>
                  <TableCell>{item.products?.category || "N/A"}</TableCell>
                  <TableCell>
                    {item.quantity} {item.products?.unit}
                  </TableCell>
                  <TableCell>{format(new Date(item.closing_date), "MMM dd, yyyy")}</TableCell>
                  <TableCell>{item.notes || "-"}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
        </div>
      </div>
    </div>
  )
}
