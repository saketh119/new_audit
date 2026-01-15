"use client"

import { useState } from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { AlertCircle, FileText } from "lucide-react"

interface InvoiceNumberDialogProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: (invoiceNumber: string) => Promise<void>
  recordId: string
  customerName: string
}

export function InvoiceNumberDialog({
  isOpen,
  onClose,
  onConfirm,
  recordId,
  customerName,
}: InvoiceNumberDialogProps) {
  const [invoiceNumber, setInvoiceNumber] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleConfirm = async () => {
    if (!invoiceNumber.trim()) {
      setError("Please enter an invoice number")
      return
    }

    setLoading(true)
    setError(null)
    try {
      await onConfirm(invoiceNumber.trim())
      setInvoiceNumber("")
      onClose()
    } catch (err: any) {
      setError(err.message || "Error marking as billed")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-blue-600" />
            Mark as Billed
          </DialogTitle>
          <DialogDescription>
            Enter the invoice number for this billing transaction
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="rounded-lg bg-blue-50 border border-blue-200 p-3 flex gap-2">
            <AlertCircle className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
            <div className="text-sm text-blue-900">
              <p className="font-semibold">Customer: {customerName}</p>
              <p className="text-xs text-blue-700 mt-1">
                This will mark the record as billed and change status to closed
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="invoice-number" className="text-slate-700 font-semibold">
              Invoice Number <span className="text-red-500">*</span>
            </Label>
            <Input
              id="invoice-number"
              placeholder="e.g., INV-2026-001234"
              value={invoiceNumber}
              onChange={(e) => {
                setInvoiceNumber(e.target.value)
                setError(null)
              }}
              disabled={loading}
              className="font-mono"
              autoFocus
            />
            {error && <p className="text-sm text-red-600 flex items-center gap-1">
              <span className="text-red-500">•</span> {error}
            </p>}
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button
            onClick={handleConfirm}
            disabled={loading || !invoiceNumber.trim()}
            className="bg-green-600 hover:bg-green-700"
          >
            {loading ? "Processing..." : "Confirm Billing"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
