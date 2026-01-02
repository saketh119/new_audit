"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import Link from "next/link"
import { CheckCircle, Package, Mail } from "lucide-react"
import { useState } from "react"
import { supabase } from "@/lib/supabase/client"
import { useSearchParams } from "next/navigation"

export default function SignUpSuccessContent() {
  const searchParams = useSearchParams()
  const email = searchParams.get("email")
  const [isResending, setIsResending] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  const handleResendEmail = async () => {
    if (!email) {
      setMessage("Email address not found. Please sign up again.")
      return
    }

    setIsResending(true)
    setMessage(null)

    try {
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: email,
      })

      if (error) throw error

      setMessage("Confirmation email resent! Please check your inbox and spam folder.")
    } catch (error: unknown) {
      setMessage(error instanceof Error ? error.message : "Failed to resend email. Please try again.")
    } finally {
      setIsResending(false)
    }
  }

  return (
    <div className="flex min-h-svh w-full items-center justify-center p-6 bg-gradient-to-br from-slate-50 to-slate-100">
      <div className="w-full max-w-sm">
        <div className="flex flex-col gap-6">
          <div className="flex flex-col items-center gap-2 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-blue-600">
              <Package className="h-6 w-6 text-white" />
            </div>
            <h1 className="text-2xl font-bold text-slate-900">Clear Audit Pro</h1>
          </div>

          <Card>
            <CardHeader className="text-center">
              <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-green-100">
                <CheckCircle className="h-8 w-8 text-green-600" />
              </div>
              <CardTitle className="text-2xl">Account Created!</CardTitle>
              <CardDescription>Check your email to confirm your account</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-lg bg-blue-50 border border-blue-200 p-4">
                <div className="flex gap-3">
                  <Mail className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
                  <div className="space-y-2">
                    <p className="text-sm text-blue-900 font-medium">Confirmation Email Sent</p>
                    <p className="text-sm text-blue-800">
                      We've sent a confirmation email to {email ? <strong>{email}</strong> : "your email address"}.
                      Please check your inbox and click the confirmation link to activate your account.
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-2 text-sm text-slate-600">
                <p className="font-medium">Didn't receive the email?</p>
                <ul className="list-disc list-inside space-y-1 text-xs">
                  <li>Check your spam or junk folder</li>
                  <li>Wait a few minutes for the email to arrive</li>
                  <li>Click the button below to resend</li>
                </ul>
              </div>

              {message && (
                <div
                  className={`rounded-md p-3 text-sm ${
                    message.includes("resent")
                      ? "bg-green-50 text-green-800 border border-green-200"
                      : "bg-red-50 text-red-800 border border-red-200"
                  }`}
                >
                  {message}
                </div>
              )}

              <div className="space-y-2">
                {email && (
                  <Button
                    variant="outline"
                    onClick={handleResendEmail}
                    disabled={isResending}
                    className="w-full bg-transparent"
                  >
                    {isResending ? "Resending..." : "Resend Confirmation Email"}
                  </Button>
                )}
                <Button asChild className="w-full">
                  <Link href="/auth/login">Go to Login</Link>
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-amber-50 border-amber-200">
            <CardContent className="pt-6">
              <p className="text-xs text-amber-800">
                <strong>Note for Testing:</strong> If you want to skip email confirmation during development, you can
                disable it in your Supabase project settings under Authentication → Providers → Email → Confirm email.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
