"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { supabase } from "@/lib/supabase/client"
import type { Product } from "@/lib/types"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { AlertTriangle, Search, User, Phone, Package, Calendar, AlertCircle, CheckCircle2 } from "lucide-react"
import { IndianRupee } from "@/components/ui/rupee-icon"
import { formatINR } from "@/lib/currency"

interface Customer {
  id: string
  name: string
  mobile: string
  total_unbilled_value: number
  limit_amount: number
}

interface UnbilledStockEnhancedFormProps {
  products: Product[]
  userId: string
}

export function UnbilledStockEnhancedForm({ products, userId }: UnbilledStockEnhancedFormProps) {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [searchCustomer, setSearchCustomer] = useState("")
  const [customers, setCustomers] = useState<Customer[]>([])
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null)
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null)
  const [formData, setFormData] = useState({
    customer_id: "",
    customer_name: "",
    mobile: "",
    product_id: "",
    quantity: "",
    given_date: new Date().toISOString().split("T")[0],
    notes: "",
  })

  // Search customers
  const handleCustomerSearch = async () => {
    if (!searchCustomer.trim()) return

    try {
      const { data, error } = await supabase
        .from("customers")
        .select("*, unbilled_stock(total_value)")
        .ilike("name", `%${searchCustomer}%`)
        .limit(10)

      if (error) throw error

      // Calculate total unbilled value for each customer
      const customersWithTotals = data?.map((customer: any) => ({
        id: customer.id,
        name: customer.name,
        mobile: customer.mobile || "",
        total_unbilled_value: customer.unbilled_stock?.reduce(
          (sum: number, item: any) => sum + (item.total_value || 0),
          0
        ) || 0,
        limit_amount: customer.credit_limit || 50000, // Default limit
      })) || []

      setCustomers(customersWithTotals)
    } catch (err) {
      console.error("Customer search error:", err)
    }
  }

  // Select customer
  const handleSelectCustomer = (customer: Customer) => {
    setSelectedCustomer(customer)
    setFormData({
      ...formData,
      customer_id: customer.id,
      customer_name: customer.name,
      mobile: customer.mobile,
    })
  }

  // Handle product selection
  const handleProductChange = (productId: string) => {
    const product = products.find((p) => p.id === productId)
    setSelectedProduct(product || null)
    setFormData({ ...formData, product_id: productId })
  }

  // Calculate values
  const quantity = parseFloat(formData.quantity) || 0
  const dp = selectedProduct?.distributor_price || 0
  const mrp = selectedProduct?.selling_price || 0
  const totalValue = quantity * dp
  const potentialMRP = quantity * mrp

  // Check if customer exceeds limit
  const remainingLimit = selectedCustomer
    ? selectedCustomer.limit_amount - selectedCustomer.total_unbilled_value - totalValue
    : 0
  const exceedsLimit = selectedCustomer ? remainingLimit < 0 : false

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError(null)
    setSuccess(false)

    // Validation
    if (!formData.customer_id || !formData.product_id || !formData.quantity) {
      setError("Please fill in all required fields")
      setIsLoading(false)
      return
    }

    if (exceedsLimit) {
      setError(`Customer limit exceeded! Remaining limit: ${formatINR(remainingLimit)}`)
      setIsLoading(false)
      return
    }

    try {
      // Insert unbilled stock
      const { error: insertError } = await supabase.from("unbilled_stock").insert({
        customer_id: formData.customer_id,
        product_id: formData.product_id,
        quantity: parseFloat(formData.quantity),
        unit_price: dp,
        total_value: totalValue,
        given_date: formData.given_date,
        notes: formData.notes || null,
        created_by: userId,
        status: "pending", // pending, billed, returned
      })

      if (insertError) throw insertError

      setSuccess(true)
      // Reset form
      setFormData({
        customer_id: "",
        customer_name: "",
        mobile: "",
        product_id: "",
        quantity: "",
        given_date: new Date().toISOString().split("T")[0],
        notes: "",
      })
      setSelectedCustomer(null)
      setSelectedProduct(null)

      // Refresh page after 1.5 seconds
      setTimeout(() => {
        router.refresh()
      }, 1500)
    } catch (err: any) {
      setError(err.message || "Failed to add unbilled stock")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Card className="border-l-4 border-l-amber-400">
      <CardHeader className="bg-gradient-to-r from-slate-50 to-slate-100 pb-4">
        <div className="flex items-start justify-between">
          <div>
            <CardTitle className="text-base font-medium text-slate-800 flex items-center gap-2">
              Unbilled / Due Stock Entry
            </CardTitle>
            <CardDescription className="mt-2 text-sm">
              <strong className="text-amber-700">CRITICAL:</strong> Enter stock at EVENT TIME
              (when stock is given without bill). NOT during audit.
            </CardDescription>
          </div>
          <Badge variant="outline" className="bg-amber-50 text-amber-800 border-amber-300">
            Event Time Entry
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-6 pt-6">
        {/* Customer Search Section */}
        <div className="space-y-4 p-4 bg-slate-50 rounded-lg border border-slate-200">
          <Label className="text-base font-semibold flex items-center gap-2">
            <User className="h-4 w-4" />
            Customer / Person Details
          </Label>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="search_customer">Search Customer</Label>
              <div className="flex gap-2">
                <Input
                  id="search_customer"
                  placeholder="Enter customer name..."
                  value={searchCustomer}
                  onChange={(e) => setSearchCustomer(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleCustomerSearch()}
                />
                <Button type="button" onClick={handleCustomerSearch} size="icon">
                  <Search className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="customer_name">
                Customer Name <span className="text-red-600">*</span>
              </Label>
              <Input
                id="customer_name"
                value={formData.customer_name}
                onChange={(e) => setFormData({ ...formData, customer_name: e.target.value })}
                placeholder="Customer name"
                disabled={!!selectedCustomer}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="mobile">
                Mobile Number <span className="text-red-600">*</span>
              </Label>
              <Input
                id="mobile"
                type="tel"
                value={formData.mobile}
                onChange={(e) => setFormData({ ...formData, mobile: e.target.value })}
                placeholder="Mobile number"
                disabled={!!selectedCustomer}
              />
            </div>
          </div>

          {/* Customer Search Results */}
          {customers.length > 0 && (
            <div className="space-y-2">
              <Label className="text-sm text-slate-600">Select from existing customers:</Label>
              <div className="grid gap-2 max-h-40 overflow-y-auto">
                {customers.map((customer) => (
                  <div
                    key={customer.id}
                    onClick={() => handleSelectCustomer(customer)}
                    className={`p-3 border rounded-lg cursor-pointer transition-colors ${
                      selectedCustomer?.id === customer.id
                        ? "bg-blue-100 border-blue-500"
                        : "bg-white hover:bg-slate-50 border-slate-200"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium">{customer.name}</p>
                        <p className="text-sm text-slate-600">{customer.mobile}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-medium">
                          Unbilled: {formatINR(customer.total_unbilled_value)}
                        </p>
                        <p className="text-xs text-slate-500">
                          Limit: {formatINR(customer.limit_amount)}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Selected Customer Info */}
          {selectedCustomer && (
            <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-slate-600">Total Unbilled Value:</p>
                  <p className="font-bold text-blue-900">
                    {formatINR(selectedCustomer.total_unbilled_value)}
                  </p>
                </div>
                <div>
                  <p className="text-slate-600">Credit Limit:</p>
                  <p className="font-bold text-blue-900">{formatINR(selectedCustomer.limit_amount)}</p>
                </div>
                <div className="col-span-2">
                  <p className="text-slate-600">Remaining Limit:</p>
                  <p
                    className={`font-bold text-lg ${
                      remainingLimit >= 0 ? "text-green-600" : "text-red-600"
                    }`}
                  >
                    {formatINR(Math.max(0, remainingLimit - totalValue))}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Product & Quantity Section */}
        <div className="space-y-4 p-4 bg-slate-50 rounded-lg border border-slate-200">
          <Label className="text-base font-semibold flex items-center gap-2">
            <Package className="h-4 w-4" />
            Product Details
          </Label>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="product">
                Product <span className="text-red-600">*</span>
              </Label>
              <Select value={formData.product_id} onValueChange={handleProductChange}>
                <SelectTrigger>
                  <SelectValue placeholder="Select product" />
                </SelectTrigger>
                <SelectContent>
                  {products.map((product) => (
                    <SelectItem key={product.id} value={product.id}>
                      {product.name} - {product.product_code || "N/A"}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="quantity">
                Quantity <span className="text-red-600">*</span>
              </Label>
              <Input
                id="quantity"
                type="number"
                step="0.01"
                value={formData.quantity}
                onChange={(e) => setFormData({ ...formData, quantity: e.target.value })}
                placeholder="0.00"
              />
            </div>
          </div>

          {/* Auto-calculated Values */}
          {selectedProduct && quantity > 0 && (
            <div className="grid grid-cols-3 gap-4 p-4 bg-white rounded-lg border border-slate-200">
              <div>
                <p className="text-xs text-slate-600">DP (Auto)</p>
                <p className="font-bold text-slate-900">{formatINR(dp)}</p>
              </div>
              <div>
                <p className="text-xs text-slate-600">Total Value (Auto)</p>
                <p className="font-bold text-blue-900">{formatINR(totalValue)}</p>
              </div>
              <div>
                <p className="text-xs text-slate-600">Potential MRP</p>
                <p className="font-bold text-green-900">{formatINR(potentialMRP)}</p>
              </div>
            </div>
          )}
        </div>

        {/* Date & Notes */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="given_date" className="flex items-center gap-2">
              <Calendar className="h-4 w-4" />
              Given Date <span className="text-red-600">*</span>
            </Label>
            <Input
              id="given_date"
              type="date"
              value={formData.given_date}
              onChange={(e) => setFormData({ ...formData, given_date: e.target.value })}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes">Notes (Optional)</Label>
            <Textarea
              id="notes"
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              placeholder="Additional notes..."
              rows={2}
            />
          </div>
        </div>

        {/* Warning if limit exceeded */}
        {exceedsLimit && (
          <div className="p-4 bg-red-50 border-2 border-red-300 rounded-lg flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-red-600 mt-0.5" />
            <div>
              <p className="font-semibold text-red-900">Credit Limit Exceeded!</p>
              <p className="text-sm text-red-700">
                This transaction will exceed the customer's credit limit by{" "}
                {formatINR(Math.abs(remainingLimit))}.
              </p>
            </div>
          </div>
        )}

        {/* Error/Success Messages */}
        {error && (
          <div className="p-4 bg-red-50 border border-red-200 rounded-lg flex items-start gap-3">
            <AlertCircle className="h-5 w-5 text-red-600 mt-0.5" />
            <p className="text-sm text-red-900">{error}</p>
          </div>
        )}

        {success && (
          <div className="p-4 bg-green-50 border border-green-200 rounded-lg flex items-start gap-3">
            <CheckCircle2 className="h-5 w-5 text-green-600 mt-0.5" />
            <p className="text-sm text-green-900">Unbilled stock entry added successfully!</p>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex gap-3 pt-4 border-t">
          <Button type="button" variant="outline" onClick={() => router.back()} disabled={isLoading}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={isLoading || exceedsLimit} className="flex-1">
            {isLoading ? "Adding..." : "Add Unbilled Stock"}
          </Button>
        </div>

        {/* Info Box */}
        <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg">
          <p className="text-sm text-slate-700">
            <strong>Note:</strong> This entry will be automatically fetched during audit. When this
            stock is billed in your billing software, remember to mark it as billed to remove it from
            this list.
          </p>
        </div>
      </CardContent>
    </Card>
  )
}
