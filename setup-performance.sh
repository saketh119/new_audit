#!/bin/bash

# Performance Optimization Setup Script
# This script helps you apply the database optimizations

echo "🚀 Stock Audit System - Performance Optimization Setup"
echo "======================================================"
echo ""

# Check if .env.local exists
if [ ! -f .env.local ]; then
    echo "❌ Error: .env.local not found"
    echo "Please create .env.local with your Supabase credentials"
    exit 1
fi

# Load environment variables
export $(cat .env.local | grep -v '^#' | xargs)

echo "📋 This script will:"
echo "  1. Apply the get_low_stock_products() database function"
echo "  2. Create performance indexes"
echo "  3. Clear Next.js cache"
echo ""

read -p "Do you want to continue? (y/n) " -n 1 -r
echo ""

if [[ ! $REPLY =~ ^[Yy]$ ]]; then
    echo "Cancelled."
    exit 1
fi

# Apply SQL migration
echo ""
echo "📊 Applying database migration..."

if command -v psql &> /dev/null; then
    echo "Using psql to apply migration..."
    psql "$SUPABASE_DB_URL" -f scripts/006_performance_optimizations.sql
    if [ $? -eq 0 ]; then
        echo "✅ Database migration applied successfully!"
    else
        echo "⚠️  Could not apply via psql. Please apply manually via Supabase Dashboard."
        echo "   Go to: SQL Editor → New Query → Paste contents of scripts/006_performance_optimizations.sql"
    fi
else
    echo "⚠️  psql not found. Please apply migration manually:"
    echo "   1. Go to Supabase Dashboard → SQL Editor"
    echo "   2. Create new query"
    echo "   3. Paste contents of scripts/006_performance_optimizations.sql"
    echo "   4. Run the query"
fi

# Clear Next.js cache
echo ""
echo "🧹 Clearing Next.js cache..."
rm -rf .next
echo "✅ Cache cleared!"

echo ""
echo "🎉 Setup complete!"
echo ""
echo "📝 Next steps:"
echo "  1. Run 'npm run build' to rebuild the application"
echo "  2. Run 'npm run dev' to start the dev server"
echo "  3. Test import/export with a sample file"
echo "  4. Monitor performance in browser DevTools"
echo ""
echo "📖 See PERFORMANCE_OPTIMIZATIONS.md for detailed information"
