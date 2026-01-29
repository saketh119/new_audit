"use client"

import { useEffect, useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
    PieChart,
    Pie,
    Cell,
    ResponsiveContainer,
    Legend,
    Tooltip,
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid
} from "recharts"
import { BarChart3, Loader2 } from "lucide-react"

interface AnalyticsData {
    unbilled: {
        pending: number
        billed: number
        partial: number
        returned: number
        cancelled: number
        total: number
        all_time_total: number
    }
    customer_due: {
        pending: number
        partially_fulfilled: number
        fully_fulfilled: number
        total: number
        all_time_total: number
    }
    warehouse: {
        pending: number
        received: number
        partial: number
        cancelled: number
        total: number
        all_time_total: number
    }
    comparison: Array<{ name: string; count: number }>
    debug?: {
        db_now: string
        filter_start: string
    }
}

const COLORS = ["#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#ec4899"]

export function DashboardCharts({ period = "30d" }: { period?: string }) {
    const [data, setData] = useState<AnalyticsData | null>(null)
    const [isLoading, setIsLoading] = useState(true)

    useEffect(() => {
        async function fetchAnalytics() {
            try {
                // Convert period string to days
                let days = 30
                if (period === "today") days = 1
                if (period === "7d") days = 7
                if (period === "90d") days = 90
                if (period === "all") days = -1 // Signal for all time

                const response = await fetch(`/api/dashboard-analytics?days=${days}`, { cache: 'no-store' })
                const result = await response.json()
                if (result.data) {
                    setData(result.data)
                }
            } catch (error) {
                console.error("Error fetching analytics:", error)
            } finally {
                setIsLoading(false)
            }
        }
        fetchAnalytics()
    }, [period])

    if (isLoading) {
        return (
            <div className="flex items-center justify-center h-64">
                <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
            </div>
        )
    }

    if (!data) return null

    const getPeriodLabel = () => {
        if (period === "today") return "Today"
        if (period === "7d") return "Last 7 Days"
        if (period === "90d") return "Last 90 Days"
        if (period === "all") return "All Time"
        return "Last 30 Days"
    }


    const unbilledData = [
        { name: "Pending", count: data.unbilled.pending },
        { name: "Billed", count: data.unbilled.billed },
        { name: "Partial", count: data.unbilled.partial },
        { name: "Returned", count: data.unbilled.returned },
        { name: "Cancelled", count: data.unbilled.cancelled },
    ].filter(d => d.count > 0)

    const customerDueData = [
        { name: "Pending", count: data.customer_due.pending },
        { name: "Partial", count: data.customer_due.partially_fulfilled },
        { name: "Fulfilled", count: data.customer_due.fully_fulfilled },
    ].filter(d => d.count > 0)

    const warehouseData = [
        { name: "Ordered", count: data.warehouse.pending },
        { name: "Received", count: data.warehouse.received },
        { name: "Partial", count: data.warehouse.partial },
        { name: "Cancelled", count: data.warehouse.cancelled },
    ].filter(d => d.count > 0)

    return (
        <div className="space-y-6">
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
                {/* Module Comparison */}
                <Card className="lg:col-span-2">
                    <CardHeader>
                        <CardTitle className="text-sm font-semibold uppercase tracking-wider text-slate-500">Record Volume Comparison</CardTitle>
                        <CardDescription>Total records ({getPeriodLabel()})</CardDescription>
                    </CardHeader>
                    <CardContent className="h-[300px] flex flex-col items-center justify-center">
                        {data.comparison.some(d => d.count > 0) ? (
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={data.comparison}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                                    <XAxis dataKey="name" fontSize={12} tickLine={false} axisLine={false} />
                                    <YAxis fontSize={12} tickLine={false} axisLine={false} />
                                    <Tooltip
                                        contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                                        cursor={{ fill: '#f8fafc' }}
                                        formatter={(value: number) => [value, "Count"]}
                                    />
                                    <Bar dataKey="count" fill="#3b82f6" radius={[4, 4, 0, 0]} barSize={40} />
                                </BarChart>
                            </ResponsiveContainer>
                        ) : (
                            <div className="text-slate-400 text-sm flex flex-col items-center gap-2">
                                <BarChart3 className="h-10 w-10 opacity-20" />
                                <p>No records found for this period</p>
                            </div>
                        )}
                    </CardContent>
                </Card>

                {/* Unbilled Status Pie */}
                <Card>
                    <CardHeader>
                        <CardTitle className="text-sm font-semibold uppercase tracking-wider text-slate-500">Unbilled Stock Status</CardTitle>
                        <CardDescription>{getPeriodLabel()} distribution</CardDescription>
                    </CardHeader>
                    <CardContent className="h-[300px] flex flex-col items-center justify-center">
                        {unbilledData.length > 0 ? (
                            <ResponsiveContainer width="100%" height="100%">
                                <PieChart>
                                    <Pie
                                        data={unbilledData}
                                        cx="50%"
                                        cy="50%"
                                        innerRadius={60}
                                        outerRadius={80}
                                        paddingAngle={5}
                                        dataKey="count"
                                    >
                                        {unbilledData.map((entry, index) => (
                                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                        ))}
                                    </Pie>
                                    <Tooltip formatter={(value: number) => [value, "Count"]} />
                                    <Legend layout="horizontal" verticalAlign="bottom" align="center" wrapperStyle={{ fontSize: '10px' }} />
                                </PieChart>
                            </ResponsiveContainer>
                        ) : (
                            <p className="text-slate-400 text-xs">No active records</p>
                        )}
                    </CardContent>
                </Card>

                {/* Customer Due Status Pie */}
                <Card>
                    <CardHeader>
                        <CardTitle className="text-sm font-semibold uppercase tracking-wider text-slate-500">Due Stock Status</CardTitle>
                        <CardDescription>{getPeriodLabel()} distribution</CardDescription>
                    </CardHeader>
                    <CardContent className="h-[300px] flex flex-col items-center justify-center">
                        {customerDueData.length > 0 ? (
                            <ResponsiveContainer width="100%" height="100%">
                                <PieChart>
                                    <Pie
                                        data={customerDueData}
                                        cx="50%"
                                        cy="50%"
                                        innerRadius={60}
                                        outerRadius={80}
                                        paddingAngle={5}
                                        dataKey="count"
                                    >
                                        {customerDueData.map((entry, index) => (
                                            <Cell key={`cell-${index}`} fill={COLORS[(index + 2) % COLORS.length]} />
                                        ))}
                                    </Pie>
                                    <Tooltip formatter={(value: number) => [value, "Count"]} />
                                    <Legend layout="horizontal" verticalAlign="bottom" align="center" wrapperStyle={{ fontSize: '10px' }} />
                                </PieChart>
                            </ResponsiveContainer>
                        ) : (
                            <p className="text-slate-400 text-xs">No active records</p>
                        )}
                    </CardContent>
                </Card>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
                {/* Warehouse Orders Status Pie - Removed as requested */}


                {/* Summary Insights */}
                <Card className="bg-slate-50/50 border-dashed">
                    <CardHeader>
                        <CardTitle className="text-sm font-semibold uppercase tracking-wider text-slate-500">Module Insights</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="flex items-center justify-between p-3 bg-white rounded-lg border">
                            <div>
                                <p className="text-xs font-medium text-slate-500">Efficiency Rate</p>
                                <p className="text-xl font-bold text-slate-900">
                                    {data.unbilled.total > 0 ? ((data.unbilled.billed / data.unbilled.total) * 100).toFixed(1) : 0}%
                                </p>
                            </div>
                            <p className="text-[10px] text-slate-400">Unbilled to Billed Conversion</p>
                        </div>
                        <div className="flex items-center justify-between p-3 bg-white rounded-lg border">
                            <div>
                                <p className="text-xs font-medium text-slate-500">Fulfillment Rate</p>
                                <p className="text-xl font-bold text-slate-900">
                                    {data.customer_due.total > 0 ? ((data.customer_due.fully_fulfilled / data.customer_due.total) * 100).toFixed(1) : 0}%
                                </p>
                            </div>
                            <p className="text-[10px] text-slate-400">Due Stock Delivery Success</p>
                        </div>
                        <div className="flex items-center justify-between p-3 bg-white rounded-lg border">
                            <div>
                                <p className="text-xs font-medium text-slate-500">Order Completion</p>
                                <p className="text-xl font-bold text-slate-900">
                                    {data.warehouse.total > 0 ? ((data.warehouse.received / data.warehouse.total) * 100).toFixed(1) : 0}%
                                </p>
                            </div>
                            <p className="text-[10px] text-slate-400">Warehouse Receipt Progress</p>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </div>
    )
}
