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
- **Abuja Delivery Fee Matrix:** Dynamically calculates exact dispatch charges by district:
  - *Phase 1:* Wuse 1 & 2 (₦1,200), Maitama (₦1,500), Garki (₦1,400), Asokoro (₦1,600)
  - *Phase 2:* Utako & Jabi (₦1,200), Gwarinpa (₦1,800), Katampe & Mabushi (₦1,500), Guzape (₦1,800)
  - *Phase 3:* Apo & Gudu (₦2,000), Life Camp (₦1,800), Lokogoma (₦2,200)
  - *Suburbs:* Kubwa (₦2,800), Lugbe (₦2,500), Dawaki/Dutse (₦2,600), Bwari (₦3,500), Karu/Nyanya (₦3,000)
- **Monnify Payments:** Card, bank transfer and USSD through Monnify's checkout. Every payment is confirmed server-side with Monnify's API (`verify-monnify`) and by a signed webhook (`monnify-webhook`) before an order is marked paid.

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
  5. Customer pays approved amount via Monnify.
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
- **Overview Analytics:** Total revenue, gross contribution margin, active sourcing runs, and custom lists awaiting quotations.
- **Product & Price Manager:** Edit variant prices, update measurement units, toggle seasonal stock availability, and log new items.
- **Custom Shopping Request Desk:** Price incoming customer lists line-by-line, calculate delivery fees, add staff notes, and issue quotations.
- **Sourcing & Margin Analytics:** Record actual market purchase cost, packaging expenses, and compare customer delivery fees collected against dispatch rider payouts.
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
| **Payments** | Monnify (server-side verification + HMAC-SHA512 webhook signature validation) |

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
