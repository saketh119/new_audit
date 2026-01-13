# 🔍 CLARIFICATION: Unbilled Stock vs Store Due to Customer

## Your Confusion is Valid!

You're correct - there ARE two different modules that seem to track the same thing. Let me clarify:

---

## 📊 The Two Modules

### 1️⃣ **UNBILLED STOCK** (What We Just Implemented)
**Table:** `unbilled_stock`  
**Location:** `/dashboard/unbilled-stock`

**Purpose:**  
Track products **GIVEN to customers WITHOUT billing** (customer took products, no invoice yet)

**Scenario:**
- Customer walks in, takes 10 boxes of Product A
- You give them WITHOUT billing (on credit)
- Payment may or may not be received
- Billing will happen later in external billing system

**Key Points:**
- Focus: **Stock given without invoice**
- Payment tracking: Optional (advance/partial/none)
- Entry type: Products ALREADY GIVEN to customer
- Status flow: pending → billed → closed

---

### 2️⃣ **STORE DUE TO CUSTOMER** (Existing Module)
**Table:** `customer_due_stock`  
**Location:** `/dashboard/due-stock` 

**Purpose:**  
Track products **OWED to customers** (customer PAID but products not delivered yet)

**Scenario:**
- Customer ordered and PAID for 5 boxes of Product B
- Product is out of stock or not available today
- You owe them the delivery
- This is a "due delivery" or "backorder"

**Key Points:**
- Focus: **Products owed for future delivery**
- Payment: **ALREADY RECEIVED** (payment_status: 'paid')
- Entry type: Products NOT YET GIVEN to customer
- Status flow: pending delivery → delivered

---

## 🎯 Key Differences

| Aspect | Unbilled Stock | Store Due to Customer |
|--------|---------------|----------------------|
| **Direction** | Stock WENT OUT (customer took it) | Stock NEEDS TO GO OUT (customer waiting) |
| **Payment** | May or may not be paid yet | ALREADY PAID |
| **Billing** | NOT YET BILLED | Usually pre-billed or will be billed on delivery |
| **Physical Stock** | Already with customer | Still in warehouse or on order |
| **Finance Impact** | RECEIVABLE (they owe you) | LIABILITY (you owe them) |
| **Audit Deduction** | Deduct from stock (not in store) | Deduct from stock (reserved for customer) |
| **Reason** | Credit sales, trust-based | Out of stock, pre-order, damaged replacement |

---

## 📝 Real-World Examples

### Example 1: Unbilled Stock
```
Date: Jan 10, 2026
Customer: Rajesh
Action: Rajesh takes 20 boxes of Product X without paying
Entry: Unbilled Stock
Details:
  - Product X: 20 boxes
  - Value: ₹10,000
  - Payment: ₹0 (no payment received)
  - Due: ₹10,000
  - Status: pending (awaiting billing)

Finance: ₹10,000 RECEIVABLE (Rajesh owes you)
Stock: 20 boxes deducted from physical stock
```

### Example 2: Store Due to Customer
```
Date: Jan 10, 2026
Customer: Priya
Action: Priya PAID ₹5,000 for Product Y but it's out of stock
Entry: Customer Due Stock (Store Due to Customer)
Details:
  - Product Y: 10 boxes
  - Value: ₹5,000
  - Payment: ₹5,000 (ALREADY PAID)
  - Status: pending delivery
  - Due Date: Jan 15, 2026

Finance: ₹5,000 LIABILITY (You owe Priya the products)
Stock: 10 boxes will be reserved when received
```

---

## 🤔 When to Use Which Module?

### Use **UNBILLED STOCK** when:
- ✅ Customer takes products NOW without invoice
- ✅ You're doing credit sales
- ✅ Payment might come later
- ✅ You need to track receivables
- ✅ Products already left your store

### Use **CUSTOMER DUE STOCK** when:
- ✅ Customer PAID but products not available
- ✅ Pre-orders / advance bookings
- ✅ Out of stock situations
- ✅ Replacement for damaged goods
- ✅ Products still need to be delivered

---

## 🔄 Audit Integration

### Both modules deduct from stock in audit:

**Unbilled Stock:**
```
System Stock - Shelf Stock - Unbilled Stock - Staff Usage - ...
```
Reason: Products not physically in store (customer has them)

**Customer Due Stock:**
```
System Stock - Shelf Stock - Customer Due - Staff Usage - ...
```
Reason: Products reserved/committed for delivery (can't sell to others)

---

## 💡 Recommendation

Given the confusion, here are options:

### Option 1: Keep Both (Recommended)
**Why:** They serve DIFFERENT purposes
- **Unbilled Stock** = Credit sales tracking (receivables)
- **Customer Due** = Delivery obligations (liabilities)

Both are needed for complete business tracking.

### Option 2: Rename for Clarity
Current names are confusing. Suggest:

| Current Name | Better Name |
|-------------|------------|
| Unbilled Stock | **Customer Credit Sales** or **Unbilled Deliveries** |
| Store Due to Customer | **Pending Customer Deliveries** or **Backorders** |

### Option 3: Merge (Not Recommended)
Could merge into one "Customer Transactions" module, but:
- ❌ Mixes receivables with liabilities
- ❌ Confusing accounting
- ❌ Different business workflows

---

## 📋 Summary Table

| Metric | Unbilled Stock | Customer Due Stock |
|--------|---------------|-------------------|
| Customer has products? | ✅ YES | ❌ NO |
| Payment received? | Maybe | ✅ YES |
| Invoice issued? | ❌ NO | Maybe |
| Finance classification | RECEIVABLE (Asset) | LIABILITY |
| Physical location | With customer | In warehouse/on order |
| Urgency | Bill them soon | Deliver to them soon |

---

## ✅ What to Do Now?

1. **Keep Both Modules** - They're both needed
2. **Rename for Clarity** (optional):
   - "Unbilled Stock" → "Customer Credit Sales"
   - "Store Due to Customer" → "Pending Deliveries"
3. **Train Staff** on when to use each
4. **Update Documentation** to clarify the difference

---

## 🎯 Clear Decision Rule

**Ask yourself: "Does the customer have the products?"**

- **YES** → Use **Unbilled Stock** (they took it, need to bill them)
- **NO** → Use **Customer Due Stock** (they're waiting, need to deliver)

---

**Your confusion was completely justified!** The names are indeed similar and both deal with customers. But the business logic is different:

- **Unbilled Stock** = They took it, you need to collect money
- **Customer Due** = They paid, you need to give products

Does this clarify the difference?
