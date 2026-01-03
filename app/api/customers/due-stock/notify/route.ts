import { type NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

/**
 * API Route to send notifications for due stock alerts
 * 
 * Features:
 * - Send SMS/WhatsApp notifications to customers
 * - Send email alerts for overdue items
 * - Track notification status
 * 
 * This is a template that can be integrated with SMS providers like:
 * - Twilio
 * - AWS SNS
 * - Firebase Cloud Messaging
 */

interface NotificationPayload {
  due_stock_id: string
  customer_id: string
  notification_type: "sms" | "email" | "whatsapp"
  send_message?: string
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()

    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body: NotificationPayload = await request.json()
    const { due_stock_id, customer_id, notification_type } = body

    // Validate required fields
    if (!due_stock_id || !customer_id || !notification_type) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      )
    }

    // Fetch due stock details
    const { data: dueStock, error: dueStockError } = await supabase
      .from("customer_due_stock")
      .select(`
        *,
        customers (
          id,
          name,
          mobile_number
        ),
        products (
          id,
          name,
          unit
        )
      `)
      .eq("id", due_stock_id)
      .single()

    if (dueStockError || !dueStock) {
      return NextResponse.json({ error: "Due stock not found" }, { status: 404 })
    }

    // Generate notification message based on type
    const message = generateNotificationMessage(dueStock, notification_type)

    // Send notification based on type
    let notificationResult: any = null

    switch (notification_type) {
      case "sms":
        notificationResult = await sendSMSNotification(
          dueStock.customers.mobile_number,
          message
        )
        break
      case "whatsapp":
        notificationResult = await sendWhatsAppNotification(
          dueStock.customers.mobile_number,
          message
        )
        break
      case "email":
        notificationResult = await sendEmailNotification(
          dueStock.customers.email || dueStock.customers.mobile_number,
          message
        )
        break
    }

    // Store notification log
    const { error: logError } = await supabase
      .from("notification_logs")
      .insert({
        due_stock_id,
        customer_id,
        notification_type,
        message,
        status: notificationResult ? "sent" : "failed",
        sent_at: new Date().toISOString(),
        created_by: user.id,
      })

    if (logError) {
      console.error("Failed to log notification:", logError)
    }

    return NextResponse.json({
      success: true,
      message: "Notification sent successfully",
      notification: {
        type: notification_type,
        customer: dueStock.customers.name,
        product: dueStock.products.name,
        quantity: dueStock.quantity,
        due_date: dueStock.due_date,
      },
    })
  } catch (error) {
    console.error("Notification sending error:", error)
    return NextResponse.json(
      { error: "Failed to send notification" },
      { status: 500 }
    )
  }
}

function generateNotificationMessage(dueStock: any, type: string): string {
  const customerName = dueStock.customers.name
  const productName = dueStock.products.name
  const quantity = dueStock.quantity
  const unit = dueStock.products.unit
  const dueDate = new Date(dueStock.due_date).toLocaleDateString("en-IN")

  const baseMessage = `Hi ${customerName}, your order for ${quantity} ${unit} of ${productName} is scheduled for delivery on ${dueDate}.`

  const daysUntilDue = Math.ceil(
    (new Date(dueStock.due_date).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)
  )

  if (daysUntilDue < 0) {
    return `Hi ${customerName}, your order for ${quantity} ${unit} of ${productName} was due on ${dueDate}. Please contact us for delivery confirmation.`
  }

  return baseMessage
}

/**
 * Send SMS notification
 * 
 * Integration with Twilio (example):
 * const client = twilio(accountSid, authToken);
 * await client.messages.create({
 *   body: message,
 *   from: '+1234567890',
 *   to: phoneNumber
 * });
 */
async function sendSMSNotification(
  phoneNumber: string,
  message: string
): Promise<boolean> {
  // TODO: Implement SMS provider integration
  // Example providers:
  // - Twilio (AWS SMS)
  // - AWS SNS
  // - Firebase Cloud Messaging
  // - Nexmo/Vonage
  // - MSG91 (for India)

  console.log(`SMS to ${phoneNumber}: ${message}`)
  return true
}

/**
 * Send WhatsApp notification
 * 
 * Integration with Twilio WhatsApp (example):
 * const client = twilio(accountSid, authToken);
 * await client.messages.create({
 *   body: message,
 *   from: 'whatsapp:+1234567890',
 *   to: `whatsapp:${phoneNumber}`
 * });
 */
async function sendWhatsAppNotification(
  phoneNumber: string,
  message: string
): Promise<boolean> {
  // TODO: Implement WhatsApp provider integration
  // Example providers:
  // - Twilio WhatsApp Business
  // - WhatsApp Business API
  // - Meta's Official WhatsApp API
  // - MessageBird
  // - Vonage/Nexmo

  console.log(`WhatsApp to ${phoneNumber}: ${message}`)
  return true
}

/**
 * Send Email notification
 */
async function sendEmailNotification(
  email: string,
  message: string
): Promise<boolean> {
  // TODO: Implement Email provider integration
  // Example providers:
  // - SendGrid
  // - AWS SES
  // - Resend
  // - Mailgun
  // - SMTP service

  console.log(`Email to ${email}: ${message}`)
  return true
}
