"use client"

import { useState } from "react"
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
import { AlertTriangle, Package, Calendar, DollarSign, AlertCircle, CheckCircle2, Shield, Camera, FileText } from "lucide-react"
import { formatINR } from "@/lib/currency"

interface LossDamageFormProps {
  products: Product[]
  userId: string
  userRole: string
}

export function LossDamageForm({ products, userId, userRole }: LossDamageFormProps) {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null)
  const [formData, setFormData] = useState({
    product_id: "",
    quantity: "",
    loss_type: "", // theft, damage, missing, expired
    incident_date: new Date().toISOString().split("T")[0],
    discovery_date: new Date().toISOString().split("T")[0],
    mfg_date: "", // Manufacturing date (for expired items)
    exp_date: "", // Expiry date (for expired items)
    report_date: new Date().toISOString().split("T")[0], // Date when loss was reported
    proof_type: "", // cctv, physical_inspection, inventory_count, customer_complaint
    proof_reference: "",
    police_complaint: false,
    complaint_number: "",
    responsible_party: "", // unknown, staff, vendor, customer, natural
    staff_name: "",
    description: "",
    action_taken: "",
    notes: "",
  })

  // Check if user has permission
  const hasPermission = userRole === "manager" || userRole === "owner" || userRole === "admin"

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
  const lossValue = quantity * dp
  const mrpValue = quantity * mrp
  const potentialProfit = mrpValue - lossValue

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError(null)
    setSuccess(false)

    // Permission check
    if (!hasPermission) {
      setError("Access Denied: Only Manager/Owner can enter loss/damage entries")
      setIsLoading(false)
      return
    }

    // Validation
    if (!formData.product_id || !formData.quantity || !formData.loss_type || !formData.proof_type) {
      setError("Please fill in all required fields including proof type")
      setIsLoading(false)
      return
    }

    try {
      // Insert loss/damage entry
      const { error: insertError } = await supabase.from("loss_damage_stock").insert({
        product_id: formData.product_id,
        quantity_lost: parseFloat(formData.quantity),
        loss_type: formData.loss_type,
        incident_date: formData.incident_date,
        discovery_date: formData.discovery_date,
        mfg_date: formData.mfg_date || null,
        exp_date: formData.exp_date || null,
        report_date: formData.report_date,
        proof_type: formData.proof_type,
        proof_reference: formData.proof_reference || null,
        police_complaint: formData.police_complaint,
        complaint_number: formData.complaint_number || null,
        responsible_party: formData.responsible_party || "unknown",
        staff_name: formData.staff_name || null,
        unit_cost: dp,
        total_loss_value: lossValue,
        mrp_value: mrpValue,
        potential_profit_loss: potentialProfit,
        description: formData.description || null,
        action_taken: formData.action_taken || null,
        notes: formData.notes || null,
        reported_by: userId,
        status: "confirmed", // confirmed, investigating, resolved, written_off
      })

      if (insertError) throw insertError

      setSuccess(true)
      // Reset form
      setFormData({
        product_id: "",
        quantity: "",
        mfg_date: "",
        exp_date: "",
        report_date: new Date().toISOString().split("T")[0],
        loss_type: "",
        incident_date: new Date().toISOString().split("T")[0],
        discovery_date: new Date().toISOString().split("T")[0],
        proof_type: "",
        proof_reference: "",
        police_complaint: false,
        complaint_number: "",
        responsible_party: "",
        staff_name: "",
        description: "",
        action_taken: "",
        notes: "",
      })
      setSelectedProduct(null)

      // Refresh page after 1.5 seconds
      setTimeout(() => {
        router.refresh()
      }, 1500)
    } catch (err: any) {
      setError(err.message || "Failed to add loss/damage entry")
    } finally {
      setIsLoading(false)
    }
  }

  // Show access denied if no permission
  if (!hasPermission) {
    return (
      <Card className="border-2 border-red-300">
        <CardContent className="p-8">
          <div className="flex flex-col items-center justify-center space-y-4">
            <Shield className="h-16 w-16 text-red-600" />
            <div className="text-center">
              <h3 className="text-xl font-bold text-red-900">Access Denied</h3>
              <p className="text-red-700 mt-2">
                Only Manager or Owner can enter loss/damage entries.
              </p>
              <p className="text-sm text-red-600 mt-1">
                Your role: <Badge variant="outline">{userRole}</Badge>
              </p>
            </div>
            <Button variant="outline" onClick={() => router.back()}>
              Go Back
            </Button>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="border-l-4 border-l-red-400">
      <CardHeader className="bg-gradient-to-r from-slate-50 to-slate-100 pb-4">
        <div className="flex items-start justify-between">
          <div>
            <CardTitle className="text-base font-medium text-slate-800 flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-red-600" />
              Missing / Theft / Damage Entry
            </CardTitle>
            <CardDescription className="mt-2 text-sm">
              <strong className="text-red-700">MANAGER/OWNER ONLY:</strong> Enter only after
              confirmation with CCTV or physical proof.
            </CardDescription>
          </div>
          <Badge variant="outline" className="bg-red-50 text-red-800 border-red-300">
            Restricted Access
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-6 pt-6">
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
                Quantity Lost <span className="text-red-600">*</span>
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
            <div className="grid grid-cols-3 gap-4 p-4 bg-red-50 rounded-lg border-2 border-red-200">
              <div>
                <p className="text-xs text-red-700 font-medium">Loss Value (DP)</p>
                <p className="font-bold text-lg text-red-900">{formatINR(lossValue)}</p>
              </div>
              <div>
                <p className="text-xs text-red-700 font-medium">MRP Value</p>
                <p className="font-bold text-lg text-red-900">{formatINR(mrpValue)}</p>
              </div>
              <div>
                <p className="text-xs text-red-700 font-medium">Potential Profit Loss</p>
                <p className="font-bold text-lg text-red-900">{formatINR(potentialProfit)}</p>
              </div>
            </div>
          )}

          {/* Product Info Display */}
          {selectedProduct && (
            <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
              <p className="text-sm text-blue-900">
                <strong>Product Code:</strong> {selectedProduct.product_code || "N/A"} • 
                <strong className="ml-2">Category:</strong> {selectedProduct.category || "N/A"}
              </p>
            </div>
          )}
        </div>

        {/* Loss Type & Dates */}
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="loss_type">
                Loss Type <span className="text-red-600">*</span>
              </Label>
              <Select value={formData.loss_type} onValueChange={(value) => setFormData({ ...formData, loss_type: value })}>
                <SelectTrigger>
                  <SelectValue placeholder="Select loss type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="theft">Theft / Stolen</SelectItem>
                  <SelectItem value="damage">Physical Damage</SelectItem>
                  <SelectItem value="missing">Missing / Unaccounted</SelectItem>
                  <SelectItem value="expired">Expired (Undetected)</SelectItem>
                  <SelectItem value="vendor_shortage">Vendor Shortage</SelectItem>
                  <SelectItem value="natural_disaster">Natural Disaster</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="report_date" className="flex items-center gap-2">
                <Calendar className="h-4 w-4" />
                Report Date <span className="text-red-600">*</span>
              </Label>
              <Input
                id="report_date"
                type="date"
                value={formData.report_date}
                onChange={(e) => setFormData({ ...formData, report_date: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="discovery_date">
                Discovery Date <span className="text-red-600">*</span>
              </Label>
              <Input
                id="discovery_date"
                type="date"
                value={formData.discovery_date}
                onChange={(e) => setFormData({ ...formData, discovery_date: e.target.value })}
              />
            </div>
          </div>

          {/* Expiry Details - Show only for expired items */}
          {formData.loss_type === "expired" && (
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg space-y-4">
              <Label className="text-base font-semibold text-amber-900">
                Expiry Details (Required for Expired Items)
              </Label>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="mfg_date">
                    Manufacturing Date <span className="text-red-600">*</span>
                  </Label>
                  <Input
                    id="mfg_date"
                    type="date"
                    value={formData.mfg_date}
                    onChange={(e) => setFormData({ ...formData, mfg_date: e.target.value })}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="exp_date">
                    Expiry Date <span className="text-red-600">*</span>
                  </Label>
                  <Input
                    id="exp_date"
                    type="date"
                    value={formData.exp_date}
                    onChange={(e) => setFormData({ ...formData, exp_date: e.target.value })}
                  />
                </div>
              </div>

              {formData.exp_date && (
                <div className="p-3 bg-white border border-orange-300 rounded">
                  <p className="text-sm text-orange-900">
                    <strong>Days Since Expiry:</strong>{" "}
                    {Math.floor(
                      (new Date(formData.report_date).getTime() - new Date(formData.exp_date).getTime()) /
                        (1000 * 60 * 60 * 24)
                    )}{" "}
                    days
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Proof Section */}
        <div className="space-y-4 p-4 bg-slate-50 rounded-lg border border-slate-200">
          <Label className="text-base font-semibold flex items-center gap-2 text-slate-800">
            <Camera className="h-4 w-4" />
            Proof & Evidence (Required)
          </Label>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="proof_type">
                Proof Type <span className="text-red-600">*</span>
              </Label>
              <Select value={formData.proof_type} onValueChange={(value) => setFormData({ ...formData, proof_type: value })}>
                <SelectTrigger>
                  <SelectValue placeholder="Select proof type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="cctv">CCTV Footage</SelectItem>
                  <SelectItem value="physical_inspection">Physical Inspection</SelectItem>
                  <SelectItem value="inventory_count">Inventory Count</SelectItem>
                  <SelectItem value="customer_complaint">Customer Complaint</SelectItem>
                  <SelectItem value="vendor_acknowledgement">Vendor Acknowledgement</SelectItem>
                  <SelectItem value="witness_statement">Witness Statement</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="proof_reference">Proof Reference / File Number</Label>
              <Input
                id="proof_reference"
                value={formData.proof_reference}
                onChange={(e) => setFormData({ ...formData, proof_reference: e.target.value })}
                placeholder="e.g., CCTV-2026-001, FIR-123"
              />
            </div>
          </div>
        </div>

        {/* Police Complaint */}
        <div className="space-y-4 p-4 bg-slate-50 rounded-lg border border-slate-200">
          <div className="flex items-center space-x-3">
            <input
              type="checkbox"
              id="police_complaint"
              checked={formData.police_complaint}
              onChange={(e) => setFormData({ ...formData, police_complaint: e.target.checked })}
              className="h-4 w-4 rounded border-slate-300"
            />
            <Label htmlFor="police_complaint" className="font-medium cursor-pointer">
              Police complaint filed
            </Label>
          </div>

          {formData.police_complaint && (
            <div className="space-y-2">
              <Label htmlFor="complaint_number">
                FIR / Complaint Number <span className="text-red-600">*</span>
              </Label>
              <Input
                id="complaint_number"
                value={formData.complaint_number}
                onChange={(e) => setFormData({ ...formData, complaint_number: e.target.value })}
                placeholder="FIR number or complaint reference"
              />
            </div>
          )}
        </div>

        {/* Responsible Party */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="responsible_party">Responsible Party (If Known)</Label>
            <Select
              value={formData.responsible_party}
              onValueChange={(value) => setFormData({ ...formData, responsible_party: value })}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select if known" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="unknown">Unknown</SelectItem>
                <SelectItem value="staff">Internal Staff</SelectItem>
                <SelectItem value="vendor">Vendor/Supplier</SelectItem>
                <SelectItem value="customer">Customer</SelectItem>
                <SelectItem value="natural">Natural Cause</SelectItem>
                <SelectItem value="external">External Theft</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {formData.responsible_party === "staff" && (
            <div className="space-y-2">
              <Label htmlFor="staff_name">
                Staff Name <span className="text-red-600">*</span>
              </Label>
              <Input
                id="staff_name"
                value={formData.staff_name}
                onChange={(e) => setFormData({ ...formData, staff_name: e.target.value })}
                placeholder="Staff member name"
              />
            </div>
          )}
        </div>

        {/* Description & Action Taken */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="description">Detailed Description</Label>
            <Textarea
              id="description"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Describe the incident in detail..."
              rows={4}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="action_taken">Action Taken</Label>
            <Textarea
              id="action_taken"
              value={formData.action_taken}
              onChange={(e) => setFormData({ ...formData, action_taken: e.target.value })}
              placeholder="What actions were taken after discovery..."
              rows={4}
            />
          </div>
        </div>

        {/* Additional Notes */}
        <div className="space-y-2">
          <Label htmlFor="notes">Additional Notes</Label>
          <Textarea
            id="notes"
            value={formData.notes}
            onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
            placeholder="Any additional information..."
            rows={2}
          />
        </div>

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
            <p className="text-sm text-green-900">Loss/damage entry recorded successfully!</p>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex gap-3 pt-4 border-t">
          <Button type="button" variant="outline" onClick={() => router.back()} disabled={isLoading}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={isLoading} className="flex-1 bg-red-600 hover:bg-red-700">
            {isLoading ? "Recording..." : "Record Loss/Damage Entry"}
          </Button>
        </div>

        {/* Info Box */}
        <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
          <p className="text-sm text-slate-700">
            <strong>Manager/Owner Only:</strong> This entry requires manager or owner privileges
            and proper evidence.
          </p>
          <p className="text-sm text-slate-700">
            <strong>Auto-Reflected in Audit:</strong> This entry will be automatically tagged as
            "Theft/Damage" in audit calculations.
          </p>
          <p className="text-sm text-slate-700">
            <strong>Financial Impact:</strong> Total loss value is calculated at DP (purchase
            price), potential profit loss shown for reference.
          </p>
          <p className="text-sm text-slate-700">
            <strong>Staff Cannot Edit:</strong> Once submitted, only managers can modify these
            entries for security purposes.
          </p>
        </div>
      </CardContent>
    </Card>
  )
}
