"use client"

import { useState } from "react"
import { StoreExpenseForm } from "@/components/store-expense-form"
import { StoreExpensesTable } from "@/components/store-expenses-table"
import { StoreExpenseAdvanceForm } from "@/components/store-expense-advance-form"
import { StoreExpenseAdvancesTable } from "@/components/store-expense-advances-table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Receipt } from "lucide-react"
import { IndianRupee } from "@/components/ui/rupee-icon"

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
          <p className="page-description">Track and manage operational expenses & advance payments</p>
        </div>
      </div>

      <Tabs defaultValue="expenses" className="space-y-6">
        <TabsList className="grid w-full max-w-md grid-cols-2">
          <TabsTrigger value="expenses" className="flex items-center gap-2">
            <Receipt className="h-4 w-4" />
            Regular Expenses
          </TabsTrigger>
          <TabsTrigger value="advance" className="flex items-center gap-2">
            <IndianRupee className="h-4 w-4" />
            Advance Payments
          </TabsTrigger>
        </TabsList>

        <TabsContent value="expenses" className="space-y-6">
          <StoreExpenseForm onSuccess={handleSuccess} />
          <StoreExpensesTable refreshTrigger={refreshTrigger} />
        </TabsContent>

        <TabsContent value="advance" className="space-y-6">
          <StoreExpenseAdvanceForm onSuccess={handleSuccess} />
          <StoreExpenseAdvancesTable refreshTrigger={refreshTrigger} />
        </TabsContent>
      </Tabs>
    </div>
  )
}
