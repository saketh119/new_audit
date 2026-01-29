-- Update Revenue Logic in Dashboard Functions
-- Redirects revenue source from 'bills' (purchases) to billed 'unbilled_stock' and 'staff_usage' (sales)

CREATE OR REPLACE FUNCTION get_business_health_dashboard()
RETURNS JSON AS $$
DECLARE
    result JSON;
    stock_health JSON;
    finance_health JSON;
    recommendations JSON[];
    
    -- Stock metrics
    total_products INTEGER;
    low_stock_count INTEGER;
    out_of_stock_count INTEGER;
    overstocked_count INTEGER;
    total_inventory_value DECIMAL;
    
    -- Finance metrics
    total_revenue DECIMAL;
    total_expenses DECIMAL;
    pending_bills_amount DECIMAL;
    unbilled_stock_value DECIMAL;
    monthly_profit DECIMAL;
    profit_margin DECIMAL;
    
    -- Action items
    critical_stock_items INTEGER;
    pending_approvals INTEGER;
    overdue_warehouse INTEGER;
BEGIN
    -- Calculate Stock Health Metrics
    SELECT 
        COUNT(*),
        COUNT(*) FILTER (WHERE current_stock <= min_stock_level AND current_stock > 0),
        COUNT(*) FILTER (WHERE current_stock = 0),
        COUNT(*) FILTER (WHERE current_stock > min_stock_level * 3),
        COALESCE(SUM(current_stock * COALESCE(distributor_price, cost_price, 0)), 0)
    INTO 
        total_products,
        low_stock_count,
        out_of_stock_count,
        overstocked_count,
        total_inventory_value
    FROM products;
    
    -- Calculate Finance Health Metrics (last 30 days)
    -- Revenue from billed sales (Unbilled Stock + Staff Usage + Fulfilled Due Stock)
    SELECT (
        (SELECT COALESCE(SUM(COALESCE(total_bill_value, total_value, 0)), 0)
         FROM unbilled_stock
         WHERE status IN ('billed', 'closed')
         AND created_at >= CURRENT_DATE - INTERVAL '30 days')
        +
        (SELECT COALESCE(SUM(COALESCE(total_bill_amount, total_value, 0)), 0)
         FROM staff_usage
         WHERE billing_status IN ('BILLED', 'PARTIAL_BILLED')
         AND created_at >= CURRENT_DATE - INTERVAL '30 days')
        +
        (SELECT COALESCE(SUM(total_value), 0)
         FROM customer_due_stock
         WHERE (status = 'fully_fulfilled' OR (remaining_value = 0 AND remaining_quantity = 0))
         AND created_at >= CURRENT_DATE - INTERVAL '30 days')
    ) INTO total_revenue;
    
    SELECT 
        COALESCE(SUM(amount), 0)
    INTO total_expenses
    FROM store_expenses
    WHERE expense_date >= CURRENT_DATE - INTERVAL '30 days';
    
    SELECT 
        COALESCE(SUM(total_amount - paid_amount), 0)
    INTO pending_bills_amount
    FROM bills
    WHERE status IN ('pending', 'partial');
    
    SELECT 
        COALESCE(SUM(due_amount), 0)
    INTO unbilled_stock_value
    FROM unbilled_stock
    WHERE status = 'pending';
    
    monthly_profit := total_revenue - total_expenses;
    profit_margin := CASE 
        WHEN total_revenue > 0 THEN (monthly_profit / total_revenue) * 100
        ELSE 0
    END;
    
    -- Count critical action items
    SELECT COUNT(*) INTO critical_stock_items
    FROM products
    WHERE current_stock = 0 OR current_stock <= min_stock_level;
    
    SELECT COUNT(*) INTO pending_approvals
    FROM staff_usage
    WHERE status = 'pending';
    
    SELECT COUNT(*) INTO overdue_warehouse
    FROM warehouse_due
    WHERE status = 'pending' AND expected_date < CURRENT_DATE;
    
    -- Build stock health JSON
    stock_health := json_build_object(
        'total_products', total_products,
        'low_stock_count', low_stock_count,
        'out_of_stock_count', out_of_stock_count,
        'overstocked_count', overstocked_count,
        'total_inventory_value', total_inventory_value,
        'health_score', CASE
            WHEN out_of_stock_count > 0 THEN 'critical'
            WHEN low_stock_count > total_products * 0.2 THEN 'warning'
            ELSE 'healthy'
        END
    );
    
    -- Build finance health JSON
    finance_health := json_build_object(
        'monthly_revenue', total_revenue,
        'monthly_expenses', total_expenses,
        'monthly_profit', monthly_profit,
        'profit_margin', profit_margin,
        'pending_bills', pending_bills_amount,
        'unbilled_stock_value', unbilled_stock_value,
        'health_score', CASE
            WHEN monthly_profit < 0 THEN 'critical'
            WHEN profit_margin < 10 THEN 'warning'
            ELSE 'healthy'
        END
    );
    
    -- Build recommendations array
    recommendations := ARRAY[]::JSON[];
    
    -- Stock recommendations
    IF out_of_stock_count > 0 THEN
        recommendations := recommendations || json_build_object(
            'type', 'critical',
            'category', 'stock',
            'title', 'Out of Stock Products',
            'message', out_of_stock_count || ' products are completely out of stock',
            'action', 'Review and reorder immediately',
            'link', '/dashboard/products'
        )::JSON;
    END IF;
    
    IF low_stock_count > 0 THEN
        recommendations := recommendations || json_build_object(
            'type', 'warning',
            'category', 'stock',
            'title', 'Low Stock Alert',
            'message', low_stock_count || ' products below minimum stock level',
            'action', 'Plan restocking for these items',
            'link', '/dashboard/products'
        )::JSON;
    END IF;
    
    IF overstocked_count > 0 THEN
        recommendations := recommendations || json_build_object(
            'type', 'info',
            'category', 'stock',
            'title', 'Overstocked Items',
            'message', overstocked_count || ' products have excess inventory',
            'action', 'Consider promotional offers',
            'link', '/dashboard/products'
        )::JSON;
    END IF;
    
    -- Finance recommendations
    IF monthly_profit < 0 THEN
        recommendations := recommendations || json_build_object(
            'type', 'critical',
            'category', 'finance',
            'title', 'Negative Monthly Profit',
            'message', 'Expenses exceed revenue by ' || ABS(monthly_profit),
            'action', 'Review and reduce operational costs',
            'link', '/dashboard/store-expenses'
        )::JSON;
    END IF;
    
    IF pending_bills_amount > total_revenue * 0.3 AND total_revenue > 0 THEN
        recommendations := recommendations || json_build_object(
            'type', 'warning',
            'category', 'finance',
            'title', 'High Pending Bills',
            'message', 'Pending bills amount to ' || pending_bills_amount,
            'action', 'Follow up on payment collections',
            'link', '/dashboard/bills'
        )::JSON;
    END IF;
    
    IF unbilled_stock_value > 0 THEN
        recommendations := recommendations || json_build_object(
            'type', 'info',
            'category', 'finance',
            'title', 'Unbilled Stock Available',
            'message', unbilled_stock_value || ' worth of stock awaiting billing',
            'action', 'Process pending bills',
            'link', '/dashboard/unbilled-stock'
        )::JSON;
    END IF;
    
    -- Operational recommendations
    IF pending_approvals > 0 THEN
        recommendations := recommendations || json_build_object(
            'type', 'warning',
            'category', 'operations',
            'title', 'Pending Staff Requests',
            'message', pending_approvals || ' staff usage requests awaiting approval',
            'action', 'Review and approve/reject',
            'link', '/dashboard/staff-usage'
        )::JSON;
    END IF;
    
    IF overdue_warehouse > 0 THEN
        recommendations := recommendations || json_build_object(
            'type', 'critical',
            'category', 'operations',
            'title', 'Overdue Warehouse Deliveries',
            'message', overdue_warehouse || ' deliveries past expected date',
            'action', 'Contact suppliers for status',
            'link', '/dashboard/warehouse-due'
        )::JSON;
    END IF;
    
    -- Combine all metrics
    result := json_build_object(
        'stock_health', stock_health,
        'finance_health', finance_health,
        'recommendations', recommendations,
        'last_updated', NOW()
    );
    
    RETURN result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION get_dashboard_summary()
RETURNS TABLE (
    metric_type TEXT,
    metric_name TEXT,
    metric_value DECIMAL,
    display_value TEXT,
    status TEXT
) AS $$
BEGIN
    RETURN QUERY
    WITH stock_metrics AS (
        SELECT 
            'stock' as metric_type,
            'Total Products' as metric_name,
            COUNT(*)::DECIMAL as metric_value,
            COUNT(*)::TEXT as display_value,
            'info' as status
        FROM products
        UNION ALL
        SELECT 
            'stock',
            'Low Stock',
            COUNT(*)::DECIMAL,
            COUNT(*)::TEXT,
            CASE WHEN COUNT(*) > 0 THEN 'warning' ELSE 'success' END
        FROM products
        WHERE current_stock <= min_stock_level AND current_stock > 0
        UNION ALL
        SELECT 
            'stock',
            'Out of Stock',
            COUNT(*)::DECIMAL,
            COUNT(*)::TEXT,
            CASE WHEN COUNT(*) > 0 THEN 'critical' ELSE 'success' END
        FROM products
        WHERE current_stock = 0
        UNION ALL
        SELECT 
            'stock',
            'Inventory Value',
            COALESCE(SUM(current_stock * cost_price), 0),
            '₹' || COALESCE(SUM(current_stock * cost_price), 0)::TEXT,
            'info'
        FROM products
    ),
    finance_metrics AS (
        SELECT 
            'finance',
            'Monthly Revenue',
            (
                (SELECT COALESCE(SUM(COALESCE(total_bill_value, total_value, 0)), 0)
                 FROM unbilled_stock
                 WHERE status IN ('billed', 'closed')
                 AND created_at >= CURRENT_DATE - INTERVAL '30 days')
                +
                (SELECT COALESCE(SUM(COALESCE(total_bill_amount, total_value, 0)), 0)
                 FROM staff_usage
                 WHERE billing_status IN ('BILLED', 'PARTIAL_BILLED')
                 AND created_at >= CURRENT_DATE - INTERVAL '30 days')
                +
                (SELECT COALESCE(SUM(total_value), 0)
                 FROM customer_due_stock
                 WHERE (status = 'fully_fulfilled' OR (remaining_value = 0 AND remaining_quantity = 0))
                 AND created_at >= CURRENT_DATE - INTERVAL '30 days')
            ) as metric_value,
            '₹' || (
                (SELECT COALESCE(SUM(COALESCE(total_bill_value, total_value, 0)), 0)
                 FROM unbilled_stock
                 WHERE status IN ('billed', 'closed')
                 AND created_at >= CURRENT_DATE - INTERVAL '30 days')
                +
                (SELECT COALESCE(SUM(COALESCE(total_bill_amount, total_value, 0)), 0)
                 FROM staff_usage
                 WHERE billing_status IN ('BILLED', 'PARTIAL_BILLED')
                 AND created_at >= CURRENT_DATE - INTERVAL '30 days')
                +
                (SELECT COALESCE(SUM(total_value), 0)
                 FROM customer_due_stock
                 WHERE (status = 'fully_fulfilled' OR (remaining_value = 0 AND remaining_quantity = 0))
                 AND created_at >= CURRENT_DATE - INTERVAL '30 days')
            )::TEXT as display_value,
            'info' as status
        UNION ALL
        SELECT 
            'finance',
            'Monthly Expenses',
            COALESCE(SUM(amount), 0),
            '₹' || COALESCE(SUM(amount), 0)::TEXT,
            'info'
        FROM store_expenses
        WHERE expense_date >= CURRENT_DATE - INTERVAL '30 days'
        UNION ALL
        SELECT 
            'finance',
            'Pending Bills',
            COALESCE(SUM(total_amount - paid_amount), 0),
            '₹' || COALESCE(SUM(total_amount - paid_amount), 0)::TEXT,
            CASE 
                WHEN COALESCE(SUM(total_amount - paid_amount), 0) > 10000 THEN 'warning'
                ELSE 'info'
            END
        FROM bills
        WHERE status IN ('pending', 'partial')
    )
    SELECT * FROM stock_metrics
    UNION ALL
    SELECT * FROM finance_metrics;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
