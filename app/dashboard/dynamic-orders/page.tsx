"use client"

import { SimpleTabs } from "@/components/simple-tabs"
import { DynamicOrderForm } from "@/components/dynamic-order-form"
import { DynamicOrdersTrackingTable } from "@/components/dynamic-orders-tracking-table"
import { DynamicOrderReceiptForm } from "@/components/dynamic-order-receipt-form"

export default function DynamicOrdersPage() {
  return (
    <div className="container mx-auto py-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Track Dynamic Orders</h1>
        <p className="text-slate-600 mt-1">
          Manage warehouse orders from placement to stock receipt with validation
        </p>
      </div>

      <SimpleTabs
        defaultValue="create"
        tabs={[
          {
            value: "create",
            label: "Create Order",
            content: <DynamicOrderForm />
          },
          {
            value: "track",
            label: "Track Orders",
            content: <DynamicOrdersTrackingTable />
          },
          {
            value: "receipt",
            label: "Record Receipt",
            content: <DynamicOrderReceiptForm />
          }
        ]}
      />
    </div>
  )
}
