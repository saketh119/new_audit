"use client"

import { useState } from "react"
import { StoreExpenseForm } from "@/components/store-expense-form"
import { StoreExpensesTable } from "@/components/store-expenses-table"

export default function StoreExpensesPage() {
  const [refreshTrigger, setRefreshTrigger] = useState(0)

  const handleSuccess = () => {
    setRefreshTrigger((prev) => prev + 1)
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-slate-900">Store Expenses</h1>
        <p className="text-slate-600 mt-1">Track and manage operational expenses</p>
      </div>

      <StoreExpenseForm onSuccess={handleSuccess} />
      <StoreExpensesTable refreshTrigger={refreshTrigger} />
    </div>
  )
}
