"use client"

import { useState } from "react"
import type { Transaction } from "@/lib/types"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Input } from "@/components/ui/input"
import { Search } from "lucide-react"
import { format } from "date-fns"

interface TransactionsTableProps {
  data: (Transaction & { products?: { id: string; name: string; category: string | null; unit: string } })[]
}

export function TransactionsTable({ data }: TransactionsTableProps) {
  const [search, setSearch] = useState("")

  const filtered = data.filter(
    (item) =>
      item.products?.name.toLowerCase().includes(search.toLowerCase()) ||
      item.transaction_type.toLowerCase().includes(search.toLowerCase()),
  )

  const getTypeColor = (type: string) => {
    switch (type) {
      case "purchase":
        return "bg-blue-100 text-blue-800"
      case "sale":
        return "bg-green-100 text-green-800"
      case "return":
        return "bg-orange-100 text-orange-800"
      case "adjustment":
        return "bg-purple-100 text-purple-800"
      case "staff_usage":
        return "bg-yellow-100 text-yellow-800"
      default:
        return "bg-gray-100 text-gray-800"
    }
  }

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <Input
          placeholder="Search by product or transaction type..."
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
              <TableHead>Date & Time</TableHead>
              <TableHead>Product</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Quantity</TableHead>
              <TableHead>Amount</TableHead>
              <TableHead>Notes</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-8 text-slate-500">
                  No transactions found
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((transaction) => (
                <TableRow key={transaction.id}>
                  <TableCell>{format(new Date(transaction.transaction_date), "MMM dd, yyyy HH:mm")}</TableCell>
                  <TableCell className="font-medium">
                    <div>
                      <p>{transaction.products?.name}</p>
                      <p className="text-sm text-slate-500">{transaction.products?.category}</p>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge className={getTypeColor(transaction.transaction_type)} variant="secondary">
                      {transaction.transaction_type.replace("_", " ")}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {transaction.quantity} {transaction.products?.unit}
                  </TableCell>
                  <TableCell>{transaction.amount ? `$${transaction.amount.toFixed(2)}` : "-"}</TableCell>
                  <TableCell>{transaction.notes || "-"}</TableCell>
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
