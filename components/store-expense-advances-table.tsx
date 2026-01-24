"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Trash2, Calendar } from "lucide-react"
import { toast } from "sonner"

interface AdvancePayment {
    id: string
    category: string
    amount: number
    for_month: string
    payment_date: string
    notes: string | null
    created_at: string
}

interface StoreExpenseAdvancesTableProps {
    refreshTrigger?: number
}

const CATEGORY_LABELS: Record<string, string> = {
    rent: "Rent",
    electricity: "Electricity",
    water: "Water",
    salaries: "Salaries",
    maintenance: "Maintenance",
    transport: "Transport",
    packaging: "Packaging",
    marketing: "Marketing",
    office_supplies: "Office Supplies",
    telephone: "Telephone",
    internet: "Internet",
    insurance: "Insurance",
    taxes: "Taxes",
    miscellaneous: "Miscellaneous",
    other: "Other",
}

export function StoreExpenseAdvancesTable({ refreshTrigger }: StoreExpenseAdvancesTableProps) {
    const [advances, setAdvances] = useState<AdvancePayment[]>([])
    const [isLoading, setIsLoading] = useState(true)

    useEffect(() => {
        fetchAdvances()
    }, [refreshTrigger])

    const fetchAdvances = async () => {
        try {
            const response = await fetch("/api/store-expenses/advance")
            if (!response.ok) throw new Error("Failed to fetch")
            const data = await response.json()
            setAdvances(data)
        } catch (error) {
            console.error("Error fetching advances:", error)
        } finally {
            setIsLoading(false)
        }
    }

    const handleDelete = async (id: string) => {
        if (!confirm("Are you sure you want to delete this advance payment?")) return

        try {
            const response = await fetch(`/api/store-expenses/advance?id=${id}`, {
                method: "DELETE",
            })

            if (!response.ok) {
                const error = await response.json()
                throw new Error(error.error || "Failed to delete")
            }

            toast.success("Advance payment deleted")
            fetchAdvances()
        } catch (error) {
            console.error("Error deleting advance:", error)
            toast.error(error instanceof Error ? error.message : "Failed to delete")
        }
    }

    const formatMonth = (monthStr: string) => {
        const [year, month] = monthStr.split("-")
        const date = new Date(parseInt(year), parseInt(month) - 1)
        return date.toLocaleDateString("en-US", { month: "long", year: "numeric" })
    }

    if (isLoading) {
        return (
            <Card>
                <CardContent className="py-8 text-center text-slate-500">
                    Loading advance payments...
                </CardContent>
            </Card>
        )
    }

    if (advances.length === 0) {
        return (
            <Card>
                <CardContent className="py-8 text-center text-slate-500">
                    No advance payments recorded yet.
                </CardContent>
            </Card>
        )
    }

    return (
        <Card>
            <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                    <Calendar className="h-5 w-5" />
                    Advance Payments ({advances.length})
                </CardTitle>
            </CardHeader>
            <CardContent>
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="border-b bg-slate-50">
                                <th className="text-left p-3 font-medium">Category</th>
                                <th className="text-left p-3 font-medium">Expense Month</th>
                                <th className="text-right p-3 font-medium">Amount Paid</th>
                                <th className="text-left p-3 font-medium">Paid On</th>
                                <th className="text-left p-3 font-medium">Notes</th>
                                <th className="text-center p-3 font-medium w-16"></th>
                            </tr>
                        </thead>
                        <tbody>
                            {advances.map((advance) => (
                                <tr key={advance.id} className="border-b hover:bg-slate-50">
                                    <td className="p-3 font-medium">
                                        {CATEGORY_LABELS[advance.category] || advance.category}
                                    </td>
                                    <td className="p-3">{formatMonth(advance.for_month)}</td>
                                    <td className="p-3 text-right font-semibold text-green-600">
                                        ₹{advance.amount.toLocaleString()}
                                    </td>
                                    <td className="p-3 text-slate-600">
                                        {new Date(advance.payment_date).toLocaleDateString("en-IN", {
                                            day: "numeric",
                                            month: "short",
                                            year: "numeric"
                                        })}
                                    </td>
                                    <td className="p-3 text-slate-500 text-xs max-w-[150px] truncate">
                                        {advance.notes || "-"}
                                    </td>
                                    <td className="p-3 text-center">
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            className="h-8 w-8 text-red-600 hover:text-red-700 hover:bg-red-50"
                                            onClick={() => handleDelete(advance.id)}
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </Button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </CardContent>
        </Card>
    )
}
