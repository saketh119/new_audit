"use client"

import { useState } from "react"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Search, Eye, Edit, Trash2, User, Phone, Mail, CreditCard, Calendar, Building2 } from "lucide-react"
import type { Staff } from "@/lib/types"
import { formatINR } from "@/lib/currency"
import Link from "next/link"

interface StaffTableProps {
  data: Staff[]
  isManager: boolean
}

export function StaffTable({ data, isManager }: StaffTableProps) {
  const [search, setSearch] = useState("")
  const [viewingStaff, setViewingStaff] = useState<Staff | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [filterActive, setFilterActive] = useState<"all" | "active" | "inactive">("all")

  const filtered = data.filter((staff) => {
    const matchesSearch =
      staff.name.toLowerCase().includes(search.toLowerCase()) ||
      staff.employee_code?.toLowerCase().includes(search.toLowerCase()) ||
      staff.designation.toLowerCase().includes(search.toLowerCase()) ||
      staff.department?.toLowerCase().includes(search.toLowerCase())

    const matchesActive =
      filterActive === "all" ||
      (filterActive === "active" && staff.is_active) ||
      (filterActive === "inactive" && !staff.is_active)

    return matchesSearch && matchesActive
  })

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this staff member? This will also delete all related salary records.")) return

    setDeletingId(id)
    try {
      const response = await fetch(`/api/salary/staff/${id}`, {
        method: "DELETE",
      })
      if (response.ok) {
        window.location.reload()
      } else {
        alert("Failed to delete staff member")
      }
    } catch (error) {
      console.error("Failed to delete:", error)
      alert("Failed to delete staff member")
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            placeholder="Search by name, code, designation..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>
        <div className="flex gap-2">
          {["all", "active", "inactive"].map((filter) => (
            <button
              key={filter}
              onClick={() => setFilterActive(filter as any)}
              className={`px-3 py-2 text-sm font-medium rounded-md transition-colors ${filterActive === filter
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
            >
              {filter.charAt(0).toUpperCase() + filter.slice(1)}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-md border max-h-[320px] overflow-x-auto overflow-y-scroll w-full">
        <div style={{ minWidth: '900px' }}>
          <Table className="overflow-visible">
            <TableHeader>
              <TableRow>
                <TableHead>Employee</TableHead>
                <TableHead>Designation</TableHead>
                <TableHead>Department</TableHead>
                <TableHead>Joining Date</TableHead>
                <TableHead className="text-right">Basic Salary</TableHead>
                <TableHead className="text-right">Monthly Salary</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-center w-28">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center text-slate-500 py-8">
                    No staff members found
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((staff) => (
                  <TableRow key={staff.id}>
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2">
                        <User className="h-4 w-4 text-slate-400" />
                        <div>
                          <div>{staff.name}</div>
                          {staff.employee_code && (
                            <div className="text-xs text-slate-500">{staff.employee_code}</div>
                          )}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>{staff.designation}</TableCell>
                    <TableCell>
                      <span className="text-slate-600">{staff.department || "—"}</span>
                    </TableCell>
                    <TableCell>{new Date(staff.joining_date).toLocaleDateString()}</TableCell>
                    <TableCell className="text-right">{formatINR(staff.basic_salary)}</TableCell>
                    <TableCell className="text-right font-semibold">{formatINR(staff.monthly_salary)}</TableCell>
                    <TableCell>
                      {staff.is_active ? (
                        <Badge className="bg-green-500">Active</Badge>
                      ) : (
                        <Badge variant="secondary">Inactive</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-center">
                      <div className="flex items-center justify-center gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setViewingStaff(staff)}
                          className="hover:bg-slate-100"
                        >
                          <Eye className="h-4 w-4 text-slate-600" />
                        </Button>
                        {isManager && (
                          <>
                            <Link href={`/dashboard/salary/staff/${staff.id}/edit`}>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="hover:bg-blue-50"
                              >
                                <Edit className="h-4 w-4 text-blue-500" />
                              </Button>
                            </Link>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDelete(staff.id)}
                              disabled={deletingId === staff.id}
                              className="hover:bg-red-50"
                            >
                              <Trash2 className="h-4 w-4 text-red-500" />
                            </Button>
                          </>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      <div className="text-sm text-slate-500">
        Showing {filtered.length} of {data.length} staff members
      </div>

      {/* View Details Dialog */}
      <Dialog open={!!viewingStaff} onOpenChange={() => setViewingStaff(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <User className="h-5 w-5 text-slate-600" />
              Staff Details
            </DialogTitle>
          </DialogHeader>

          {viewingStaff && (
            <div className="space-y-4">
              {/* Basic Info */}
              <div className="bg-slate-50 p-4 rounded-lg space-y-2">
                <h4 className="font-semibold text-slate-900 flex items-center gap-2">
                  <User className="h-4 w-4" />
                  Basic Information
                </h4>
                <div className="grid gap-3 text-sm md:grid-cols-2">
                  <div className="flex justify-between">
                    <span className="text-slate-600">Name:</span>
                    <span className="font-medium">{viewingStaff.name}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Employee Code:</span>
                    <span className="font-medium">{viewingStaff.employee_code || "—"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Designation:</span>
                    <span className="font-medium">{viewingStaff.designation}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Department:</span>
                    <span className="font-medium">{viewingStaff.department || "—"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Joining Date:</span>
                    <span className="font-medium">{new Date(viewingStaff.joining_date).toLocaleDateString()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Status:</span>
                    {viewingStaff.is_active ? (
                      <Badge className="bg-green-500">Active</Badge>
                    ) : (
                      <Badge variant="secondary">Inactive</Badge>
                    )}
                  </div>
                </div>
              </div>

              {/* Salary Info */}
              <div className="bg-green-50 p-4 rounded-lg space-y-2 border border-green-200">
                <h4 className="font-semibold text-green-900 flex items-center gap-2">
                  <CreditCard className="h-4 w-4" />
                  Salary Information
                </h4>
                <div className="grid gap-3 text-sm md:grid-cols-2">
                  <div className="flex justify-between">
                    <span className="text-green-700">Basic Salary:</span>
                    <span className="font-semibold text-green-900">{formatINR(viewingStaff.basic_salary)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-green-700">Monthly Salary:</span>
                    <span className="font-semibold text-green-900">{formatINR(viewingStaff.monthly_salary)}</span>
                  </div>
                </div>
              </div>

              {/* Contact Info */}
              <div className="bg-slate-50 p-4 rounded-lg space-y-2">
                <h4 className="font-semibold text-slate-900 flex items-center gap-2">
                  <Phone className="h-4 w-4" />
                  Contact Information
                </h4>
                <div className="grid gap-3 text-sm">
                  <div className="flex justify-between">
                    <span className="text-slate-600">Phone:</span>
                    <span className="font-medium">{viewingStaff.phone_number || "—"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Email:</span>
                    <span className="font-medium">{viewingStaff.email || "—"}</span>
                  </div>
                  <div className="flex flex-col gap-1">
                    <span className="text-slate-600">Address:</span>
                    <span className="font-medium">{viewingStaff.address || "—"}</span>
                  </div>
                </div>
              </div>

              {/* Bank & Documents */}
              <div className="bg-slate-50 p-4 rounded-lg space-y-2">
                <h4 className="font-semibold text-slate-900 flex items-center gap-2">
                  <Building2 className="h-4 w-4" />
                  Bank & Documents
                </h4>
                <div className="grid gap-3 text-sm md:grid-cols-2">
                  <div className="flex justify-between">
                    <span className="text-slate-600">Bank Account:</span>
                    <span className="font-medium">{viewingStaff.bank_account_number || "—"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Bank Name:</span>
                    <span className="font-medium">{viewingStaff.bank_name || "—"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">IFSC Code:</span>
                    <span className="font-medium">{viewingStaff.bank_ifsc || "—"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Aadhar:</span>
                    <span className="font-medium">{viewingStaff.aadhar_number || "—"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">PAN:</span>
                    <span className="font-medium">{viewingStaff.pan_number || "—"}</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
