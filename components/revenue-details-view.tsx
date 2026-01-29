"use client"

import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { formatINR } from "@/lib/currency"
import { format } from "date-fns"
import { ShoppingCart, Users, TrendingUp, Calendar, FileText, CreditCard, Package } from "lucide-react"

interface RevenueDetailsViewProps {
    unbilledRecords: any[]
    staffUsageRecords: any[]
    dueStockRecords: any[]
}

export function RevenueDetailsView({ unbilledRecords, staffUsageRecords, dueStockRecords }: RevenueDetailsViewProps) {
    const [activeTab, setActiveTab] = useState("unbilled")

    const unbilledTotal = unbilledRecords.reduce((sum, r) => sum + (parseFloat(String(r.total_bill_value || r.total_value || 0))), 0)
    const staffTotal = staffUsageRecords.reduce((sum, s) => {
        const amount = s.billing_status === 'PARTIAL_BILLED'
            ? (parseFloat(String(s.total_billed_amount || s.total_paid_amount || 0)))
            : (parseFloat(String(s.total_bill_amount || s.total_value || 0)))
        return sum + amount
    }, 0)
    const dueStockTotal = dueStockRecords.reduce((sum, d) => sum + (parseFloat(String(d.total_value || 0))), 0)
    const grandTotal = unbilledTotal + staffTotal + dueStockTotal

    return (
        <div className="space-y-6">
            {/* Summary Cards */}
            <div className="grid gap-4 md:grid-cols-3">
                <Card className="border-l-4 border-l-emerald-500">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-medium text-slate-500 uppercase tracking-wider flex items-center gap-2">
                            <TrendingUp className="h-4 w-4 text-emerald-500" />
                            Total Revenue
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <p className="text-2xl font-bold text-slate-900">{formatINR(grandTotal)}</p>
                        <p className="text-xs text-slate-500 mt-1">From all billed modules</p>
                    </CardContent>
                </Card>

                <Card className="border-l-4 border-l-blue-500">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-medium text-slate-500 uppercase tracking-wider flex items-center gap-2">
                            <ShoppingCart className="h-4 w-4 text-blue-500" />
                            Unbilled Stock Sales
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <p className="text-2xl font-bold text-slate-900">{formatINR(unbilledTotal)}</p>
                        <p className="text-xs text-slate-500 mt-1">{unbilledRecords.length} billed records</p>
                    </CardContent>
                </Card>

                <Card className="border-l-4 border-l-purple-500">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-medium text-slate-500 uppercase tracking-wider flex items-center gap-2">
                            <Users className="h-4 w-4 text-purple-500" />
                            Staff Usage Sales
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <p className="text-2xl font-bold text-slate-900">{formatINR(staffTotal)}</p>
                        <p className="text-xs text-slate-500 mt-1">{staffUsageRecords.length} billed records</p>
                    </CardContent>
                </Card>

                <Card className="border-l-4 border-l-amber-500">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-medium text-slate-500 uppercase tracking-wider flex items-center gap-2">
                            <Package className="h-4 w-4 text-amber-500" />
                            Customer Due Stock
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <p className="text-2xl font-bold text-slate-900">{formatINR(dueStockTotal)}</p>
                        <p className="text-xs text-slate-500 mt-1">{dueStockRecords.length} fulfilled records</p>
                    </CardContent>
                </Card>
            </div>

            <div className="grid gap-4 md:grid-cols-4 hidden">
                {/* Placeholder for 4-column layout if needed, though 3+1 looks okay with wrap */}
            </div>

            <Tabs defaultValue="unbilled" className="w-full" onValueChange={setActiveTab}>
                <div className="flex items-center justify-between mb-4">
                    <TabsList>
                        <TabsTrigger value="unbilled" className="flex items-center gap-2">
                            <ShoppingCart className="h-4 w-4" />
                            Unbilled Stock
                        </TabsTrigger>
                        <TabsTrigger value="staff" className="flex items-center gap-2">
                            <Users className="h-4 w-4" />
                            Staff Usage
                        </TabsTrigger>
                        <TabsTrigger value="duestock" className="flex items-center gap-2">
                            <Package className="h-4 w-4" />
                            Due Stock
                        </TabsTrigger>
                    </TabsList>
                </div>

                <TabsContent value="unbilled">
                    <Card>
                        <CardHeader className="pb-3">
                            <CardTitle className="text-base font-semibold">Unbilled Stock Billed Records</CardTitle>
                            <CardDescription>Records from customer due modules that have been marked as billed or closed.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <div className="rounded-md border">
                                <Table>
                                    <TableHeader>
                                        <TableRow className="bg-slate-50/50">
                                            <TableHead className="w-[120px]">Date</TableHead>
                                            <TableHead>Customer</TableHead>
                                            <TableHead>Reference</TableHead>
                                            <TableHead>Payment</TableHead>
                                            <TableHead className="text-right">Amount</TableHead>
                                            <TableHead className="w-[100px]">Status</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {unbilledRecords.length === 0 ? (
                                            <TableRow>
                                                <TableCell colSpan={6} className="h-24 text-center text-slate-500">
                                                    No billed unbilled stock records found for this period.
                                                </TableCell>
                                            </TableRow>
                                        ) : (
                                            unbilledRecords.map((record) => (
                                                <TableRow key={record.id} className="hover:bg-slate-50 transition-colors">
                                                    <TableCell className="font-medium text-slate-600">
                                                        {format(new Date(record.created_at), "dd MMM yyyy")}
                                                    </TableCell>
                                                    <TableCell>
                                                        <div>
                                                            <p className="font-semibold text-slate-900">{record.customer_name || "N/A"}</p>
                                                            <p className="text-xs text-slate-500">{record.customer_mobile || "No mobile"}</p>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="text-slate-600 font-mono text-xs">
                                                        {record.billing_reference || record.reference_number || "---"}
                                                    </TableCell>
                                                    <TableCell>
                                                        <div className="flex items-center gap-1.5 capitalize text-slate-600">
                                                            <CreditCard className="h-3 w-3 text-slate-400" />
                                                            {record.payment_mode || "---"}
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="text-right font-bold text-emerald-600">
                                                        {formatINR(record.total_bill_value || record.total_value || 0)}
                                                    </TableCell>
                                                    <TableCell>
                                                        <Badge variant={record.status === 'closed' ? "default" : "secondary"} className="capitalize font-normal">
                                                            {record.status}
                                                        </Badge>
                                                    </TableCell>
                                                </TableRow>
                                            ))
                                        )}
                                    </TableBody>
                                </Table>
                            </div>
                        </CardContent>
                    </Card>
                </TabsContent>

                <TabsContent value="staff">
                    <Card>
                        <CardHeader className="pb-3">
                            <CardTitle className="text-base font-semibold">Staff Usage Billed Records</CardTitle>
                            <CardDescription>Usage records for staff members that have been billed or partially billed.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <div className="rounded-md border">
                                <Table>
                                    <TableHeader>
                                        <TableRow className="bg-slate-50/50">
                                            <TableHead className="w-[120px]">Date</TableHead>
                                            <TableHead>Staff Name</TableHead>
                                            <TableHead>Invoice No.</TableHead>
                                            <TableHead>Product</TableHead>
                                            <TableHead className="text-right">Bill Amt</TableHead>
                                            <TableHead className="w-[100px]">Status</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {staffUsageRecords.length === 0 ? (
                                            <TableRow>
                                                <TableCell colSpan={6} className="h-24 text-center text-slate-500">
                                                    No billed staff usage records found for this period.
                                                </TableCell>
                                            </TableRow>
                                        ) : (
                                            staffUsageRecords.map((record) => (
                                                <TableRow key={record.id} className="hover:bg-slate-50 transition-colors">
                                                    <TableCell className="font-medium text-slate-600">
                                                        {format(new Date(record.usage_date || record.created_at), "dd MMM yyyy")}
                                                    </TableCell>
                                                    <TableCell>
                                                        <div>
                                                            <p className="font-semibold text-slate-900">{record.staff_name || "N/A"}</p>
                                                            <p className="text-xs text-slate-500">{record.employee_code || "No code"}</p>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="text-slate-600 font-mono text-xs">
                                                        {record.invoice_number || "---"}
                                                    </TableCell>
                                                    <TableCell className="max-w-[150px] truncate" title={record.product_name}>
                                                        <span className="text-slate-600">{record.product_name || "---"}</span>
                                                    </TableCell>
                                                    <TableCell className="text-right font-bold text-emerald-600">
                                                        {formatINR(record.total_bill_amount || record.total_value || 0)}
                                                    </TableCell>
                                                    <TableCell>
                                                        <Badge variant="secondary" className="capitalize">
                                                            {record.billing_status?.toLowerCase()}
                                                        </Badge>
                                                    </TableCell>
                                                </TableRow>
                                            ))
                                        )}
                                    </TableBody>
                                </Table>
                            </div>
                        </CardContent>
                    </Card>
                </TabsContent>

                <TabsContent value="duestock">
                    <Card>
                        <CardHeader className="pb-3">
                            <CardTitle className="text-base font-semibold">Customer Due Stock Records</CardTitle>
                            <CardDescription>Fully fulfilled due stock records that contribute to revenue.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <div className="rounded-md border">
                                <Table>
                                    <TableHeader>
                                        <TableRow className="bg-slate-50/50">
                                            <TableHead className="w-[120px]">Date</TableHead>
                                            <TableHead>Customer</TableHead>
                                            <TableHead>Reference</TableHead>
                                            <TableHead>Invoice</TableHead>
                                            <TableHead className="text-right">Total Value</TableHead>
                                            <TableHead className="w-[100px]">Status</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {dueStockRecords.length === 0 ? (
                                            <TableRow>
                                                <TableCell colSpan={6} className="h-24 text-center text-slate-500">
                                                    No fulfilled due stock records found for this period.
                                                </TableCell>
                                            </TableRow>
                                        ) : (
                                            dueStockRecords.map((record) => (
                                                <TableRow key={record.id} className="hover:bg-slate-50 transition-colors">
                                                    <TableCell className="font-medium text-slate-600">
                                                        {format(new Date(record.created_at), "dd MMM yyyy")}
                                                    </TableCell>
                                                    <TableCell>
                                                        <div>
                                                            <p className="font-semibold text-slate-900">{record.customer_name || "N/A"}</p>
                                                            <p className="text-xs text-slate-500">{record.customer_mobile || "No mobile"}</p>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="text-slate-600 font-mono text-xs">
                                                        {record.record_number || "---"}
                                                    </TableCell>
                                                    <TableCell className="text-slate-600 font-mono text-xs">
                                                        {record.invoice_number || "---"}
                                                    </TableCell>
                                                    <TableCell className="text-right font-bold text-emerald-600">
                                                        {formatINR(record.total_value || 0)}
                                                    </TableCell>
                                                    <TableCell>
                                                        <Badge variant="default" className="capitalize font-normal">
                                                            {record.status?.replace('_', ' ')}
                                                        </Badge>
                                                    </TableCell>
                                                </TableRow>
                                            ))
                                        )}
                                    </TableBody>
                                </Table>
                            </div>
                        </CardContent>
                    </Card>
                </TabsContent>
            </Tabs>
        </div>
    )
}
