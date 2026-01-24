"use client"

import { useState } from "react"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Search, Eye, Edit } from "lucide-react"
import Link from "next/link"
import type { Customer } from "@/lib/types"
import { formatINR } from "@/lib/currency"

interface CustomersTableProps {
  data: Customer[]
}

export function CustomersTable({ data }: CustomersTableProps) {
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState<string>("all")
  const [pvTypeFilter, setPvTypeFilter] = useState<string>("all")

  const filtered = data.filter((item) => {
    const matchesSearch =
      item.name.toLowerCase().includes(search.toLowerCase()) ||
      item.mobile_number.includes(search)

    const matchesStatus =
      statusFilter === "all" || item.status === statusFilter

    const matchesPvType =
      pvTypeFilter === "all" ||
      (pvTypeFilter === "none" && !item.pv_type) ||
      item.pv_type === pvTypeFilter

    return matchesSearch && matchesStatus && matchesPvType
  })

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

  const getPvTypeBadge = (pvType: string | null | undefined) => {
    if (!pvType) return null
    switch (pvType) {
      case "100_PV":
        return <Badge className="bg-blue-500">100 PV</Badge>
      case "60_PV":
        return <Badge className="bg-purple-500">60 PV</Badge>
      case "GENERAL_DISTRIBUTOR":
        return <Badge className="bg-amber-500">General Distributor</Badge>
      default:
        return <Badge variant="outline">{pvType}</Badge>
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            placeholder="Search by name or mobile number..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>

        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-full sm:w-[180px]">
            <SelectValue placeholder="Filter by status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="inactive">Inactive</SelectItem>
            <SelectItem value="blocked">Blocked</SelectItem>
          </SelectContent>
        </Select>

        <Select value={pvTypeFilter} onValueChange={setPvTypeFilter}>
          <SelectTrigger className="w-full sm:w-[200px]">
            <SelectValue placeholder="Filter by type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Types</SelectItem>
            <SelectItem value="100_PV">100 PV</SelectItem>
            <SelectItem value="60_PV">60 PV</SelectItem>
            <SelectItem value="GENERAL_DISTRIBUTOR">General Distributor</SelectItem>
            <SelectItem value="none">No Type</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="rounded-md border max-h-[320px] overflow-x-auto overflow-y-auto w-full">
        <div style={{ minWidth: '900px' }}>
          <Table className="overflow-visible">
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Mobile</TableHead>
                <TableHead>Type</TableHead>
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
                  <TableCell colSpan={8} className="text-center text-slate-500 py-8">
                    No customers found
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((customer) => {
                  const availableCredit = customer.credit_limit - customer.current_outstanding
                  return (
                    <TableRow key={customer.id}>
                      <TableCell className="font-medium">{customer.name}</TableCell>
                      <TableCell>{getPvTypeBadge(customer.pv_type)}</TableCell>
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
      </div>

      <div className="text-sm text-slate-500">
        Showing {filtered.length} of {data.length} customers
      </div>
    </div>
  )
}
