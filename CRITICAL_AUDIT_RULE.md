# ⚠️ CRITICAL AUDIT RULE: Event Time Entry

## Core Principle

**Audit is ONLY for counting physical stock in the store.**

**All stock movements MUST be entered at EVENT TIME, NOT during audit.**

---

## 🎯 The Rule

### ✅ AUDIT DOES:
- Count physical stock on shelves (Normal Shelf Stock)
- Auto-fetch data from event entry modules
- Calculate differences (System vs Final Physical)
- Generate reports

### ❌ AUDIT DOES NOT:
- Accept manual entry of stock movements
- Allow retrospective entry of unbilled/staff usage/etc.
- Permit data manipulation during audit session

---

## 📋 Event Time Entry Modules

All stock movements must be entered in their dedicated modules **AT THE TIME THEY OCCUR**:

### 1. **Unbilled / Due Stock Module**
**WHEN:** At the exact moment stock is given without a bill  
**WHERE:** Unbilled Stock Entry Form

**Required Fields:**
- ✓ Customer/Person Name
- ✓ Customer ID (auto-generated or selected)
- ✓ Mobile Number (for SMS notifications)
- ✓ Product
- ✓ Quantity
- ✓ Value (auto-calculated from DP)
- ✓ PV/MRP (auto-calculated)
- ✓ Given Date

**Features:**
- Search customer by name
- View total unbilled value per customer
- Set credit limit per customer
- Alert when limit exceeded
- Auto-remove when billed (from billing software)

**Audit Behavior:**
- ✓ Auto-fetched into audit
- ❌ No manual re-entry allowed
- ✓ Read-only in audit view

---

### 2. **Staff Usage / Owner Usage Module**
**WHEN:** When staff/owner takes products for personal use  
**WHERE:** Staff Usage Entry Form

**Required Fields:**
- ✓ Staff Member Name
- ✓ Product
- ✓ Quantity
- ✓ Value (auto-calculated)
- ✓ Usage Date
- ✓ Purpose/Notes

**Audit Behavior:**
- ✓ Auto-fetched into audit
- ❌ No manual re-entry allowed

---

### 3. **Courier / In-Transit Stock Module**
**WHEN:** When stock is sent via courier/delivery  
**WHERE:** Courier Stock Entry Form

**Required Fields:**
- ✓ Courier Company
- ✓ Tracking Number
- ✓ Destination
- ✓ Product
- ✓ Quantity
- ✓ Dispatch Date
- ✓ Expected Delivery

**Audit Behavior:**
- ✓ Auto-fetched into audit
- ❌ No manual re-entry allowed

---

### 4. **Expired / Damaged Stock Module**
**WHEN:** When products are found expired or damaged  
**WHERE:** Expired/Damaged Stock Entry Form

**Required Fields:**
- ✓ Product
- ✓ Quantity
- ✓ Reason (Expired/Damaged/Other)
- ✓ Batch Number (if applicable)
- ✓ Expiry Date
- ✓ Loss Value (auto-calculated)
- ✓ Date Found

**Audit Behavior:**
- ✓ Auto-fetched into audit
- ❌ No manual re-entry allowed

---

### 5. **Warehouse Due Stock Module**
**WHEN:** When stock is sent to or expected from warehouse  
**WHERE:** Warehouse Due Entry Form

**Required Fields:**
- ✓ Warehouse Name
- ✓ Product
- ✓ Quantity
- ✓ Transfer Date
- ✓ Reference Number
- ✓ Status (Sent/Received)

**Audit Behavior:**
- ✓ Auto-fetched into audit
- ❌ No manual re-entry allowed

---

### 6. **Dynamic Due Stock / Billing Adjustment Module**
**WHEN:** When billing software adjustments are needed  
**WHERE:** Billing Adjustment Entry Form

**Required Fields:**
- ✓ Product
- ✓ Adjustment Quantity
- ✓ Reason
- ✓ Reference Invoice
- ✓ Adjustment Date

**Audit Behavior:**
- ✓ Auto-fetched into audit
- ❌ No manual re-entry allowed

---

## 🔄 Workflow Example

### ❌ WRONG WAY (Old System):
```
1. Month ends
2. Start audit
3. Manually enter all unbilled stock during audit
4. Manually enter staff usage during audit
5. Try to remember what happened last month
```

### ✅ CORRECT WAY (New System):
```
DAY 1:
- Customer takes ₹5000 worth of stock without bill
  → Immediately enter in Unbilled Stock Module

DAY 5:
- Staff member uses 2 products
  → Immediately enter in Staff Usage Module

DAY 10:
- Find 3 expired items
  → Immediately enter in Expired Stock Module

DAY 30 (Audit Day):
- Only count physical stock on shelves
- System auto-fetches all event entries
- Calculate Final Physical = Physical - Customer Due
- System calculates difference automatically
```

---

## 📊 Unbilled Stock - Detailed Features

### Customer Search & Tracking:
```
Search "Rajesh Kumar" →
  Total Unbilled: ₹25,000
  Credit Limit: ₹50,000
  Remaining: ₹25,000
  Last Entry: 5 days ago
```

### Credit Limit Management:
- Set custom limit per customer
- Alert when 80% limit reached
- Block entry when limit exceeded
- SMS notification to customer

### When Customer Bills:
```
1. Customer gets billed in billing software
2. Billing software updates our system (webhook/API)
3. Products automatically removed from Unbilled Stock
4. Customer's available limit increases
```

### Audit Integration:
```
Physical Stock Components:
  Store Stock: 100 units (Manual count)
  + Unbilled: 20 units (Auto-fetched)
  + Staff Usage: 5 units (Auto-fetched)
  + Warehouse: 10 units (Auto-fetched)
  = Physical Stock: 135 units

Customer Due Deduction:
  - Customer Due: 15 units (Auto-fetched)
  
Final Physical: 120 units

System Stock: 125 units
Difference: 125 - 120 = 5 units (Shortage)
```

---

## 🎯 Benefits

### 1. **Accuracy**
- Real-time data entry
- No memory reliance
- No retrospective guessing

### 2. **Accountability**
- Each entry has timestamp
- User tracking
- Audit trail

### 3. **Customer Management**
- Track unbilled amounts per customer
- Prevent over-lending
- SMS notifications
- Credit limit enforcement

### 4. **Audit Efficiency**
- Only count physical stock
- No data entry during audit
- Instant calculations
- Clear reports

### 5. **Financial Control**
- Know exact receivables
- Track staff usage patterns
- Monitor losses
- Better inventory management

---

## 🚨 Implementation Checklist

### For Store Staff:
- [ ] Understand Event Time Entry concept
- [ ] Know which module to use for each event
- [ ] Enter data immediately when event occurs
- [ ] Never skip entries "to do later"

### For Managers:
- [ ] Train staff on all 6 modules
- [ ] Set customer credit limits
- [ ] Review unbilled stock weekly
- [ ] Monitor staff usage patterns

### For Audit Day:
- [ ] Only count physical stock
- [ ] Verify auto-fetched data is accurate
- [ ] Review differences
- [ ] Generate reports

---

## 💡 Remember

> **"If it happens, log it immediately. If you're auditing, only count what you see."**

This separation ensures:
- ✅ Accurate stock tracking
- ✅ Real-time data
- ✅ Clean audits
- ✅ Financial control
- ✅ Customer management
