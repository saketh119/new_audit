# Clear Audit Pro

A comprehensive Stock & Finance Audit Management System for retail stores and supermarkets.

## Features

- **Dashboard** - Real-time overview with key statistics and alerts
- **Unbilled Stock** - Track stock received but not yet billed
- **Staff Usage** - Manage staff product usage with approval workflows
- **Warehouse Due** - Monitor expected deliveries with date-based alerts
- **Bill Management** - Create and edit bills with automatic calculations
- **Products** - Complete product catalog management
- **Closing Stock** - Daily stock counts and reconciliation
- **Transactions** - Comprehensive transaction history
- **Import/Export** - Upload Excel files and download comprehensive analysis reports

## Getting Started

### Prerequisites

- Node.js 18+ installed
- A Supabase account and project

### Installation

1. Clone or download this project
2. Install dependencies:
   \`\`\`bash
   npm install
   \`\`\`

3. Set up your Supabase project:
   - Go to [Supabase Dashboard](https://supabase.com/dashboard)
   - Create a new project or use an existing one
   - Run the SQL scripts from the `scripts` folder in order:
     - `001_initial_schema.sql` - Creates tables and RLS policies
     - `002_seed_data.sql` - Adds sample data
     - `003_disable_email_confirmation.sql` - Optional: Disables email confirmation for development
     - `004_import_export_tables.sql` - Creates import/export tables
     - `005_stock_functions.sql` - Creates stock management functions

4. Configure environment variables (already set up in v0):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`

5. Start the development server:
   \`\`\`bash
   npm run dev
   \`\`\`

### Disabling Email Confirmation (Development Only)

By default, Supabase requires users to confirm their email before logging in. For development/testing, you can disable this:

1. Go to your Supabase Dashboard
2. Navigate to **Authentication** → **Providers** → **Email**
3. Scroll down and **uncheck** "Confirm email"
4. Click **Save**

**Important:** Re-enable email confirmation for production deployments!

### Default User Roles

The system supports three user roles:
- **Admin** - Full access to all features including import/export
- **Manager** - Can approve staff usage requests and access import/export
- **Staff** - Basic access with request workflows

## Import/Export Features

### Importing Data

Admins and managers can upload Excel files with:

1. **Product Inventory**
   - Expected columns: Product Name, Quantity, Unit Price, Date
   - Automatically updates product stock levels
   - Creates transaction records

2. **Daily Sales**
   - Expected columns: Product Name, Qty, Price, Total, Date, Customer
   - Records sales data
   - Updates inventory levels

3. **Product Master Data**
   - Expected columns: Name, Category, Unit, Min Stock, Price
   - Bulk import/update products

### Exporting Reports

Generate comprehensive Excel reports:

1. **Sales Analysis** - Product-wise sales with revenue breakdown
2. **Inventory Status** - Current stock levels with alerts
3. **Financial Summary** - Revenue, expenses, and profit margins
4. **Complete Analysis** - Multi-sheet workbook with all data

Reports can be generated for:
- Daily (today's data)
- Weekly (last 7 days)
- Monthly (last 30 days)

## Tech Stack

- **Framework:** Next.js 16 with App Router
- **Database:** PostgreSQL (via Supabase)
- **Authentication:** Supabase Auth
- **Styling:** Tailwind CSS
- **UI Components:** shadcn/ui
- **Excel Processing:** xlsx library

## Security

- Row Level Security (RLS) policies on all tables
- Role-based access control
- Secure session management with HTTP-only cookies
- Password hashing via Supabase Auth

## Support

For issues or questions, please check the documentation or contact support.
