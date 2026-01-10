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
    <div className="space-y-8">
      <div className="page-header">
        <div>
          <h1 className="page-title">Store Expenses</h1>
          <p className="page-description">Track and manage operational expenses</p>
        </div>
      </div>

      <StoreExpenseForm onSuccess={handleSuccess} />
      <StoreExpensesTable refreshTrigger={refreshTrigger} />
    </div>
  )
}
