"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { FileDown, Plus, Calendar, Filter, Loader2, Eye, TrendingUp, Trash2 } from "lucide-react"
import { formatINR } from "@/lib/currency"
import { formatDateDDMMYYYY } from "@/lib/date"
import { StartAuditDialog } from "@/components/start-audit-dialog"
import { AuditDetailView } from "@/components/audit-detail-view"
import { ProductAuditSummary } from "@/components/product-audit-summary"
import { FinancialSummaryCards } from "@/components/financial-summary-cards"
import type { FinancialSummary } from "@/lib/types"

interface AuditHistory {
  id: string
  audit_date: string
  financial_year: string
  audit_period: string
  total_products: number
  total_system_stock_qty: number
  total_physical_stock_qty: number
  total_system_value: number
  total_physical_value: number
  shortage_qty: number
  shortage_value: number
  excess_qty: number
  excess_value: number
  net_loss: number
  audit_status: string
  zero_loss_count: number
  mischievous_count: number
}

interface FinancialYear {
  financial_year: string
  audit_count: number
}

export default function AuditDashboardPage() {
  const [startAuditOpen, setStartAuditOpen] = useState(false)
  const [selectedAuditId, setSelectedAuditId] = useState<string | null>(null)
  const [audits, setAudits] = useState<AuditHistory[]>([])
  const [financialYears, setFinancialYears] = useState<FinancialYear[]>([])
  const [loading, setLoading] = useState(true)
  const [latestStats, setLatestStats] = useState<{
    total_products: number
    zero_loss_items: number
    shortage_items: number
    excess_items: number
    total_shortage_value: number
    total_excess_value: number
  } | null>(null)
  
  // Filters
  const [fromDate, setFromDate] = useState("")
  const [toDate, setToDate] = useState("")
  const [selectedYear, setSelectedYear] = useState("all")

  useEffect(() => {
    fetchFinancialYears()
    fetchAudits()
  }, [])

  useEffect(() => {
    fetchAudits()
  }, [fromDate, toDate, selectedYear])

  useEffect(() => {
    const fetchLatestStats = async () => {
      if (!audits || audits.length === 0) {
        setLatestStats(null)
        return
      }
      try {
        const response = await fetch(`/api/audit/statistics?audit_id=${audits[0].id}`)
        const data = await response.json()
        if (data.success) {
          const s = data.data
          setLatestStats({
            total_products: s.total_products ?? 0,
            zero_loss_items: s.zero_loss_items ?? 0,
            shortage_items: s.shortage_items ?? 0,
            excess_items: s.excess_items ?? 0,
            total_shortage_value: s.total_shortage_value ?? 0,
            total_excess_value: s.total_excess_value ?? 0,
          })
        }
      } catch (e) {
        console.error("Failed to fetch latest audit statistics:", e)
      }
    }
    fetchLatestStats()
  }, [audits])

  const fetchFinancialYears = async () => {
    try {
      const response = await fetch("/api/audit/financial-years")
      const data = await response.json()
      if (data.success) {
        setFinancialYears(data.data || [])
      }
    } catch (error) {
      console.error("Failed to fetch financial years:", error)
    }
  }

  const fetchAudits = async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (fromDate) params.append("from_date", fromDate)
      if (toDate) params.append("to_date", toDate)
      if (selectedYear !== "all") params.append("financial_year", selectedYear)

      const response = await fetch(`/api/audit/history/list?${params.toString()}`)
      const data = await response.json()
      if (data.success) {
        setAudits(data.data || [])
      }
    } catch (error) {
      console.error("Failed to fetch audits:", error)
    } finally {
      setLoading(false)
    }
  }

  const handleViewAudit = (auditId: string) => {
    setSelectedAuditId(auditId)
  }

  const handleDeleteAudit = async (auditId: string) => {
    if (!confirm("Are you sure you want to delete this audit? This action cannot be undone.")) {
      return
    }

    try {
      const response = await fetch(`/api/audit/details/${auditId}`, {
        method: "DELETE",
      })
      const data = await response.json()
      if (data.success) {
        // Refresh the audit list
        fetchAudits()
        alert("Audit deleted successfully")
      } else {
        alert(`Error: ${data.error}`)
      }
    } catch (error) {
      console.error("Failed to delete audit:", error)
      alert("Failed to delete audit")
    }
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="page-header">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="page-title">Audit Dashboard</h1>
            <p className="page-description">Track inventory audits and reconciliation history</p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              onClick={() => {
                const el = document.getElementById("audit-history")
                el?.scrollIntoView({ behavior: "smooth", block: "start" })
              }}
            >
              View History
            </Button>
            <Button size="lg" onClick={() => setStartAuditOpen(true)}>
              <Plus className="mr-2 h-5 w-5" />
              Make Audit
            </Button>
          </div>
        </div>
      </div>

      {/* Product Audit Summary */}
      <ProductAuditSummary header={audits[0] ?? null} stats={latestStats} />

      {/* Financial Impact Analysis - shown beneath product audit results */}
      {(() => {
        const summary: FinancialSummary = audits.length > 0
          ? {
              total_receivable: 0,
              total_expense: 0,
              total_loss: 0,
              total_in_transit: 0,
              net_shortage_value: audits.reduce((sum, a) => sum + (a.shortage_value || 0), 0),
              net_excess_value: audits.reduce((sum, a) => sum + (a.excess_value || 0), 0),
              // net_impact: negative for total loss, positive for gain
              net_impact: (audits.reduce((sum, a) => sum + (a.net_loss || 0), 0) * -1),
            }
          : {
              total_receivable: 0,
              total_expense: 0,
              total_loss: 0,
              total_in_transit: 0,
              net_shortage_value: 0,
              net_excess_value: 0,
              net_impact: 0,
            }
        return <FinancialSummaryCards summary={summary} />
      })()}

      {/* Summary Stats */}
      {audits.length > 0 && (
        <div className="grid gap-4 md:grid-cols-4">
          <Card className="indicator-card-info">
            <CardHeader className="pb-2">
              <CardTitle className="metric-label">Total Audits</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="metric-value">{audits.length}</div>
              <p className="text-xs text-slate-500 mt-1">
                {financialYears.length} financial years
              </p>
            </CardContent>
          </Card>

          <Card className="indicator-card-neutral">
            <CardHeader className="pb-2">
              <CardTitle className="metric-label">Latest Audit</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-lg font-medium text-slate-700">
                {audits[0] ? formatDateDDMMYYYY(audits[0].audit_date) : "-"}
              </div>
              <p className="text-xs text-slate-500 mt-1">
                {audits[0]?.audit_period || "-"}
              </p>
            </CardContent>
          </Card>

          <Card className="indicator-card-neutral">
            <CardHeader className="pb-2">
              <CardTitle className="metric-label">Avg Products/Audit</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="metric-value">
                {Math.round(
                  audits.reduce((sum, a) => sum + a.total_products, 0) / audits.length
                )}
              </div>
              <p className="text-xs text-slate-500 mt-1">Average count</p>
            </CardContent>
          </Card>

          <Card className={audits.reduce((sum, a) => sum + a.net_loss, 0) > 0 ? 'indicator-card-negative' : 'indicator-card-positive'}>
            <CardHeader className="pb-2">
              <CardTitle className="metric-label">Total Net Impact</CardTitle>
            </CardHeader>
            <CardContent>
              <div className={`text-xl font-medium ${
                audits.reduce((sum, a) => sum + a.net_loss, 0) > 0 ? 'text-red-600' : 'text-emerald-600'
              }`}>
                {formatINR(Math.abs(audits.reduce((sum, a) => sum + a.net_loss, 0)))}
              </div>
              <p className="text-xs text-slate-500 mt-1">
                {audits.reduce((sum, a) => sum + a.net_loss, 0) > 0 ? 'Total Loss' : 'Total Gain'}
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Filters */}
      <Card id="audit-history">
        <CardHeader className="pb-4">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base font-semibold text-slate-800">Audit History</CardTitle>
              <CardDescription className="text-sm">View and filter previous audits</CardDescription>
            </div>
            <Button variant="outline" size="sm">
              <FileDown className="mr-2 h-4 w-4" />
              Export All
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-4">
            <div className="space-y-2">
              <Label htmlFor="from_date">From Date</Label>
              <Input
                id="from_date"
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="to_date">To Date</Label>
              <Input
                id="to_date"
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="financial_year">Financial Year</Label>
              <Select value={selectedYear} onValueChange={setSelectedYear}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Years</SelectItem>
                  {financialYears.map((fy) => (
                    <SelectItem key={fy.financial_year} value={fy.financial_year}>
                      {fy.financial_year} ({fy.audit_count})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>&nbsp;</Label>
              <Button
                variant="outline"
                className="w-full"
                onClick={() => {
                  setFromDate("")
                  setToDate("")
                  setSelectedYear("all")
                }}
              >
                Clear Filters
              </Button>
            </div>
          </div>

          {/* Audit List Table */}
          <div className="rounded-md border">
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
              </div>
            ) : audits.length === 0 ? (
              <div className="py-12 text-center">
                <TrendingUp className="mx-auto h-12 w-12 text-slate-300" />
                <h3 className="mt-4 text-lg font-medium text-slate-900">No audits found</h3>
                <p className="mt-2 text-sm text-slate-500">
                  Start your first audit to track inventory reconciliation
                </p>
                <Button className="mt-4" onClick={() => setStartAuditOpen(true)}>
                  <Plus className="mr-2 h-4 w-4" />
                  Make Audit
                </Button>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Audit Period</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead className="text-right">Products</TableHead>
                    <TableHead className="text-right">Zero Loss</TableHead>
                    <TableHead className="text-right">Mischievous</TableHead>
                    <TableHead className="text-right">Shortage</TableHead>
                    <TableHead className="text-right">Excess</TableHead>
                    <TableHead className="text-right">Net Impact</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-center">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {audits.map((audit) => (
                    <TableRow key={audit.id}>
                      <TableCell>
                        <div>
                          <div className="font-medium">{audit.audit_period}</div>
                          <div className="text-xs text-slate-500">{audit.financial_year}</div>
                        </div>
                      </TableCell>
                      <TableCell>
                        {formatDateDDMMYYYY(audit.audit_date)}
                      </TableCell>
                      <TableCell className="text-right">{audit.total_products}</TableCell>
                      <TableCell className="text-right">
                        <Badge variant="default" className="bg-green-500">
                          {audit.zero_loss_count}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Badge variant="default" className="bg-orange-500">
                          {audit.mischievous_count}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right text-red-600">
                        {formatINR(audit.shortage_value)}
                      </TableCell>
                      <TableCell className="text-right text-blue-600">
                        {formatINR(audit.excess_value)}
                      </TableCell>
                      <TableCell className="text-right">
                        <span className={audit.net_loss > 0 ? "text-red-600" : "text-green-600"}>
                          {audit.net_loss > 0 ? "-" : "+"}
                          {formatINR(Math.abs(audit.net_loss))}
                        </span>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={audit.audit_status === "completed" ? "default" : "secondary"}
                        >
                          {audit.audit_status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-center">
                        <div className="flex items-center justify-center gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleViewAudit(audit.id)}
                            title="View Audit Details"
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDeleteAudit(audit.id)}
                            title="Delete Audit"
                            className="text-red-500 hover:text-red-700 hover:bg-red-50"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Dialogs */}
      <StartAuditDialog open={startAuditOpen} onOpenChange={setStartAuditOpen} />
      {selectedAuditId && (
        <AuditDetailView
          auditId={selectedAuditId}
          open={!!selectedAuditId}
          onOpenChange={(open) => !open && setSelectedAuditId(null)}
        />
      )}
    </div>
  )
}
