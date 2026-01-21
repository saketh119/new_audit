"use client"

import { useState, useEffect } from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { formatINR } from "@/lib/currency"
import { format } from "date-fns"
import { Loader2, Package, Users, Phone, Hash } from "lucide-react"
import type { AdvanceCashDetail } from "@/app/api/advance-cash/route"

interface AdvanceCashDetailsDialogProps {
  isOpen: boolean
  onClose: () => void
}

export function AdvanceCashDetailsDialog({ isOpen, onClose }: AdvanceCashDetailsDialogProps) {
  const [details, setDetails] = useState<AdvanceCashDetail[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (isOpen) {
      fetchAdvanceDetails()
    }
  }, [isOpen])

  const fetchAdvanceDetails = async () => {
    setIsLoading(true)
    setError(null)
    try {
      const response = await fetch("/api/advance-cash")
      if (!response.ok) throw new Error("Failed to fetch advance cash details")
      
      const result = await response.json()
      setDetails(result.data.details || [])
    } catch (err: any) {
      console.error("Error fetching advance details:", err)
      setError(err.message || "Failed to load data")
    } finally {
      setIsLoading(false)
    }
  }

  const getModuleBadgeColor = (module: string) => {
    return module === "Unbilled Stock" 
      ? "bg-blue-100 text-blue-700 border-blue-300"
      : "bg-purple-100 text-purple-700 border-purple-300"
  }

  const getModuleIcon = (module: string) => {
    return module === "Unbilled Stock" ? Package : Users
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-5xl max-h-[80vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold flex items-center gap-2">
            <Package className="h-5 w-5 text-emerald-600" />
            Advance Cash Details
          </DialogTitle>
          <DialogDescription>
            All advance payments received from customers and staff
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto">
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
            </div>
          ) : error ? (
            <div className="text-center py-12 text-red-600">
              <p>{error}</p>
            </div>
          ) : details.length === 0 ? (
            <div className="text-center py-12 text-slate-500">
              <p>No advance payments found</p>
            </div>
          ) : (
            <div className="border rounded-lg">
              <Table>
                <TableHeader className="sticky top-0 bg-slate-50 z-10">
                  <TableRow>
                    <TableHead className="w-[200px]">Payer Name</TableHead>
                    <TableHead className="w-[130px]">Contact</TableHead>
                    <TableHead className="w-[120px] text-right">Amount</TableHead>
                    <TableHead className="w-[130px]">Date</TableHead>
                    <TableHead className="w-[150px]">Module</TableHead>
                    <TableHead className="w-[150px]">Reference</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {details.map((detail) => {
                    const ModuleIcon = getModuleIcon(detail.module)
                    return (
                      <TableRow key={`${detail.module}-${detail.id}`} className="hover:bg-slate-50">
                        <TableCell className="font-medium">{detail.payer_name}</TableCell>
                        <TableCell>
                          {detail.payer_mobile ? (
                            <div className="flex items-center gap-1 text-sm text-slate-600">
                              <Phone className="h-3 w-3" />
                              {detail.payer_mobile}
                            </div>
                          ) : (
                            <span className="text-slate-400 text-sm">N/A</span>
                          )}
                        </TableCell>
                        <TableCell className="text-right font-semibold text-emerald-600">
                          {formatINR(detail.amount)}
                        </TableCell>
                        <TableCell className="text-sm">
                          {format(new Date(detail.date), "MMM dd, yyyy")}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className={getModuleBadgeColor(detail.module)}>
                            <ModuleIcon className="h-3 w-3 mr-1" />
                            {detail.module}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {detail.reference ? (
                            <div className="flex items-center gap-1 text-sm text-slate-600">
                              <Hash className="h-3 w-3" />
                              {detail.reference}
                            </div>
                          ) : (
                            <span className="text-slate-400 text-sm">—</span>
                          )}
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </div>

        {/* Summary Footer */}
        {!isLoading && !error && details.length > 0 && (
          <div className="border-t pt-4 mt-4">
            <div className="flex items-center justify-between bg-slate-50 p-4 rounded-lg">
              <div className="text-sm text-slate-600">
                <span className="font-medium">{details.length}</span> advance payment{details.length !== 1 ? 's' : ''}
              </div>
              <div className="text-right">
                <p className="text-xs text-slate-500 mb-1">Total Advance Cash</p>
                <p className="text-2xl font-bold text-emerald-600">
                  {formatINR(details.reduce((sum, d) => sum + d.amount, 0))}
                </p>
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
