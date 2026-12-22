# MarketBasket — Abuja’s Online Foodstuff Market
> **Brand Tagline:** *Your Market, Delivered.*  
> **Service Area:** Abuja, Federal Capital Territory (FCT), Nigeria.

---

## 🥬 Project Overview

**MarketBasket** is a modern, mobile-first e-commerce web application designed specifically for the foodstuff purchasing habits of households, busy working professionals, caterers, and restaurants across Abuja, Nigeria.

Unlike traditional supermarkets that mark up prices or multi-vendor marketplaces where quality is uncontrolled, MarketBasket handles the local market shopping on behalf of its customers. Trained shoppers hand-inspect raw foodstuffs and everyday cooking ingredients directly at major Abuja wholesale hubs—including **Utako Market**, **Wuse Market**, **Dutse Market**, and local farm gates—and arrange direct doorstep dispatch to any district across the Federal Capital Territory.

---

## 🎨 1. Brand Identity & Visual Direction

- **Primary Colors:** Deep Forest Green (`#0f3e2e`), Warm Cream/Off-white backgrounds (`#FCFAF6`), and Restrained Warm Orange/Terracotta accents (`#E67E22`).
- **Design Philosophy:** Clean, premium, trustworthy, and welcoming with generous whitespace, subtle rounded card elevations, clear Nigerian Naira (₦) typography, and high-resolution foodstuff photography.
- **Tone:** A dependable, professional partner for Nigerian households and culinary businesses, avoiding cartoonish graphics and generic corporate templates.

---

## 🚀 2. Core Functional Features

### 🛍️ A. Product Catalogue & Strict Unit Integrity
- **Staples & Specialties:** Benue Sweet White Yam, Ijebu and Edo Yellow Garri, Abakaliki stone-free local rice, sweet honey beans (Oloyin), fresh Jos tomatoes, fiery Ata Rodo (scotch bonnet), Tatase bell peppers, Aliero dry red onions, pure Nsukka red palm oil, sand-free Calabar crayfish, smoked Mangala catfish, hand-peeled Egusi, and fresh dawn-harvested Ugwu leaves.
- **Strict Variant & Unit Independence:** Each variant has its own isolated price and measurement unit (e.g., *1 Large Tuber* vs. *Set of 3 Tubers*; *1 Derica* vs. *1 Paint Bucket (4kg)* vs. *25kg Half Bag*). Units are never treated as interchangeable.
- **Timestamped Market Pricing:** Every product records when its price benchmark was last updated at Abuja markets.
- **Clear Demo Disclaimers:** All sample prices and stock indicators are clearly marked as **DEMO BENCHMARKS**.

### 🛒 B. Shopping Cart & District-Aware Checkout
- **Slide-Over Basket Drawer:** Live quantity adjustments, unit displays, and per-item shopper notes (e.g., *"Select firm tubers with dry heads"*, *"Blend-ready peppers"*).
- **Free delivery, Wednesday and Saturday:** Customers see one final price per item. Orders paid by Monday 8 PM arrive on Wednesday, and by Thursday 8 PM on Saturday (Lagos time).
- **Minimum order ₦35,000:** Checked on the site and enforced in the database. The owner can change it in Admin.
- **Paystack Payments:** Payments start on the server (`paystack-init`). An order counts as paid only after Paystack's API confirms it (`verify-paystack`, the signed `paystack-webhook`, or the automatic `paystack-recheck`). Wrong amounts and double payments go to *Payment Problems* in Admin.

### 📝 C. Custom Shopping List ("Your List. Our Market Run.")
- **Signature Differentiator:** Allows customers to request hard-to-find ingredients, regional soup thickeners, live snails, or specific varieties not in the standard catalogue.
- **Repeatable Dynamic Rows:** Name, Quantity, Unit (derica, paint bucket, tuber, kg, etc.), Quality/Variety specifications, and notes.
- **Preset Shortcuts:** One-click presets for *Sunday Soup Essentials* and *Monthly Pantry Restock*.
- **Photographed List Attachment:** Support for attaching photographs of handwritten market notes.
- **Strict Approval Workflow:**
  1. Customer submits shopping list (**Zero upfront charge**).
  2. MarketBasket checks live morning market vendor prices.
  3. MarketBasket issues an itemized quotation with expiry.
  4. Customer reviews, approves, or requests adjustments.
  5. Customer pays approved amount via Paystack.
  6. Sourcing team executes market purchase and delivers.

### 📦 D. Customer Account & 7-Stage Order Tracker
- **Customer Persona:** Dr. Amina Bello, Wuse 2, Abuja.
- **Real-Time Step-by-Step Progress Pipeline:**
  1. `Order Received`
  2. `Payment Confirmed`
  3. `Shopping in Progress` (shows assigned market location and shopper name)
  4. `Items Checked & Packed` (quality inspection & sorting passed)
  5. `Awaiting Dispatch`
  6. `Out for Delivery` (shows assigned rider name, phone, and vehicle plate)
  7. `Delivered`
- **Quotation Management Hub:** Direct review and one-click demo approval of prepared quotes.

### ⚙️ E. Staff & Admin Operations Desk
- **Overview Analytics:** Money received, the owner's gain, active orders, and custom lists awaiting quotations. Only paid orders are counted.
- **Product & Price Manager:** Edit variant prices, update measurement units, toggle seasonal stock availability, and log new items.
- **Custom Shopping Request Desk:** Price incoming customer lists line-by-line, add staff notes, and issue quotations.
- **Accounts:** The owner's account and the shopper's account, per order and per delivery day, with a combined shopping list. The shopper's login sees only the shopper's account.
- **Prices & Delivery Cost:** Enter the shopper's price and the customer's price is worked out. The owner can change the delivery cost and minimum order.
- **Rider Dispatch Coordinator:** Assign delivery riders and track transit times.

---

## 🛠️ 3. Technical Architecture

| Layer | Technology |
|---|---|
| **Framework** | React 19 (Functional Components, Hooks, Context API) |
| **Language** | TypeScript (Strict type checks, explicit domain models) |
| **Styling** | Tailwind CSS (Custom brand tokens, responsive grid layouts) |
| **Icons** | Lucide React |
| **Build Tool** | Vite 6 |
| **Planned Backend** | Supabase (PostgreSQL, Row-Level Security, Auth, Storage) |
| **Payments** | Paystack (server-side verification + HMAC-SHA512 webhook signature validation) |

---

## 💻 4. Running the Project Locally

```bash
# Navigate to project directory
cd /Users/book/.gemini/antigravity/scratch/marketbasket-abuja

# Install dependencies (already installed)
npm install

# Start Vite development server
npm run dev

# Build for production
npm run build
```

---

## 🛡️ 5. Business Rules Enforced

1. **Abuja Regional Focus:** Sourcing centers around Utako Market, Wuse Market, and Abuja abattoirs.
2. **Customer Consent on Substitutions:** Never silently substitute items or inflate prices without explicit customer approval.
3. **Quotation Validity Window:** Quotations carry an expiry timestamp due to daily food price fluctuations in Abuja wholesale markets.
4. **Isolated Order Historical Pricing:** Item unit prices are locked at order creation time so that subsequent catalogue price updates never alter historical customer receipts.
