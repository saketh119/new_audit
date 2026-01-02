import { Button } from "@/components/ui/button"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"

export default function RefundPolicyPage() {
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
            <h1 className="text-4xl font-bold text-slate-900">Refund Policy</h1>
            <p className="text-sm text-slate-500">Last updated: January 2, 2026</p>
          </div>

          <div className="prose prose-slate max-w-none space-y-6">
            <section>
              <h2 className="text-2xl font-semibold text-slate-900 mb-3">1. 14-Day Money-Back Guarantee</h2>
              <p className="text-slate-700 leading-relaxed">
                We offer a 14-day money-back guarantee for all new subscriptions. If you are not satisfied with Stock Audit within the first 14 days of your subscription, you may request a full refund.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-slate-900 mb-3">2. Eligibility for Refunds</h2>
              <p className="text-slate-700 leading-relaxed">
                You are eligible for a refund if:
              </p>
              <ul className="list-disc list-inside text-slate-700 space-y-2 ml-4">
                <li>You request a refund within 14 days of your initial subscription payment</li>
                <li>You have not previously received a refund from Stock Audit</li>
                <li>Your account has not been suspended or terminated for violations of our Terms of Service</li>
                <li>You have not exceeded the usage limits significantly (abuse prevention)</li>
              </ul>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-slate-900 mb-3">3. Subscription Renewals</h2>
              <p className="text-slate-700 leading-relaxed">
                Subscription renewals are <strong>not eligible for refunds</strong>. The 14-day money-back guarantee only applies to new subscriptions or upgrades to a higher tier plan. Please ensure you want to continue your subscription before the renewal date.
              </p>
              <p className="text-slate-700 leading-relaxed mt-4">
                You can cancel your subscription at any time to prevent future charges. Cancellations must be made at least 24 hours before the renewal date to avoid being charged for the next billing period.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-slate-900 mb-3">4. How to Request a Refund</h2>
              <p className="text-slate-700 leading-relaxed">
                To request a refund:
              </p>
              <ol className="list-decimal list-inside text-slate-700 space-y-2 ml-4">
                <li>Contact our support team at{" "}
                  <a href="mailto:support@stockaudit.com" className="text-blue-600 hover:underline">
                    support@stockaudit.com
                  </a>
                </li>
                <li>Include your account email and subscription details</li>
                <li>Provide a brief reason for the refund request (optional but helpful)</li>
                <li>We will process your request within 3-5 business days</li>
              </ol>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-slate-900 mb-3">5. Refund Processing</h2>
              <p className="text-slate-700 leading-relaxed">
                Approved refunds will be processed to the original payment method within 5-10 business days. You will receive an email confirmation once the refund has been initiated.
              </p>
              <p className="text-slate-700 leading-relaxed mt-4">
                Please note that it may take additional time for the refund to appear in your account, depending on your bank or payment provider.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-slate-900 mb-3">6. Partial Refunds</h2>
              <p className="text-slate-700 leading-relaxed">
                Partial refunds may be issued in the following circumstances:
              </p>
              <ul className="list-disc list-inside text-slate-700 space-y-2 ml-4">
                <li>Technical issues that significantly impacted your ability to use the Service</li>
                <li>Billing errors or duplicate charges</li>
                <li>Service downtime exceeding our Service Level Agreement (SLA)</li>
              </ul>
              <p className="text-slate-700 leading-relaxed mt-4">
                Partial refunds are calculated on a pro-rata basis for the affected period.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-slate-900 mb-3">7. Downgrades</h2>
              <p className="text-slate-700 leading-relaxed">
                If you downgrade from a higher-tier plan to a lower-tier plan, the change will take effect at the end of your current billing period. No refunds or credits will be issued for the remaining time on your current plan.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-slate-900 mb-3">8. Cancellation Policy</h2>
              <p className="text-slate-700 leading-relaxed">
                You may cancel your subscription at any time through your account settings. Upon cancellation:
              </p>
              <ul className="list-disc list-inside text-slate-700 space-y-2 ml-4">
                <li>You will retain access to the Service until the end of your current billing period</li>
                <li>No refund will be issued for the remainder of that billing period</li>
                <li>Your data will be retained for 30 days after cancellation, after which it may be permanently deleted</li>
                <li>You can export your data at any time before the deletion date</li>
              </ul>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-slate-900 mb-3">9. Non-Refundable Items</h2>
              <p className="text-slate-700 leading-relaxed">
                The following are not eligible for refunds:
              </p>
              <ul className="list-disc list-inside text-slate-700 space-y-2 ml-4">
                <li>One-time setup fees or customization charges</li>
                <li>Additional services purchased outside of the subscription</li>
                <li>Training or consulting services already rendered</li>
                <li>Third-party integrations or add-ons</li>
              </ul>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-slate-900 mb-3">10. Questions and Support</h2>
              <p className="text-slate-700 leading-relaxed">
                If you have any questions about our Refund Policy or need assistance, please contact us:
              </p>
              <ul className="list-none text-slate-700 space-y-2 ml-4">
                <li><strong>Email:</strong>{" "}
                  <a href="mailto:support@stockaudit.com" className="text-blue-600 hover:underline">
                    support@stockaudit.com
                  </a>
                </li>
                <li><strong>Response Time:</strong> Within 24 hours (business days)</li>
              </ul>
            </section>

            <section className="bg-blue-50 border border-blue-200 rounded-lg p-6">
              <h2 className="text-xl font-semibold text-blue-900 mb-3">💡 Important Notes</h2>
              <ul className="list-disc list-inside text-blue-800 space-y-2 ml-4">
                <li>The 14-day money-back guarantee is only valid for <strong>new subscriptions</strong></li>
                <li>Set up cancellation reminders to avoid unwanted renewals</li>
                <li>Export your data before cancellation to avoid data loss</li>
                <li>Contact support if you experience any technical issues before requesting a refund</li>
              </ul>
            </section>
          </div>
        </div>
      </div>
    </div>
  )
}
