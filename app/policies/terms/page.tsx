import { Button } from "@/components/ui/button"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"

export default function TermsOfServicePage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50">
      <div className="container mx-auto px-4 py-16 max-w-4xl">
        <div className="mb-8">
          <Button variant="ghost" asChild>
            <Link href="/">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Home
            </Link>
          </Button>
        </div>

        <div className="bg-white rounded-lg shadow-sm border p-8 space-y-6">
          <div className="space-y-2">
            <h1 className="text-4xl font-bold text-slate-900">Terms of Service</h1>
            <p className="text-sm text-slate-500">Last updated: January 2, 2026</p>
          </div>

          <div className="prose prose-slate max-w-none space-y-6">
            <section>
              <h2 className="text-2xl font-semibold text-slate-900 mb-3">1. Acceptance of Terms</h2>
              <p className="text-slate-700 leading-relaxed">
                By accessing and using Stock Audit software ("Service"), you accept and agree to be bound by the terms and provision of this agreement. If you do not agree to these Terms, please do not use our Service.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-slate-900 mb-3">2. Description of Service</h2>
              <p className="text-slate-700 leading-relaxed">
                Stock Audit provides a comprehensive stock and finance audit system for retail businesses, including:
              </p>
              <ul className="list-disc list-inside text-slate-700 space-y-2 ml-4">
                <li>Real-time audit calculations and variance tracking</li>
                <li>Customer management with credit limits</li>
                <li>Inventory tracking across multiple stock types</li>
                <li>Bill management and editing</li>
                <li>Staff usage monitoring</li>
                <li>Loss tracking and approval workflows</li>
                <li>Import/export capabilities</li>
              </ul>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-slate-900 mb-3">3. User Accounts</h2>
              <p className="text-slate-700 leading-relaxed">
                You are responsible for:
              </p>
              <ul className="list-disc list-inside text-slate-700 space-y-2 ml-4">
                <li>Maintaining the confidentiality of your account credentials</li>
                <li>All activities that occur under your account</li>
                <li>Notifying us immediately of any unauthorized access</li>
                <li>Ensuring your account information is accurate and current</li>
              </ul>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-slate-900 mb-3">4. Subscription and Payments</h2>
              <p className="text-slate-700 leading-relaxed">
                Stock Audit operates on a subscription-based model with the following plans:
              </p>
              <ul className="list-disc list-inside text-slate-700 space-y-2 ml-4">
                <li><strong>Basic Plan:</strong> Essential features for small businesses</li>
                <li><strong>Standard Plan:</strong> Advanced features including barcode scanning</li>
                <li><strong>Pro Plan:</strong> All features with unlimited users and premium support</li>
              </ul>
              <p className="text-slate-700 leading-relaxed mt-4">
                Subscriptions are billed in advance on a monthly or annual basis. You authorize us to charge the applicable fees to your payment method.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-slate-900 mb-3">5. User Responsibilities</h2>
              <p className="text-slate-700 leading-relaxed">
                You agree to:
              </p>
              <ul className="list-disc list-inside text-slate-700 space-y-2 ml-4">
                <li>Use the Service only for lawful purposes</li>
                <li>Not interfere with or disrupt the Service</li>
                <li>Not attempt to gain unauthorized access to any systems</li>
                <li>Maintain accurate inventory and transaction data</li>
                <li>Comply with all applicable laws and regulations</li>
              </ul>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-slate-900 mb-3">6. Data Accuracy</h2>
              <p className="text-slate-700 leading-relaxed">
                While we provide tools to help you manage your stock and finances, you are solely responsible for the accuracy of the data you enter. We are not liable for any business decisions made based on data in the system.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-slate-900 mb-3">7. Intellectual Property</h2>
              <p className="text-slate-700 leading-relaxed">
                The Service, including all content, features, and functionality, is owned by Stock Audit and is protected by copyright, trademark, and other intellectual property laws. You may not copy, modify, distribute, or reverse engineer any part of the Service.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-slate-900 mb-3">8. Limitation of Liability</h2>
              <p className="text-slate-700 leading-relaxed">
                Stock Audit shall not be liable for any indirect, incidental, special, consequential, or punitive damages resulting from your use or inability to use the Service. Our total liability shall not exceed the amount you paid for the Service in the past 12 months.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-slate-900 mb-3">9. Termination</h2>
              <p className="text-slate-700 leading-relaxed">
                We reserve the right to suspend or terminate your account if you violate these Terms or engage in fraudulent, abusive, or illegal activity. You may cancel your subscription at any time through your account settings.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-slate-900 mb-3">10. Changes to Terms</h2>
              <p className="text-slate-700 leading-relaxed">
                We reserve the right to modify these Terms at any time. We will notify you of any changes by posting the new Terms on this page and updating the "Last updated" date. Your continued use of the Service after changes constitutes acceptance of the new Terms.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-slate-900 mb-3">11. Contact Information</h2>
              <p className="text-slate-700 leading-relaxed">
                For questions about these Terms, please contact us at{" "}
                <a href="mailto:support@stockaudit.com" className="text-blue-600 hover:underline">
                  support@stockaudit.com
                </a>
              </p>
            </section>
          </div>
        </div>
      </div>
    </div>
  )
}
