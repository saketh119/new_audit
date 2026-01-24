"use client"

import { useState, useEffect } from "react"
import { supabase } from "@/lib/supabase/client"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { formatINR } from "@/lib/currency"
import { Calendar, User, IndianRupee, Eye } from "lucide-react"
import { Button } from "@/components/ui/button"
import Link from "next/link"

export default function SalaryTransactionsPage() {
    const [transactions, setTransactions] = useState<any[]>([])
    const [isLoading, setIsLoading] = useState(true)

    useEffect(() => {
        async function loadTransactions() {
            try {
                const { data, error } = await supabase
                    .from("salary_transactions")
                    .select(`
            *,
            staff:staff_id (
              name,
              employee_code,
              designation
            )
          `)
                    .order("year", { ascending: false })
                    .order("month", { ascending: false })
                    .order("created_at", { ascending: false })

                if (error) throw error
                setTransactions(data || [])
            } catch (error) {
                console.error("Error loading salary transactions:", error)
            } finally {
                setIsLoading(false)
            }
        }

        loadTransactions()
    }, [])

    const getMonthName = (month: number) => {
        return new Date(2000, month - 1, 1).toLocaleDateString("en-US", { month: "long" })
    }

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold text-slate-900">Salary Transactions</h1>
                    <p className="text-slate-600 mt-1">History of all processed salaries</p>
                </div>
                <Link href="/dashboard/salary/process">
                    <Button className="bg-blue-600 hover:bg-blue-700">
                        <IndianRupee className="h-4 w-4 mr-2" />
                        Process New Salary
                    </Button>
                </Link>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle className="text-lg font-semibold">Processed Records</CardTitle>
                    <CardDescription>View and manage staff salary payments</CardDescription>
                </CardHeader>
                <CardContent>
                    {isLoading ? (
                        <div className="py-8 text-center text-slate-500">Loading transactions...</div>
                    ) : transactions.length === 0 ? (
                        <div className="py-8 text-center text-slate-500">No salary transactions found.</div>
                    ) : (
                        <div className="overflow-x-auto">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Staff Member</TableHead>
                                        <TableHead>Period</TableHead>
                                        <TableHead>Gross Salary</TableHead>
                                        <TableHead>Deductions</TableHead>
                                        <TableHead>Net Salary</TableHead>
                                        <TableHead>Payment Date</TableHead>
                                        <TableHead>Status</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {transactions.map((txn) => (
                                        <TableRow key={txn.id}>
                                            <TableCell>
                                                <div className="font-medium text-slate-900">{txn.staff?.name || "Unknown"}</div>
                                                <div className="text-xs text-slate-500 font-mono">{txn.staff?.employee_code || "No Code"}</div>
                                            </TableCell>
                                            <TableCell>
                                                <div className="flex items-center gap-1.5 text-slate-600">
                                                    <Calendar className="h-3.5 w-3.5" />
                                                    <span>{getMonthName(txn.month)} {txn.year}</span>
                                                </div>
                                            </TableCell>
                                            <TableCell>{formatINR(txn.gross_salary)}</TableCell>
                                            <TableCell className="text-red-600">
                                                -{formatINR((txn.advance_deduction || 0) + (txn.other_deductions || 0))}
                                            </TableCell>
                                            <TableCell className="font-bold text-slate-900">{formatINR(txn.net_salary)}</TableCell>
                                            <TableCell>
                                                <div className="text-sm text-slate-600">
                                                    {txn.payment_date ? new Date(txn.payment_date).toLocaleDateString() : "-"}
                                                </div>
                                                <div className="text-xs text-slate-400 uppercase">{txn.payment_method?.replace("_", " ")}</div>
                                            </TableCell>
                                            <TableCell>
                                                <Badge variant={txn.payment_status === "paid" ? "default" : "secondary"}>
                                                    {txn.payment_status?.toUpperCase()}
                                                </Badge>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    )
}
