"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { 
  HelpCircle, 
  BookOpen, 
  MessageCircle, 
  Mail, 
  Phone,
  FileText,
  Video,
  ExternalLink,
  Search,
  CheckCircle2
} from "lucide-react"

const faqs = [
  {
    question: "How do I start a new audit?",
    answer: "Navigate to 'Audit & Control' → 'Start Audit'. Upload your Excel stock summary file, then enter physical quantities for each product using barcode scanning or manual entry."
  },
  {
    question: "What is the audit formula?",
    answer: "Final Physical = Store Stock + Unbilled + Staff Usage + Warehouse Due - Customer Due. Audit Difference = System Stock - Final Physical."
  },
  {
    question: "How are financial impacts calculated?",
    answer: "All financial calculations use Distributor Price (DP). Impact = Difference Qty × DP. Negative difference = Loss, Positive difference = Gain."
  },
  {
    question: "Can I scan barcodes with my phone?",
    answer: "Yes! In the audit screen, click 'Scan Barcode' and select 'Phone Camera' mode. Allow camera access and point at the product barcode."
  },
  {
    question: "How do I add staff usage entries?",
    answer: "Go to 'Audit & Control' → 'Staff Usage'. Add entries for products used by staff/owner before the audit date. These are auto-included in audit calculations."
  }
]

export default function HelpPage() {
  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="page-header">
        <h1 className="page-title">Help & Support</h1>
        <p className="page-description">Get help with Stock Audit Pro</p>
      </div>

      {/* Search */}
      <Card>
        <CardContent className="pt-6">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
            <Input 
              placeholder="Search for help topics..." 
              className="pl-10 h-12 text-lg"
            />
          </div>
        </CardContent>
      </Card>

      {/* Quick Links */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card className="cursor-pointer hover:border-blue-300 transition-colors">
          <CardContent className="pt-6 text-center">
            <BookOpen className="h-8 w-8 text-blue-600 mx-auto mb-3" />
            <p className="font-semibold">Documentation</p>
            <p className="text-sm text-slate-500">User guides & tutorials</p>
          </CardContent>
        </Card>
        <Card className="cursor-pointer hover:border-green-300 transition-colors">
          <CardContent className="pt-6 text-center">
            <Video className="h-8 w-8 text-green-600 mx-auto mb-3" />
            <p className="font-semibold">Video Tutorials</p>
            <p className="text-sm text-slate-500">Step-by-step videos</p>
          </CardContent>
        </Card>
        <Card className="cursor-pointer hover:border-purple-300 transition-colors">
          <CardContent className="pt-6 text-center">
            <MessageCircle className="h-8 w-8 text-purple-600 mx-auto mb-3" />
            <p className="font-semibold">Live Chat</p>
            <p className="text-sm text-slate-500">Chat with support</p>
          </CardContent>
        </Card>
        <Card className="cursor-pointer hover:border-orange-300 transition-colors">
          <CardContent className="pt-6 text-center">
            <FileText className="h-8 w-8 text-orange-600 mx-auto mb-3" />
            <p className="font-semibold">Release Notes</p>
            <p className="text-sm text-slate-500">What's new</p>
          </CardContent>
        </Card>
      </div>

      {/* FAQ */}
      <Card>
        <CardHeader>
          <CardTitle>Frequently Asked Questions</CardTitle>
          <CardDescription>Quick answers to common questions</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {faqs.map((faq, index) => (
            <div key={index} className="bg-slate-50 rounded-lg p-4">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="h-5 w-5 text-green-600 mt-0.5 flex-shrink-0" />
                <div>
                  <p className="font-semibold text-slate-900">{faq.question}</p>
                  <p className="text-sm text-slate-600 mt-1">{faq.answer}</p>
                </div>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Contact Support */}
      <Card className="border-2 border-blue-200 bg-gradient-to-r from-blue-50 to-indigo-50">
        <CardHeader>
          <CardTitle>Contact Support</CardTitle>
          <CardDescription>Need more help? Reach out to our team</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="flex items-center gap-4 bg-white rounded-lg p-4 border">
              <Mail className="h-8 w-8 text-blue-600" />
              <div>
                <p className="font-semibold">Email Support</p>
                <p className="text-sm text-slate-600">support@clearauditpro.com</p>
                <Badge variant="secondary" className="mt-1">24-48 hour response</Badge>
              </div>
            </div>
            <div className="flex items-center gap-4 bg-white rounded-lg p-4 border">
              <Phone className="h-8 w-8 text-green-600" />
              <div>
                <p className="font-semibold">Phone Support</p>
                <p className="text-sm text-slate-600">+91 1800-XXX-XXXX</p>
                <Badge variant="secondary" className="mt-1">Mon-Sat, 9AM-6PM IST</Badge>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Version Info */}
      <div className="text-center text-sm text-slate-500">
        <p>Stock Audit Pro v1.0.0</p>
        <p>© 2024 Stock Audit Pro. All rights reserved.</p>
      </div>
    </div>
  )
}
