"use client"

import { useState } from "react"
import type { Bill } from "@/lib/types"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Input } from "@/components/ui/input"
import { Search, Edit } from "lucide-react"
import { format } from "date-fns"
import Link from "next/link"

interface BillsTableProps {
  data: Bill[]
}

export function BillsTable({ data }: BillsTableProps) {
  const [search, setSearch] = useState("")

  const filtered = data.filter(
    (item) =>
      item.bill_number.toLowerCase().includes(search.toLowerCase()) ||
      item.supplier?.toLowerCase().includes(search.toLowerCase()),
  )

  const getStatusColor = (status: string) => {
    switch (status) {
      case "pending":
        return "bg-yellow-100 text-yellow-800"
      case "partial":
        return "bg-blue-100 text-blue-800"
      case "paid":
        return "bg-green-100 text-green-800"
      case "cancelled":
        return "bg-red-100 text-red-800"
      default:
        return "bg-gray-100 text-gray-800"
    }
  }

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <Input
          placeholder="Search by bill number or supplier..."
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
              <TableHead>Bill Number</TableHead>
              <TableHead>Supplier</TableHead>
              <TableHead>Bill Date</TableHead>
              <TableHead>Total Amount</TableHead>
              <TableHead>Paid Amount</TableHead>
              <TableHead>Balance</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center py-8 text-slate-500">
                  No bills found
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((bill) => {
                const balance = bill.total_amount - bill.paid_amount
                return (
                  <TableRow key={bill.id}>
                    <TableCell className="font-medium">{bill.bill_number}</TableCell>
                    <TableCell>{bill.supplier || "N/A"}</TableCell>
                    <TableCell>
                      {(() => {
                        try {
                          return format(new Date(bill.bill_date), "MMM dd, yyyy")
                        } catch {
                          return bill.bill_date
                        }
                      })()}
                    </TableCell>
                    <TableCell className="font-semibold">${bill.total_amount.toFixed(2)}</TableCell>
                    <TableCell>${bill.paid_amount.toFixed(2)}</TableCell>
                    <TableCell className={balance > 0 ? "text-orange-600 font-semibold" : ""}>
                      ${balance.toFixed(2)}
                    </TableCell>
                    <TableCell>
                      <Badge className={getStatusColor(bill.status)} variant="secondary">
                        {bill.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Button variant="ghost" size="sm" asChild>
                        <Link href={`/dashboard/bills/${bill.id}`}>
                          <Edit className="h-4 w-4" />
                        </Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                )
              })
            )}
          </TableBody>
        </Table>
        </div>
      </div>
    </div>
  )
}
