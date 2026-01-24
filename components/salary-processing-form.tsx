"use client"

import { useState, useEffect, useMemo } from "react"
import { useRouter } from "next/navigation"
import { supabase } from "@/lib/supabase/client"
import type { Staff, SalaryAdvance, StaffUsageDeduction } from "@/lib/types"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Calculator, Calendar, Save, AlertTriangle, User } from "lucide-react"
import { IndianRupee } from "@/components/ui/rupee-icon"
import { formatINR } from "@/lib/currency"
import { toast } from "sonner"

interface SalaryProcessingFormProps {
  staff: Staff[]
  userId: string
}

export function SalaryProcessingForm({ staff, userId }: SalaryProcessingFormProps) {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)
  const [selectedStaff, setSelectedStaff] = useState<Staff | null>(null)
  const [pendingAdvances, setPendingAdvances] = useState<SalaryAdvance[]>([])
  const [selectedAdvances, setSelectedAdvances] = useState<string[]>([])
  const [pendingDeductions, setPendingDeductions] = useState<StaffUsageDeduction[]>([])
  const [selectedDeductions, setSelectedDeductions] = useState<string[]>([])

  const currentDate = new Date()
  const currentMonth = currentDate.getMonth() + 1
  const currentYear = currentDate.getFullYear()

  const [formData, setFormData] = useState({
    staff_id: "",
    month: currentMonth.toString(),
    year: currentYear.toString(),
    total_days: "30",
    working_days: "30",
    leaves_taken: "0",
    incentive: "0",
    overtime_amount: "0",
    bonus_amount: "0",
    other_deductions: "0",
    other_deduction_reason: "",
    other_deduction_date: "",
    payment_method: "bank_transfer",
    payment_date: new Date().toISOString().split("T")[0],
    remarks: "",
  })

  // Load staff and get pending advances and deductions
  useEffect(() => {
    if (formData.staff_id) {
      const staff = staffList.find((s) => s.id === formData.staff_id)
      setSelectedStaff(staff || null)

      // Auto-load incentive from staff record
      if (staff) {
        setFormData(prev => ({ ...prev, incentive: (staff.incentive || 0).toString() }))
      }

      // Load pending advances and deductions
      loadPendingAdvances(formData.staff_id)
      loadPendingDeductions(formData.staff_id)
    } else {
      setSelectedStaff(null)
      setPendingAdvances([])
      setPendingDeductions([])
    }
  }, [formData.staff_id])

  const loadPendingAdvances = async (staffId: string) => {
    try {
      const { data, error } = await supabase
        .from("salary_advances")
        .select("*")
        .eq("staff_id", staffId)
        .in("repayment_status", ["pending", "partial"])
        .order("advance_date", { ascending: true })

      if (error) throw error
      setPendingAdvances(data || [])
    } catch (err) {
      console.error("Failed to load advances:", err)
    }
  }

  const loadPendingDeductions = async (staffId: string) => {
    try {
      const [existingRes, usageRes] = await Promise.all([
        supabase
          .from("staff_usage_deductions")
          .select("id, staff_usage_id, status")
          .eq("staff_id", staffId),
        supabase
          .from("staff_usage")
          .select(`
            id,
            staff_id,
            usage_date,
            purpose:reason,
            reference_code,
            recovery_method,
            billing_status,
            billing_method,
            return_status,
            total_value,
            final_bill_amount,
            advance_amount,
            total_return_value,
            total_returned_value,
            total_paid_amount,
            remaining_due,
            status,
            products(name)
          `)
          .eq("staff_id", staffId)
          .in("status", ["approved", "pending"])
          .neq("return_status", "full_return")
          // Find records with salary deduction recovery OR marked as deducted in billing
          .or("recovery_method.eq.salary_deduction,billing_method.eq.deducted"),
      ])

      if (existingRes.error) throw existingRes.error
      if (usageRes.error) throw usageRes.error

      const existingUsageIds = new Set((existingRes.data || []).map((d: any) => d.staff_usage_id))

      const newDeductionRows = (usageRes.data || [])
        .filter((usage: any) => !existingUsageIds.has(usage.id))
        .map((usage: any) => {
          // Re-calculate the most accurate due amount
          const totalValue = parseFloat(usage.final_bill_amount || usage.total_value || 0)
          const advance = parseFloat(usage.advance_amount || 0)
          const returns = parseFloat(usage.total_return_value || usage.total_returned_value || 0)
          const paid = parseFloat(usage.total_paid_amount || 0)

          // Fallback calculation
          const calcDue = totalValue - advance - returns - paid
          // HANDLE NEGATIVE VALUES: If DB has -155.00 but it's marked as 'deducted', 
          // we treat it as a positive deduction of 155.00
          const dbRemainingDue = Math.abs(parseFloat(usage.remaining_due || 0))

          // If explicitly marked for deduction, we use the absolute value from DB if it exists,
          // otherwise we use our calculated due amount.
          const deductionAmount = Math.max(0, dbRemainingDue > 0 ? dbRemainingDue : calcDue)

          console.log(`Deduction item ${usage.id}: total=${totalValue}, dbRemDue=${usage.remaining_due}, calcDue=${calcDue}, final=${deductionAmount}`)

          return {
            staff_id: staffId,
            staff_usage_id: usage.id,
            deduction_amount: deductionAmount,
            deduction_date: usage.usage_date,
            status: "pending",
            created_by: userId,
          }
        })
        .filter((row: any) => row.deduction_amount > 0)

      console.log("Salary Processing - Pending Deductions Found:", usageRes.data?.length || 0)
      console.log("Salary Processing - New Deductions for DB:", newDeductionRows.length)

      if (newDeductionRows.length > 0) {
        const { error: insertError } = await supabase
          .from("staff_usage_deductions")
          .insert(newDeductionRows)

        if (insertError) throw insertError

        // Record audit logs for visibility (non-blocking)
        const logRows = (usageRes.data || [])
          .filter((usage: any) => newDeductionRows.some(row => row.staff_usage_id === usage.id))
          .map((usage: any) => ({
            staff_usage_id: usage.id,
            staff_id: staffId,
            reference_code: usage.reference_code || null,
            product_names: usage.products?.name ? [usage.products.name] : null,
            deduction_amount: Math.max(0, (usage.remaining_due ?? 0) || 0),
            source: "backfill",
            created_by: userId,
          }))
          .filter((row: any) => row.deduction_amount > 0)

        if (logRows.length > 0) {
          const { error: logError } = await supabase
            .from("staff_usage_deduction_log")
            .insert(logRows)

          if (logError) {
            console.error("Deduction log backfill error:", logError)
          }
        }
      }

      const { data: pending, error: pendingError } = await supabase
        .from("staff_usage_deductions")
        .select(`
          *,
          staff_usage:staff_usage_id (
            id,
            staff_name,
            usage_date,
            purpose:reason,
            products(name)
          )
        `)
        .eq("staff_id", staffId)
        .eq("status", "pending")
        .order("deduction_date", { ascending: true })

      if (pendingError) throw pendingError

      setPendingDeductions(pending || [])
      setSelectedDeductions(pending?.map((d: any) => d.id) || [])
    } catch (err: any) {
      console.error("Failed to load deductions:", err?.message || err)
      toast.error("Could not load salary deductions. Please retry.")
    }
  }

  const staffList = staff.filter((s) => s.is_active)

  // Calculate salary components
  const calculations = useMemo(() => {
    if (!selectedStaff) {
      return {
        basicSalary: 0,
        incentive: 0,
        presentDays: 0,
        grossSalary: 0,
        advanceDeduction: 0,
        staffUsageDeduction: 0,
        otherDeductions: 0,
        totalDeductions: 0,
        overtimeAmount: 0,
        bonusAmount: 0,
        totalAdditions: 0,
        netSalary: 0,
        perDaySalary: 0,
      }
    }

    const basicSalary = selectedStaff.monthly_salary
    const incentive = parseInt(formData.incentive) || 0
    const totalDays = parseInt(formData.total_days) || 30
    const workingDays = parseInt(formData.working_days) || 0
    const leavesTaken = parseInt(formData.leaves_taken) || 0
    const presentDays = Math.max(0, workingDays - leavesTaken)

    const perDaySalary = basicSalary / totalDays
    const grossSalary = perDaySalary * presentDays + incentive

    // Calculate advance deduction from selected advances
    const advanceDeduction = selectedAdvances.reduce((sum, advId) => {
      const advance = pendingAdvances.find((a) => a.id === advId)
      return sum + (advance?.monthly_deduction || 0)
    }, 0)

    // Calculate staff usage deduction from selected deductions
    const staffUsageDeduction = selectedDeductions.reduce((sum, dedId) => {
      const deduction = pendingDeductions.find((d) => d.id === dedId)
      return sum + (deduction?.deduction_amount || 0)
    }, 0)

    const otherDeductions = parseInt(formData.other_deductions) || 0
    const totalDeductions = advanceDeduction + staffUsageDeduction + otherDeductions

    const overtimeAmount = parseInt(formData.overtime_amount) || 0
    const bonusAmount = parseInt(formData.bonus_amount) || 0
    const totalAdditions = overtimeAmount + bonusAmount

    const netSalary = Math.max(0, grossSalary + totalAdditions - totalDeductions)

    return {
      basicSalary,
      incentive,
      presentDays,
      grossSalary,
      advanceDeduction,
      staffUsageDeduction,
      otherDeductions,
      totalDeductions,
      overtimeAmount,
      bonusAmount,
      totalAdditions,
      netSalary,
      perDaySalary,
    }
  }, [selectedStaff, formData, selectedAdvances, pendingAdvances, selectedDeductions, pendingDeductions])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)

    try {
      if (!selectedStaff) {
        toast.error("Please select a staff member")
        setIsLoading(false)
        return
      }

      const transactionData = {
        staff_id: formData.staff_id,
        month: parseInt(formData.month),
        year: parseInt(formData.year),
        total_days: parseInt(formData.total_days),
        working_days: parseInt(formData.working_days),
        leaves_taken: parseInt(formData.leaves_taken),
        basic_salary: calculations.basicSalary,
        incentive: calculations.incentive,
        gross_salary: calculations.grossSalary,
        advance_deduction: calculations.advanceDeduction,
        other_deductions: calculations.otherDeductions,
        other_deduction_reason: formData.other_deduction_reason || null,
        other_deduction_date: formData.other_deduction_date || null,
        overtime_amount: calculations.overtimeAmount,
        bonus_amount: calculations.bonusAmount,
        net_salary: calculations.netSalary,
        payment_date: formData.payment_date,
        payment_method: formData.payment_method,
        payment_status: "paid",
        remarks: formData.remarks || null,
        processed_by: userId,
      }

      const { data: transaction, error: txnError } = await supabase
        .from("salary_transactions")
        .insert(transactionData)
        .select()
        .single()

      if (txnError) throw txnError

      // Create repayment records for selected advances
      if (selectedAdvances.length > 0 && transaction) {
        const repayments = selectedAdvances.map((advId) => {
          const advance = pendingAdvances.find((a) => a.id === advId)
          return {
            advance_id: advId,
            salary_transaction_id: transaction.id,
            repayment_date: formData.payment_date,
            amount: advance?.monthly_deduction || 0,
          }
        })

        const { error: repayError } = await supabase
          .from("advance_repayments")
          .insert(repayments)

        if (repayError) throw repayError

        // Update advance repaid amounts
        for (const advId of selectedAdvances) {
          const advance = pendingAdvances.find((a) => a.id === advId)
          if (advance) {
            const newRepaidAmount = advance.repaid_amount + (advance.monthly_deduction || 0)
            const newStatus = newRepaidAmount >= advance.amount ? "completed" : "partial"

            await supabase
              .from("salary_advances")
              .update({
                repaid_amount: newRepaidAmount,
                repayment_status: newStatus,
              })
              .eq("id", advId)
          }
        }
      }

      // Update staff usage deductions to settled status
      if (selectedDeductions.length > 0 && transaction) {
        for (const dedId of selectedDeductions) {
          await supabase
            .from("staff_usage_deductions")
            .update({
              status: "settled",
              settled_in_salary_transaction_id: transaction.id,
              settled_date: formData.payment_date,
              settled_by: userId,
            })
            .eq("id", dedId)
        }
      }

      toast.success("Salary processed successfully")
      router.push("/dashboard/salary/transactions")
      router.refresh()
    } catch (err: any) {
      toast.error(err.message || "Failed to process salary")
    } finally {
      setIsLoading(false)
    }
  }

  const getMonthName = (month: number) => {
    return new Date(2000, month - 1, 1).toLocaleDateString("en-US", { month: "long" })
  }

  return (
    <form onSubmit={handleSubmit}>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calculator className="h-5 w-5" />
            Process Monthly Salary
          </CardTitle>
          <CardDescription>
            Calculate and process salary with working days, leaves, and deductions
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-6">
          {/* Staff Selection & Period */}
          <Card className="border-l-4 border-l-blue-500">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Staff & Period</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-3">
                <div className="md:col-span-2">
                  <Label htmlFor="staff_id">
                    Staff Member <span className="text-red-600">*</span>
                  </Label>
                  <Select
                    value={formData.staff_id}
                    onValueChange={(value) => setFormData({ ...formData, staff_id: value })}
                  >
                    <SelectTrigger className="mt-1.5">
                      <SelectValue placeholder="Select staff member" />
                    </SelectTrigger>
                    <SelectContent>
                      {staffList.map((s) => (
                        <SelectItem key={s.id} value={s.id}>
                          {s.name} - {s.designation} ({formatINR(s.monthly_salary)}/month)
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="month">
                    Month <span className="text-red-600">*</span>
                  </Label>
                  <Select
                    value={formData.month}
                    onValueChange={(value) => setFormData({ ...formData, month: value })}
                  >
                    <SelectTrigger className="mt-1.5">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {[...Array(12)].map((_, i) => (
                        <SelectItem key={i + 1} value={(i + 1).toString()}>
                          {getMonthName(i + 1)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="year">
                    Year <span className="text-red-600">*</span>
                  </Label>
                  <Input
                    id="year"
                    type="number"
                    min="2020"
                    value={formData.year}
                    onChange={(e) => setFormData({ ...formData, year: e.target.value })}
                    required
                    className="mt-1.5"
                  />
                </div>

                <div>
                  <Label htmlFor="total_days">
                    Total Days <span className="text-red-600">*</span>
                  </Label>
                  <Input
                    id="total_days"
                    type="number"
                    min="28"
                    max="31"
                    value={formData.total_days}
                    onChange={(e) => setFormData({ ...formData, total_days: e.target.value })}
                    required
                    className="mt-1.5"
                  />
                </div>

                <div>
                  <Label htmlFor="working_days">
                    Working Days <span className="text-red-600">*</span>
                  </Label>
                  <Input
                    id="working_days"
                    type="number"
                    min="0"
                    value={formData.working_days}
                    onChange={(e) => setFormData({ ...formData, working_days: e.target.value })}
                    required
                    className="mt-1.5"
                  />
                </div>

                <div>
                  <Label htmlFor="leaves_taken">
                    Leaves Taken <span className="text-red-600">*</span>
                  </Label>
                  <Input
                    id="leaves_taken"
                    type="number"
                    min="0"
                    value={formData.leaves_taken}
                    onChange={(e) => setFormData({ ...formData, leaves_taken: e.target.value })}
                    required
                    className="mt-1.5"
                  />
                </div>
              </div>

              {selectedStaff && (
                <div className="bg-blue-50 p-3 rounded-lg border border-blue-200">
                  <div className="grid gap-2 text-sm md:grid-cols-3">
                    <div>
                      <span className="text-blue-700">Monthly Salary:</span>
                      <span className="font-semibold text-blue-900 ml-2">{formatINR(selectedStaff.monthly_salary)}</span>
                    </div>
                    <div>
                      <span className="text-blue-700">Per Day:</span>
                      <span className="font-semibold text-blue-900 ml-2">{formatINR(calculations.perDaySalary)}</span>
                    </div>
                    <div>
                      <span className="text-blue-700">Present Days:</span>
                      <span className="font-semibold text-blue-900 ml-2">{calculations.presentDays}</span>
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Pending Advances */}
          {pendingAdvances.length > 0 && (
            <Card className="border-l-4 border-l-amber-500">
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-amber-600" />
                  Pending Advances ({pendingAdvances.length})
                </CardTitle>
                <CardDescription>Select advances to deduct from this month's salary</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {pendingAdvances.map((advance) => (
                  <div key={advance.id} className="flex items-center justify-between p-3 bg-amber-50 rounded-lg border border-amber-200">
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        id={`advance-${advance.id}`}
                        checked={selectedAdvances.includes(advance.id)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedAdvances([...selectedAdvances, advance.id])
                          } else {
                            setSelectedAdvances(selectedAdvances.filter((id) => id !== advance.id))
                          }
                        }}
                        className="h-4 w-4"
                      />
                      <label htmlFor={`advance-${advance.id}`} className="cursor-pointer">
                        <div className="text-sm">
                          <div className="font-medium">
                            {new Date(advance.advance_date).toLocaleDateString()} - {formatINR(advance.amount)}
                          </div>
                          <div className="text-xs text-amber-700">
                            Remaining: {formatINR(advance.remaining_amount)} | Monthly: {formatINR(advance.monthly_deduction || 0)}
                          </div>
                        </div>
                      </label>
                    </div>
                    <Badge className="bg-amber-600">{advance.repayment_status}</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {/* Previous Deductions (Staff Usage) */}
          {pendingDeductions.length > 0 && (
            <Card className="border-l-4 border-l-red-500">
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-red-600" />
                  Previous Deductions ({pendingDeductions.length})
                </CardTitle>
                <CardDescription>Staff usage deductions to be settled from this salary</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {pendingDeductions.map((deduction: any) => (
                  <div key={deduction.id} className="flex items-center justify-between p-3 bg-red-50 rounded-lg border border-red-200">
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        id={`deduction-${deduction.id}`}
                        checked={selectedDeductions.includes(deduction.id)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedDeductions([...selectedDeductions, deduction.id])
                          } else {
                            setSelectedDeductions(selectedDeductions.filter((id) => id !== deduction.id))
                          }
                        }}
                        className="h-4 w-4"
                      />
                      <label htmlFor={`deduction-${deduction.id}`} className="cursor-pointer">
                        <div className="text-sm">
                          <div className="font-medium">
                            {deduction.staff_usage?.products?.[0]?.name || deduction.staff_usage?.products?.name || "Product"} - {formatINR(deduction.deduction_amount)}
                          </div>
                          <div className="text-xs text-red-700">
                            Date: {new Date(deduction.deduction_date).toLocaleDateString()} | Purpose: {deduction.staff_usage?.purpose || "-"}
                            {deduction.staff_usage?.reference_code ? ` | Ref: ${deduction.staff_usage.reference_code}` : ""}
                          </div>
                        </div>
                      </label>
                    </div>
                    <Badge variant="destructive">{deduction.status}</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {/* Additions & Deductions */}
          <Card className="border-l-4 border-l-green-500">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Additions & Deductions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-3">
                <div>
                  <Label htmlFor="incentive">Incentive (₹)</Label>
                  <Input
                    id="incentive"
                    type="text"
                    inputMode="numeric"
                    value={formData.incentive}
                    onChange={(e) => {
                      const value = e.target.value.replace(/\D/g, '')
                      setFormData({ ...formData, incentive: value })
                    }}
                    onWheel={(e) => e.currentTarget.blur()}
                    placeholder="0"
                    className="mt-1.5"
                  />
                  <p className="text-xs text-slate-500 mt-1">Auto-loaded from staff, editable</p>
                </div>

                <div>
                  <Label htmlFor="overtime_amount">Overtime (₹)</Label>
                  <Input
                    id="overtime_amount"
                    type="text"
                    inputMode="numeric"
                    value={formData.overtime_amount}
                    onChange={(e) => {
                      const value = e.target.value.replace(/\D/g, '')
                      setFormData({ ...formData, overtime_amount: value })
                    }}
                    onWheel={(e) => e.currentTarget.blur()}
                    placeholder="0"
                    className="mt-1.5"
                  />
                  <p className="text-xs text-slate-500 mt-1">Integer values only</p>
                </div>

                <div>
                  <Label htmlFor="bonus_amount">Bonus (₹)</Label>
                  <Input
                    id="bonus_amount"
                    type="text"
                    inputMode="numeric"
                    value={formData.bonus_amount}
                    onChange={(e) => {
                      const value = e.target.value.replace(/\D/g, '')
                      setFormData({ ...formData, bonus_amount: value })
                    }}
                    onWheel={(e) => e.currentTarget.blur()}
                    placeholder="0"
                    className="mt-1.5"
                  />
                  <p className="text-xs text-slate-500 mt-1">Integer values only</p>
                </div>
              </div>

              <div className="space-y-4 pt-2">
                <div className="grid gap-4 md:grid-cols-3">
                  <div>
                    <Label htmlFor="other_deductions">Other Deductions (₹)</Label>
                    <Input
                      id="other_deductions"
                      type="text"
                      inputMode="numeric"
                      value={formData.other_deductions}
                      onChange={(e) => {
                        const value = e.target.value.replace(/\D/g, '')
                        setFormData({ ...formData, other_deductions: value })
                      }}
                      onWheel={(e) => e.currentTarget.blur()}
                      placeholder="0"
                      className="mt-1.5"
                    />
                    <p className="text-xs text-slate-500 mt-1">Integer values only</p>
                  </div>

                  <div>
                    <Label htmlFor="other_deduction_reason">Deduction Reason</Label>
                    <Input
                      id="other_deduction_reason"
                      type="text"
                      value={formData.other_deduction_reason}
                      onChange={(e) => setFormData({ ...formData, other_deduction_reason: e.target.value })}
                      placeholder="Reason for deduction"
                      className="mt-1.5"
                    />
                  </div>

                  <div>
                    <Label htmlFor="other_deduction_date">Deduction Date</Label>
                    <Input
                      id="other_deduction_date"
                      type="date"
                      value={formData.other_deduction_date}
                      onChange={(e) => setFormData({ ...formData, other_deduction_date: e.target.value })}
                      className="mt-1.5"
                    />
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Salary Calculation Summary */}
          {selectedStaff && (
            <Card className="border-l-4 border-l-purple-500">
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <IndianRupee className="h-4 w-4 text-purple-600" />
                  Salary Calculation
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex justify-between text-sm">
                  <span className="text-slate-600">Base Salary ({calculations.presentDays} days × {formatINR(calculations.perDaySalary)}):</span>
                  <span className="font-semibold">{formatINR(calculations.basicSalary / 30 * calculations.presentDays)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-green-600">+ Incentive:</span>
                  <span className="font-semibold text-green-600">{formatINR(calculations.incentive)}</span>
                </div>
                <div className="flex justify-between text-sm border-t pt-2">
                  <span className="text-slate-700 font-medium">Gross Salary:</span>
                  <span className="font-semibold">{formatINR(calculations.grossSalary)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-green-600">+ Overtime:</span>
                  <span className="font-semibold text-green-600">{formatINR(calculations.overtimeAmount)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-green-600">+ Bonus:</span>
                  <span className="font-semibold text-green-600">{formatINR(calculations.bonusAmount)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-red-600">- Advance Deduction:</span>
                  <span className="font-semibold text-red-600">{formatINR(calculations.advanceDeduction)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-red-600">- Staff Usage Deduction:</span>
                  <span className="font-semibold text-red-600">{formatINR(calculations.staffUsageDeduction)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-red-600">- Other Deductions:</span>
                  <span className="font-semibold text-red-600">{formatINR(calculations.otherDeductions)}</span>
                </div>
                <div className="border-t pt-3 flex justify-between text-lg font-bold">
                  <span>Net Salary:</span>
                  <span className="text-green-600">{formatINR(calculations.netSalary)}</span>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Payment Details */}
          <Card className="border-l-4 border-l-slate-500">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Payment Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <Label htmlFor="payment_date">
                    Payment Date <span className="text-red-600">*</span>
                  </Label>
                  <Input
                    id="payment_date"
                    type="date"
                    value={formData.payment_date}
                    onChange={(e) => setFormData({ ...formData, payment_date: e.target.value })}
                    required
                    className="mt-1.5"
                  />
                </div>

                <div>
                  <Label htmlFor="payment_method">
                    Payment Method <span className="text-red-600">*</span>
                  </Label>
                  <Select
                    value={formData.payment_method}
                    onValueChange={(value) => setFormData({ ...formData, payment_method: value })}
                  >
                    <SelectTrigger className="mt-1.5">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="cash">Cash</SelectItem>
                      <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
                      <SelectItem value="cheque">Cheque</SelectItem>
                      <SelectItem value="upi">UPI</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="md:col-span-2">
                  <Label htmlFor="remarks">Remarks</Label>
                  <Textarea
                    id="remarks"
                    value={formData.remarks}
                    onChange={(e) => setFormData({ ...formData, remarks: e.target.value })}
                    placeholder="Any additional notes..."
                    rows={2}
                    className="mt-1.5"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Action Buttons */}
          <div className="flex gap-3 pt-4 border-t">
            <Button
              type="button"
              variant="outline"
              onClick={() => router.back()}
              disabled={isLoading}
              className="h-11"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isLoading || !selectedStaff}
              className="flex-1 h-11 bg-green-600 hover:bg-green-700"
            >
              <Save className="h-4 w-4 mr-2" />
              {isLoading ? "Processing..." : `Process Salary - ${formatINR(calculations.netSalary)}`}
            </Button>
          </div>
        </CardContent>
      </Card>
    </form>
  )
}
