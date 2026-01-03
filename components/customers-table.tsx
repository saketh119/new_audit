"use client"

import { useState } from "react"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Search, Eye, Edit } from "lucide-react"
import Link from "next/link"
import type { Customer } from "@/lib/types"
import { formatINR } from "@/lib/currency"

interface CustomersTableProps {
  data: Customer[]
}

export function CustomersTable({ data }: CustomersTableProps) {
  const [search, setSearch] = useState("")

  const filtered = data.filter(
    (item) =>
      item.name.toLowerCase().includes(search.toLowerCase()) ||
      item.mobile_number.includes(search)
  )

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "active":
        return <Badge variant="default" className="bg-green-500">Active</Badge>
      case "blocked":
        return <Badge variant="destructive">Blocked</Badge>
      case "inactive":
        return <Badge variant="secondary">Inactive</Badge>
      default:
        return <Badge>{status}</Badge>
    }
  }

  const getCreditStatus = (outstanding: number, limit: number) => {
    if (limit === 0) return null
    const percentage = (outstanding / limit) * 100
    if (percentage >= 90) {
      return <Badge variant="destructive">Near Limit</Badge>
    } else if (percentage >= 70) {
      return <Badge className="bg-orange-500">High</Badge>
    }
    return null
  }

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <Input
          placeholder="Search by name or mobile number..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-10"
        />
      </div>

      <div className="rounded-md border overflow-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Mobile</TableHead>
              <TableHead className="text-right">Credit Limit</TableHead>
              <TableHead className="text-right">Outstanding</TableHead>
              <TableHead className="text-right">Available Credit</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center text-slate-500 py-8">
                  No customers found
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((customer) => {
                const availableCredit = customer.credit_limit - customer.current_outstanding
                return (
                  <TableRow key={customer.id}>
                    <TableCell className="font-medium">{customer.name}</TableCell>
                    <TableCell>{customer.mobile_number}</TableCell>
                    <TableCell className="text-right">
                      {customer.credit_limit > 0 ? formatINR(customer.credit_limit) : "-"}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex flex-col items-end gap-1">
                        <span className={customer.current_outstanding > 0 ? "text-red-600 font-semibold" : ""}>
                          {formatINR(customer.current_outstanding)}
                        </span>
                        {getCreditStatus(customer.current_outstanding, customer.credit_limit)}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      {customer.credit_limit > 0 ? (
                        <span className={availableCredit < 0 ? "text-red-600 font-semibold" : "text-green-600"}>
                          {formatINR(availableCredit)}
                        </span>
                      ) : (
                        "-"
                      )}
                    </TableCell>
                    <TableCell>{getStatusBadge(customer.status)}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button variant="ghost" size="sm" asChild>
                          <Link href={`/dashboard/customers/${customer.id}`}>
                            <Eye className="h-4 w-4" />
                          </Link>
                        </Button>
                        <Button variant="ghost" size="sm" asChild>
                          <Link href={`/dashboard/customers/${customer.id}/edit`}>
                            <Edit className="h-4 w-4" />
                          </Link>
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                )
              })
            )}
          </TableBody>
        </Table>
      </div>

      <div className="text-sm text-slate-500">
        Showing {filtered.length} of {data.length} customers
      </div>
    </div>
  )
}
