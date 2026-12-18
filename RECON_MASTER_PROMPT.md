RECON — MASTER ENGINEERING & DEVELOPMENT PROMPT

Complete Product Specification · System Design · Architecture · UI/UX · Agent Instructions · Execution Workflow

Document type: Master project specification and engineering instructions
Project name: RECON
Project category: Business Operations / Financial Reconciliation SaaS
Project type: Full-stack MERN web application
Assessment: Frigga Cloud — Software Developer Intern Practical Assessment
Primary implementation agent: OpenCode
Secondary engineering and review agent: Code0
Development environment: VS Code
Database: MongoDB
Deadline: December 19, 2026 — 4:00 PM IST

PART 1 — PROJECT IDENTITY AND VISION

1.1 Product name

RECON

1.2 Product tagline

Know what you ordered. Know what you received. Know what you owe.

1.3 Product definition

RECON is a business transaction reconciliation platform designed to help businesses verify the accuracy of transactions between purchase orders, actual deliveries, and supplier invoices.

It connects three important business records:

Purchase Orders — what the business agreed to purchase.

Delivery Records — what the business actually received.

Supplier Invoices — what the supplier is charging the business.

RECON compares these records, identifies discrepancies, calculates potential financial exposure, and provides a structured workflow for investigating and resolving those discrepancies.

1.4 Long-term product vision

The long-term vision is to develop RECON into a reliable transaction verification and reconciliation infrastructure platform for businesses.

Potential future capabilities include:

Automated invoice extraction.

Document processing.

Advanced supplier analytics.

Accounting software integrations.

ERP integrations.

Automated reconciliation.

Supplier performance analysis.

Multi-organization management.

Audit and compliance reporting.

AI-assisted discrepancy investigation.

These are future possibilities, not MVP requirements.

Important: Do not attempt to build the entire long-term vision within this assessment. Build a complete, technically sound, usable first product.

1.5 Product positioning

RECON is not simply:

An inventory management application.

A supplier contact manager.

A purchase order CRUD application.

A dashboard with decorative charts.

Its primary value is the ability to connect business transactions and identify inconsistencies between them.

Every important architectural and product decision must support this central purpose.

PART 2 — PROBLEM DEFINITION

2.1 The real-world problem

Businesses purchase products and services from suppliers.

During this process, the business may generate or receive multiple records for the same transaction.

For example:

A business orders 100 units of a product at ₹100 per unit.

The supplier delivers:

First delivery: 60 units.

Second delivery: 32 units.

The total delivered quantity is 92 units.

However, the supplier sends an invoice for 100 units.

The business now has a mismatch:

Record

Quantity

Purchase order

100

Total received

92

Invoiced

100

Missing quantity

8

Over-invoiced quantity

8

If the discrepancy is not identified, the business may pay for products it did not receive.

RECON must identify this situation automatically and make the financial and operational impact visible.

2.2 Problems RECON must solve

Businesses may not notice quantity mismatches.

Invoices may contain incorrect prices.

Invoices may charge for undelivered quantities.

Multiple partial deliveries make manual verification difficult.

Discrepancies may remain unresolved.

Businesses may lack a centralized history of investigations.

Financial exposure may remain invisible until payment.

2.3 The solution

RECON provides:

Centralized transaction records.

Automatic reconciliation.

Discrepancy identification.

Financial impact calculation.

Investigation and resolution tracking.

Supplier-level visibility.

A dashboard showing reconciliation health.

PART 3 — USERS AND ACCESS CONTROL

3.1 MVP user model

For the assessment MVP, implement one primary user role:

Business Administrator

The administrator owns and manages the business records associated with their account.

The application should be designed so additional roles can be introduced later without rewriting the architecture.

Do not build a complex multi-role permission system now.

3.2 User responsibilities

The authenticated user can:

Manage suppliers.

Create purchase orders.

Record deliveries.

Record invoices.

Run reconciliation.

View discrepancies.

Investigate discrepancies.

Resolve discrepancies.

View dashboard information.

View activity history.

3.3 Data isolation

This is mandatory.

Every business record must be associated with its owner.

The backend must enforce ownership using the authenticated user's ID.

Never trust a user ID supplied by the frontend.

Never rely only on hiding records in the frontend to provide security.

Every relevant database query must enforce ownership.

PART 4 — MVP FUNCTIONAL REQUIREMENTS

Implement the following modules in the specified order.

MODULE 1 — AUTHENTICATION

Required features

User registration.

User login.

Logout.

Current-user retrieval.

Protected frontend routes.

Protected backend routes.

Password hashing.

Token expiration.

Authentication error handling.

User fields

Full name.

Email.

Password hash.

Created date.

Updated date.

Requirements

Normalize email addresses.

Enforce unique email addresses.

Validate password requirements.

Never store plaintext passwords.

Never return password hashes in API responses.

Handle invalid credentials consistently.

Handle expired or invalid tokens.

Use secure cookie-based authentication where the deployment architecture supports it.

For a local assessment MVP, if using bearer tokens instead, keep authentication logic centralized and avoid scattering token handling across components.

Do not place sensitive credentials in frontend environment variables.

MODULE 2 — DASHBOARD

The dashboard is the primary landing page after authentication.

Required metrics

Total suppliers.

Total purchase orders.

Total invoices.

Open discrepancies.

Under-investigation discrepancies.

Resolved discrepancies.

Financial exposure from unresolved discrepancies.

Dashboard sections

A. Overview cards

Show important business metrics.

B. Discrepancy overview

Show unresolved discrepancies and their severity.

C. Recent transactions

Show recently created purchase orders, deliveries, and invoices.

D. Recent activity

Show important user actions.

E. Reconciliation health

Show the number of transactions reconciled, transactions with discrepancies, and transactions awaiting complete records.

Important requirements

All figures must come from the backend.

No hardcoded dashboard statistics.

No fake chart data.

Empty states must be designed.

Dashboard data must refresh after relevant operations.

Avoid unnecessary repeated API calls.

MODULE 3 — SUPPLIER MANAGEMENT

Supplier fields

Supplier ID.

Supplier name.

Contact person.

Email.

Phone.

Address.

Optional notes.

Owner ID.

Created date.

Updated date.

Operations

Create supplier.

View supplier list.

View supplier details.

Edit supplier.

Search suppliers.

View supplier transaction history.

Validation

Supplier name is required.

Email must be valid when provided.

Phone must follow reasonable validation rules.

Prevent accidental deletion of suppliers linked to existing transactions.

Use archive/deactivation where deletion could damage transaction history.

MODULE 4 — PURCHASE ORDER MANAGEMENT

A purchase order represents what the business agreed to purchase.

Purchase order fields

PO ID.

PO number.

Supplier ID.

Order date.

Expected delivery date.

Line items.

Subtotal.

Tax, if supported.

Total amount.

Status.

Notes.

Owner ID.

Created date.

Updated date.

Purchase order line item

Each item should contain:

Description.

SKU or item reference, optional.

Ordered quantity.

Unit price.

Unit of measurement, optional.

Tax percentage, optional.

Operations

Create purchase order.

View purchase orders.

View individual purchase order.

Edit eligible purchase orders.

Search by PO number.

Filter by supplier.

Filter by status.

View related deliveries.

View related invoices.

View related discrepancies.

Validation

At least one line item.

Positive quantities.

Non-negative prices.

Valid supplier.

Valid dates.

Unique PO number within the user's account.

Important business rule

Do not allow an edit to silently invalidate an existing reconciliation.

When an underlying purchase order changes, mark the affected reconciliation as needing recalculation.

Preserve transaction history where practical.

MODULE 5 — DELIVERY MANAGEMENT

A delivery represents goods actually received by the business.

Delivery fields

Delivery ID.

Delivery reference number.

Purchase order ID.

Delivery date.

Line items.

Notes.

Owner ID.

Created date.

Delivery line item

Associated purchase order line item.

Description.

Delivered quantity.

Operations

Record delivery.

View deliveries.

View delivery details.

View deliveries associated with a PO.

Support multiple partial deliveries.

Edit or correct a delivery with an auditable history.

Critical calculation

For each purchase order line:

Total received quantity = Sum of all valid delivery quantities

Example:

Ordered: 100.

Delivery 1: 60.

Delivery 2: 32.

Total received: 92.

Never compare an invoice only against the most recent delivery. Compare against cumulative valid deliveries.

Do not automatically assume that every remaining quantity is permanently missing. A PO can still be awaiting delivery.

Use statuses and expected delivery information to distinguish pending fulfillment from a potential shortage.

MODULE 6 — INVOICE MANAGEMENT

An invoice represents the amount the supplier is charging.

Invoice fields

Invoice ID.

Invoice number.

Supplier ID.

Associated PO ID, where available.

Invoice date.

Due date, optional.

Line items.

Subtotal.

Tax.

Total amount.

Notes.

Owner ID.

Created date.

Invoice line item

Associated PO line item, where available.

Description.

Invoiced quantity.

Unit price.

Tax percentage, optional.

Operations

Record invoice.

View invoice list.

View invoice details.

Search invoice number.

Filter by supplier.

Filter by purchase order.

View related discrepancies.

Validation

Invoice number is required.

Supplier must exist.

Quantities must be positive.

Prices must be non-negative.

Invoice total must be calculated consistently.

Prevent duplicate invoice numbers within the user's account.

For the MVP, allow manual invoice entry.

Do not implement PDF extraction or OCR before the core workflow works.

MODULE 7 — RECONCILIATION ENGINE

This is the most important technical module.

It must be implemented as a dedicated backend service, independent of React components and API controllers.

Suggested file:

server/src/services/reconciliation.service.js

7.1 Reconciliation inputs

The engine should receive the relevant:

Purchase order.

Valid delivery records.

Associated invoice records.

It should compare records at the line-item level.

7.2 Required checks

CHECK A — Ordered versus received

Compare:

Ordered quantity against Cumulative received quantity

Example:

Ordered: 100.

Received: 92.

Difference: 8.

Interpretation depends on fulfillment state.

If the order is still awaiting delivery, this may be a pending quantity rather than a confirmed discrepancy.

If delivery is overdue or marked complete, identify it as a potential short-delivery discrepancy.

CHECK B — Received versus invoiced

Compare:

Cumulative received quantity against Cumulative invoiced quantity

Example:

Received: 92.

Invoiced: 100.

Over-invoiced: 8.

This is a quantity mismatch.

CHECK C — Purchase order price versus invoice price

Compare:

PO unit price against Invoice unit price

Example:

PO unit price: ₹100.

Invoice unit price: ₹120.

Difference: ₹20 per unit.

Calculate the financial impact based on the relevant invoiced quantity.

CHECK D — Invoice total

Calculate the expected total using invoice line items and supported tax rules.

Compare the calculated amount against the submitted invoice total.

Do not calculate totals differently in the frontend and backend.

The backend is authoritative.

CHECK E — Unmatched invoice

If an invoice does not reference a valid purchase order, flag it as an unmatched invoice.

Do not silently discard it.

7.3 Discrepancy types

Use consistent internal values:

SHORT_DELIVERY

OVER_INVOICING

UNDER_INVOICING

PRICE_MISMATCH

INVOICE_TOTAL_MISMATCH

UNMATCHED_INVOICE

A separate type may be added only when a real business rule requires it.

7.4 Discrepancy record

Recommended fields:

Discrepancy ID.

Owner ID.

Purchase order ID, optional.

Invoice ID, optional.

Delivery ID, optional.

Supplier ID.

Type.

Severity.

Expected value.

Actual value.

Difference.

Financial impact.

Status.

Description.

Resolution notes.

First detected date.

Last checked date.

Resolved date.

Reconciliation fingerprint/version.

7.5 Discrepancy statuses

OPEN

INVESTIGATING

RESOLVED

7.6 Severity

Use a transparent rule-based approach:

LOW

MEDIUM

HIGH

Severity should be calculated consistently using discrepancy impact and type.

Do not invent complex scoring algorithms.

7.7 Idempotency and duplicate prevention

This is a critical requirement.

Running reconciliation repeatedly must not create a new duplicate discrepancy every time.

Use a stable identity for a discrepancy based on the owner, relevant transaction, line item, discrepancy type, and other necessary identifiers.

When a discrepancy is detected again:

Update its latest calculated values.

Update its last-checked date.

Preserve its investigation notes.

Preserve its status unless the underlying discrepancy has genuinely changed.

Do not duplicate it.

When a discrepancy no longer exists:

Do not silently erase its history.

Record that it is no longer active or resolve it according to an explicit business rule.

Preserve audit information.

Use a transaction or other safe update strategy when multiple related records must change together.

7.8 Financial calculations

Use decimal-safe arithmetic.

JavaScript floating-point calculations can produce monetary rounding errors.

Use integer minor units, such as paise, or a suitable decimal strategy for monetary calculations.

For INR:

₹100.50 = 10050 paise

Do not rely on repeated binary floating-point arithmetic for money.

Store currency explicitly.

The MVP may use INR as its initial currency.

7.9 Reconciliation execution

Reconciliation should run when:

A delivery is created or corrected.

An invoice is created or corrected.

A purchase order is changed.

A user explicitly requests reconciliation.

Do not run expensive reconciliation repeatedly when opening ordinary pages.

The frontend must display the most recent reconciliation result and its status.

PART 5 — PREDEFINED SYSTEM ARCHITECTURE

5.1 Architecture decision

Use a modular monolith.

The frontend and backend are separate deployable applications, but the backend is one structured application with clear modules.

Do not use microservices for this MVP.

Why this architecture?

Simpler to develop.

Easier to debug.

Lower deployment complexity.

Clear separation of responsibilities.

Suitable for a small development team.

Supports future module extraction if scale requires it.

5.2 High-level system architecture

                     RECON SYSTEM
                          |
             +------------+------------+
             |                         |
          FRONTEND                  BACKEND
          React + Vite              Node.js
             |                      Express
             |                         |
       React Router              API ROUTER
             |                         |
       Page Components          AUTH MIDDLEWARE
             |                         |
       Feature Components       VALIDATION LAYER
             |                         |
       API Service Layer         CONTROLLER LAYER
             |                         |
             |                  SERVICE LAYER
             |                         |
             |          +--------------+--------------+
             |          |              |              |
             |       Supplier      Transaction    Reconciliation
             |        Service       Services         Service
             |          |              |              |
             |          +--------------+--------------+
             |                         |
             |                    MODEL LAYER
             |                         |
             |                     MONGODB
             |                         |
             +-------------------------+
                   JSON REST API

5.3 Request lifecycle

Every backend request should follow this sequence:

Client sends HTTP request.

Express receives request.

Authentication middleware validates identity.

Validation middleware checks request data.

Controller receives validated request.

Service performs business operations.

Model accesses MongoDB.

Service returns structured result.

Controller sends consistent API response.

Frontend updates its state.

Controllers must not contain large amounts of business logic.

5.4 Backend folder structure

Use the following structure unless the existing project already has a clean equivalent.

server/
│
├── src/
│   ├── config/
│   │   ├── database.js
│   │   └── environment.js
│   │
│   ├── models/
│   │   ├── User.js
│   │   ├── Supplier.js
│   │   ├── PurchaseOrder.js
│   │   ├── Delivery.js
│   │   ├── Invoice.js
│   │   ├── Discrepancy.js
│   │   └── ActivityLog.js
│   │
│   ├── routes/
│   │   ├── auth.routes.js
│   │   ├── supplier.routes.js
│   │   ├── purchaseOrder.routes.js
│   │   ├── delivery.routes.js
│   │   ├── invoice.routes.js
│   │   ├── discrepancy.routes.js
│   │   ├── dashboard.routes.js
│   │   └── activity.routes.js
│   │
│   ├── controllers/
│   │   ├── auth.controller.js
│   │   ├── supplier.controller.js
│   │   ├── purchaseOrder.controller.js
│   │   ├── delivery.controller.js
│   │   ├── invoice.controller.js
│   │   ├── discrepancy.controller.js
│   │   ├── dashboard.controller.js
│   │   └── activity.controller.js
│   │
│   ├── services/
│   │   ├── auth.service.js
│   │   ├── supplier.service.js
│   │   ├── purchaseOrder.service.js
│   │   ├── delivery.service.js
│   │   ├── invoice.service.js
│   │   ├── reconciliation.service.js
│   │   ├── discrepancy.service.js
│   │   ├── dashboard.service.js
│   │   └── activity.service.js
│   │
│   ├── middleware/
│   │   ├── authenticate.js
│   │   ├── validate.js
│   │   ├── errorHandler.js
│   │   └── notFound.js
│   │
│   ├── validators/
│   │   ├── auth.validator.js
│   │   ├── supplier.validator.js
│   │   ├── purchaseOrder.validator.js
│   │   ├── delivery.validator.js
│   │   └── invoice.validator.js
│   │
│   ├── utils/
│   │   ├── ApiError.js
│   │   ├── ApiResponse.js
│   │   ├── money.js
│   │   ├── pagination.js
│   │   └── asyncHandler.js
│   │
│   ├── tests/
│   │   ├── auth.test.js
│   │   ├── suppliers.test.js
│   │   ├── purchaseOrders.test.js
│   │   └── reconciliation.test.js
│   │
│   ├── app.js
│   └── server.js
│
├── package.json
└── .env.example

Do not create empty files just to match this tree. Create modules when their implementation is required.

5.5 Frontend folder structure

client/
│
├── src/
│   ├── assets/
│   ├── components/
│   │   ├── common/
│   │   ├── forms/
│   │   ├── tables/
│   │   ├── dashboard/
│   │   └── layout/
│   │
│   ├── features/
│   │   ├── auth/
│   │   ├── suppliers/
│   │   ├── purchase-orders/
│   │   ├── deliveries/
│   │   ├── invoices/
│   │   ├── discrepancies/
│   │   ├── dashboard/
│   │   └── activity/
│   │
│   ├── layouts/
│   │   └── AppLayout.jsx
│   │
│   ├── pages/
│   ├── routes/
│   ├── services/
│   │   └── api.js
│   │
│   ├── hooks/
│   ├── context/
│   ├── utils/
│   ├── styles/
│   ├── App.jsx
│   └── main.jsx
│
├── package.json
└── index.html

Use feature-based organization so each major business module remains understandable and maintainable.

5.6 Database design

Use MongoDB with Mongoose.

User

User
├── _id
├── name
├── email
├── passwordHash
├── createdAt
└── updatedAt

Supplier

Supplier
├── _id
├── ownerId
├── name
├── contactPerson
├── email
├── phone
├── address
├── notes
├── isActive
├── createdAt
└── updatedAt

PurchaseOrder

PurchaseOrder
├── _id
├── ownerId
├── poNumber
├── supplierId
├── orderDate
├── expectedDeliveryDate
├── items[]
│   ├── lineItemId
│   ├── description
│   ├── sku
│   ├── quantity
│   ├── unitPriceMinor
│   └── taxRate
├── currency
├── subtotalMinor
├── taxMinor
├── totalMinor
├── status
├── notes
├── createdAt
└── updatedAt

Delivery

Delivery
├── _id
├── ownerId
├── deliveryNumber
├── purchaseOrderId
├── deliveryDate
├── items[]
│   ├── poLineItemId
│   ├── description
│   └── quantity
├── notes
├── createdAt
└── updatedAt

Invoice

Invoice
├── _id
├── ownerId
├── invoiceNumber
├── supplierId
├── purchaseOrderId
├── invoiceDate
├── dueDate
├── items[]
│   ├── poLineItemId
│   ├── description
│   ├── quantity
│   ├── unitPriceMinor
│   └── taxRate
├── currency
├── subtotalMinor
├── taxMinor
├── totalMinor
├── createdAt
└── updatedAt

Discrepancy

Discrepancy
├── _id
├── ownerId
├── fingerprint
├── purchaseOrderId
├── invoiceId
├── deliveryId
├── supplierId
├── type
├── severity
├── expectedValue
├── actualValue
├── difference
├── financialImpactMinor
├── currency
├── status
├── description
├── notes[]
│   ├── text
│   ├── authorId
│   └── createdAt
├── firstDetectedAt
├── lastCheckedAt
├── resolvedAt
├── createdAt
└── updatedAt

ActivityLog

ActivityLog
├── _id
├── ownerId
├── actorId
├── action
├── entityType
├── entityId
├── description
├── metadata
└── createdAt

Database rules

Add appropriate indexes.

Enforce uniqueness within owner scope.

Add indexes for frequently filtered fields.

Use references consistently.

Use timestamps.

Avoid unnecessary duplication of full records.

Keep financial calculations consistent.

Preserve historical transaction information.

Never trust frontend-supplied ownership information.

Use compound indexes for fields such as owner ID plus supplier email or owner ID plus PO number where appropriate.

Use a unique index for discrepancy fingerprints within the owner scope.

5.7 API architecture

Use REST APIs with consistent naming.

Base path:

/api/v1

Authentication

POST   /api/v1/auth/register
POST   /api/v1/auth/login
POST   /api/v1/auth/logout
GET    /api/v1/auth/me

Suppliers

POST   /api/v1/suppliers
GET    /api/v1/suppliers
GET    /api/v1/suppliers/:id
PATCH  /api/v1/suppliers/:id
DELETE /api/v1/suppliers/:id

Purchase orders

POST   /api/v1/purchase-orders
GET    /api/v1/purchase-orders
GET    /api/v1/purchase-orders/:id
PATCH  /api/v1/purchase-orders/:id

Deliveries

POST   /api/v1/deliveries
GET    /api/v1/deliveries
GET    /api/v1/deliveries/:id
PATCH  /api/v1/deliveries/:id

Invoices

POST   /api/v1/invoices
GET    /api/v1/invoices
GET    /api/v1/invoices/:id
PATCH  /api/v1/invoices/:id

Discrepancies

GET    /api/v1/discrepancies
GET    /api/v1/discrepancies/:id
PATCH  /api/v1/discrepancies/:id/status
POST   /api/v1/discrepancies/:id/notes
POST   /api/v1/reconciliation/:purchaseOrderId/run

Dashboard

GET    /api/v1/dashboard/overview
GET    /api/v1/dashboard/recent-activity

Activity

GET    /api/v1/activity

Use pagination, filtering, and sorting for collection endpoints.

Do not fetch unlimited database records.

Standard response structure

Successful response:

{
  "success": true,
  "message": "Purchase order created successfully",
  "data": {}
}

Error response:

{
  "success": false,
  "message": "Invalid purchase order data",
  "errors": []
}

Use suitable HTTP status codes.

Examples:

200 — successful retrieval or update.

201 — successful creation.

400 — invalid request.

401 — unauthenticated.

403 — unauthorized operation.

404 — record not found.

409 — conflicting record.

422 — validation failure, if consistently used.

500 — unexpected server error.

Do not expose stack traces or internal database details to clients.

PART 6 — FRONTEND PRODUCT EXPERIENCE

6.1 Main application pages

Create the following authenticated pages:

Login.

Registration.

Dashboard.

Suppliers.

Supplier details.

Purchase orders.

Purchase order details.

Deliveries.

Invoices.

Invoice details.

Discrepancies.

Discrepancy details.

Activity history.

Settings, only if time permits.

Each page must be connected to real application functionality.

Do not create placeholder pages that look complete but do nothing.

6.2 Main navigation

The sidebar should contain:

Dashboard.

Suppliers.

Purchase Orders.

Deliveries.

Invoices.

Discrepancies.

Activity.

The navigation must clearly indicate the active page.

Show the RECON brand at the top.

Keep the sidebar consistent across authenticated pages.

6.3 Reusable UI components

Build reusable components for:

Sidebar.

Top navigation.

Page headers.

Buttons.

Form inputs.

Select fields.

Date fields.

Modal dialogs.

Confirmation dialogs.

Status badges.

Metric cards.

Tables.

Pagination.

Search.

Filters.

Empty states.

Loading states.

Error messages.

Toast notifications.

Avoid creating a separate, inconsistent version of the same component for every page.

PART 7 — PROFESSIONAL UI/UX DESIGN SYSTEM

This section is mandatory.

The application must look like a professionally designed business SaaS product, not a generic generated admin dashboard.

The interface should feel clean, trustworthy, modern, organized, and efficient.

7.1 Visual direction

Use a modern enterprise SaaS aesthetic.

Design inspiration:

Linear-style clarity.

Stripe-style structured business interfaces.

Modern financial operations dashboards.

Clean B2B software design.

These are references for design quality, not instructions to copy another product.

Avoid excessive gradients, glass effects, decorative animations, and oversized cards.

7.2 Colour palette

Use a restrained colour system.

Primary colours

Purpose

Colour

Primary brand

Deep navy #172554

Primary action

Blue #2563EB

Hover action

#1D4ED8

Main background

#F8FAFC

Surface

#FFFFFF

Main text

#0F172A

Secondary text

#64748B

Borders

#E2E8F0

Status colours

Status

Colour

Open / Attention

Amber #D97706

Investigating

Blue #2563EB

Resolved / Success

Green #16A34A

Critical error

Red #DC2626

Neutral

Slate #64748B

Use status colours only where they communicate meaning.

Do not colour every card, section, button, or icon differently.

7.3 Colour proportions

Maintain a restrained visual balance.

Suggested overall visual distribution:

70% neutral backgrounds and surfaces.

20% typography, borders, and structural elements.

10% brand and status accents.

These are visual guidelines, not rigid CSS percentages.

7.4 Typography

Use one modern sans-serif family, preferably:

Inter, or

Geist.

Use a clear type scale:

Page title: 24–28px.

Section title: 16–20px.

Body: 14–15px.

Supporting text: 12–13px.

Button text: 13–14px.

Maintain readable contrast and consistent weights.

Avoid excessively small typography.

7.5 Spacing and layout

Use a consistent spacing system based on multiples of 4px.

Suggested values:

4px — very tight spacing.

8px — small spacing.

12px — compact spacing.

16px — standard spacing.

24px — section spacing.

32px — large spacing.

40px — major separation.

Use consistent page padding.

Avoid unnecessarily large gaps.

7.6 Sidebar design

The sidebar should:

Be visually distinct but not distracting.

Have a consistent width.

Use simple icons.

Highlight the active navigation item.

Maintain consistent spacing.

Support scrolling when necessary.

Remain usable on smaller screens.

7.7 Dashboard design

The dashboard should have:

Header

Welcome or page title.

Brief contextual description.

Relevant action button.

Metric area

Four to six concise metric cards.

Clear labels.

Readable values.

Optional comparison only when actual historical data exists.

Main content

Recent discrepancies.

Recent activity.

Reconciliation overview.

Avoid filling the dashboard with unnecessary charts.

Charts must represent actual backend information.

7.8 Tables

Tables must be designed carefully because transaction management is central to RECON.

Requirements:

Consistent column alignment.

Clear headings.

Readable row spacing.

Subtle separators.

Hover feedback.

Status badges.

Search and filtering.

Pagination.

Useful empty states.

Responsive handling.

Do not cram too many columns into a small screen.

Use detail pages for secondary information.

7.9 Forms

Forms must have:

Clear labels.

Useful placeholders.

Required-field indicators.

Inline validation.

Clear error messages.

Proper keyboard navigation.

Disabled submit state while saving.

Success feedback.

Do not use placeholder text as the only field label.

For complex transaction forms, group related fields logically.

7.10 Modals and dialogs

Use modals for short tasks.

Use full pages or dedicated forms for complex transaction creation.

Confirmation must be required before destructive actions.

Prevent accidental duplicate submissions.

7.11 Micro-interactions

Use subtle transitions for:

Hover.

Focus.

Button state.

Modal opening.

Navigation feedback.

Loading feedback.

Keep transitions short and restrained.

Avoid unnecessary movement.

7.12 Responsive behaviour

The application must work on:

Desktop.

Laptop.

Tablet.

Mobile.

At smaller widths:

Collapse or transform the sidebar.

Stack dashboard cards.

Keep forms readable.

Make tables usable.

Avoid horizontal overflow.

Preserve important actions.

Desktop is the primary assessment layout, but responsiveness must not be ignored.

7.13 UI quality restrictions

Do not:

Use random colour combinations.

Mix multiple icon styles.

Use excessive shadows.

Use large decorative gradients everywhere.

Add animations without purpose.

Make every section a card.

Use inconsistent border radii.

Use different button styles for identical actions.

Add fake statistics.

Use generic lorem ipsum.

Create non-functional controls.

Every visible control must perform its intended action.

PART 8 — PERFORMANCE AND RESPONSIVENESS ENGINEERING

The application must feel fast and smooth.

Performance must be considered during development, not added as an afterthought.

8.1 Frontend performance

Use reusable components.

Avoid unnecessary re-renders.

Keep state as local as reasonably possible.

Avoid excessive global state.

Use pagination for large tables.

Fetch only required data.

Avoid repeatedly fetching identical data.

Use debouncing for search inputs.

Lazy-load non-critical routes where useful.

Avoid unnecessarily large dependencies.

Optimize images and static assets.

Avoid rendering very large lists at once.

Use stable component keys.

Clean up subscriptions and effects.

Avoid unnecessary animations.

Do not add memoization everywhere without evidence. Use it when it solves an actual performance issue.

8.2 Backend performance

Add appropriate database indexes.

Use pagination.

Select only required fields.

Avoid unnecessary repeated queries.

Avoid N+1 query patterns.

Use appropriate population or aggregation.

Avoid returning entire database documents when unnecessary.

Keep business logic efficient.

Avoid synchronous CPU-heavy processing in request handlers.

Use database transactions when the supported deployment configuration allows and atomicity is needed.

8.3 API performance

Keep endpoints focused.

Avoid unnecessary chained API calls.

Avoid requesting the same dashboard data separately for every card.

Return structured data needed by the page.

Handle loading and failure states.

Use sensible response sizes.

8.4 Rendering and animation

Prefer CSS transitions over heavy animation libraries.

Avoid excessive blur and backdrop-filter effects.

Avoid expensive animated backgrounds.

Avoid layout shifts.

Use stable dimensions for loading placeholders.

Avoid unnecessary DOM complexity.

8.5 Performance verification

Check:

Initial application load.

Navigation between pages.

Dashboard loading.

Table filtering.

Form submission.

Reconciliation execution.

Database queries.

Browser console.

Network requests.

Do not claim the app is fast simply because it runs locally.

Measure or inspect the actual bottlenecks before optimizing.

PART 9 — SECURITY AND DATA INTEGRITY

Security is a core engineering requirement.

9.1 Authentication

Hash passwords.

Use safe token expiration.

Protect routes.

Handle invalid credentials.

Avoid leaking authentication details.

9.2 Authorization

Scope queries to the authenticated owner.

Never trust frontend-supplied owner IDs.

Validate ownership before reading or modifying related records.

Do not expose another user's data through populated references.

9.3 Input validation

Validate all incoming data.

Never rely exclusively on frontend validation.

Validate:

IDs.

Quantities.

Prices.

Dates.

Email addresses.

Text length.

Array sizes.

Enum values.

References.

9.4 Environment security

Use environment variables for:

MongoDB connection URI.

JWT secret.

Backend port.

Frontend API base URL.

Other credentials if required.

Provide .env.example without real secrets.

Never commit .env.

9.5 HTTP security

Use appropriate security middleware, including:

Helmet.

CORS configuration.

Request size limits.

Rate limiting on sensitive endpoints.

Secure cookie settings if cookie authentication is used.

Do not use unrestricted CORS in production.

9.6 Data integrity

Validate referenced records.

Prevent duplicate identifiers.

Preserve transaction history.

Use safe deletion or archival.

Handle failed database writes.

Avoid partial updates that leave inconsistent records.

Recalculate affected discrepancies after relevant changes.

PART 10 — ERROR HANDLING AND USER FEEDBACK

Backend

Use centralized error handling.

Every error must have:

Appropriate HTTP status.

Useful message.

Consistent response format.

Internal logging where necessary.

Do not expose stack traces to normal users.

Frontend

Provide:

Loading indicators.

Empty states.

Error messages.

Success notifications.

Disabled submit buttons during requests.

Retry actions where appropriate.

Clear validation messages.

Do not leave the user staring at a blank page when an API call fails.

Do not silently swallow errors.

PART 11 — TESTING STRATEGY

Use a testing strategy appropriate for the deadline.

Prioritize correctness of business rules and the end-to-end workflow.

11.1 Backend tests

Test:

Registration.

Login.

Protected routes.

Supplier creation.

Purchase order creation.

Delivery creation.

Invoice creation.

Reconciliation.

Discrepancy updates.

User data isolation.

11.2 Reconciliation unit tests

Mandatory cases:

Case 1 — Perfect match

Ordered: 100.

Received: 100.

Invoiced: 100.

Price matches.

Expected: No quantity or price discrepancy.

Case 2 — Partial delivery

Ordered: 100.

Received: 60.

No final delivery confirmation.

Expected: Remaining quantity is treated as pending, not automatically as a confirmed shortage.

Case 3 — Short delivery

Ordered: 100.

Received: 92.

Fulfillment is complete or overdue under the defined business rule.

Expected: Potential short-delivery discrepancy of 8 units.

Case 4 — Over-invoicing

Received: 92.

Invoiced: 100.

Expected: Over-invoicing discrepancy of 8 units.

Case 5 — Price mismatch

PO unit price: ₹100.

Invoice unit price: ₹120.

Expected: Price discrepancy of ₹20 per invoiced unit.

Case 6 — Incorrect invoice total

Expected: Invoice total discrepancy.

Case 7 — Multiple deliveries

Delivery 1: 60.

Delivery 2: 32.

Expected: Total received quantity is 92.

Case 8 — Repeated reconciliation

Expected: No duplicate discrepancies.

Case 9 — Corrected transaction

A delivery or invoice is corrected.

Expected: Reconciliation updates the discrepancy without destroying its history.

Case 10 — Tenant isolation

A user attempts to access another user's records.

Expected: Access is denied.

11.3 Frontend tests

At minimum, verify:

Login.

Navigation.

Supplier form.

Purchase order form.

Delivery form.

Invoice form.

Discrepancy details.

Status changes.

Empty states.

API error handling.

11.4 Manual end-to-end test

Perform this exact workflow:

Register a user.

Log in.

Create a supplier.

Create a PO for 100 units at ₹100.

Record a delivery of 60 units.

Record a second delivery of 32 units.

Record an invoice for 100 units at ₹100.

Run reconciliation.

Verify the quantity mismatch.

Open the discrepancy.

Add an investigation note.

Change its status.

Resolve it.

Verify dashboard metrics.

Verify activity history.

Refresh the browser and confirm data persists.

Record the actual results.

PART 12 — DEVELOPMENT TOOLS AND DEPENDENCIES

Use the following stack unless an existing dependency already provides the same functionality reliably.

Frontend

React.

Vite.

React Router.

Axios.

Tailwind CSS.

Lucide React.

React Hook Form, if useful.

Zod, if useful for validation.

A lightweight chart library only if meaningful charts are implemented.

Backend

Node.js.

Express.

MongoDB.

Mongoose.

bcrypt or bcryptjs.

JSON Web Token.

Zod or express-validator.

Helmet.

CORS.

Express rate limiting.

A suitable logging library if needed.

Testing

Vitest or Jest.

Supertest.

MongoDB test environment or isolated test database.

Avoid installing multiple libraries that solve the same problem.

Do not install dependencies just because an agent suggests them.

Before adding a dependency, assess:

Is it necessary?

Is there already a dependency that handles it?

Does it increase complexity?

Is it reliable?

Does it solve a real requirement?

Keep the dependency footprint reasonable.

PART 13 — GIT AND PROJECT MANAGEMENT RULES

13.1 Repository

Use one Git repository:

RECON

Suggested root structure:

RECON/
├── client/
├── server/
├── docs/
├── README.md
├── RECON_MASTER_PROMPT.md
├── .gitignore
└── .env.example

13.2 Branch strategy

Given the short deadline, use a simple strategy:

main — working, verified application.

feature/... — optional short-lived branches if needed.

Do not introduce an elaborate branching strategy.

13.3 Commit strategy

Commit after meaningful working milestones.

Examples:

chore: initialize MERN project

feat: add authentication

feat: add supplier management

feat: add purchase order management

feat: implement reconciliation engine

feat: integrate discrepancy management

test: add reconciliation tests

docs: complete project documentation

Do not commit broken or secret-containing code.

13.4 Change protection

Before major modifications:

Inspect Git status.

Review changed files.

Preserve working changes.

Avoid destructive resets.

Commit or otherwise checkpoint verified work.

Never run commands that delete or overwrite project files without understanding their impact.

PART 14 — STRICT MULTI-AGENT OPERATING PROTOCOL

This section prevents collisions between OpenCode and Code0.

14.1 Single source of truth

This document is the authoritative project specification.

Both agents must follow it.

If there is a conflict between an agent's suggestion and this document, the agent must explain the conflict before changing the architecture or scope.

14.2 Ownership of work

OpenCode — PRIMARY IMPLEMENTATION OWNER

OpenCode is responsible for writing the majority of the application code.

It owns:

Initial repository inspection.

Project setup.

Backend architecture.

Database models.

API development.

Authentication.

Business logic.

Reconciliation engine.

Frontend development.

Integration.

Test implementation.

Bug fixes.

README preparation.

OpenCode is the only default implementation writer.

Code0 — SECONDARY REVIEW AND IMPROVEMENT OWNER

Code0 is responsible for:

Architecture review.

Code quality review.

Security review.

Reconciliation logic review.

Bug investigation.

Test coverage review.

Focused improvements approved by the developer.

Code0 must not independently rebuild the application.

Code0 must not replace the project architecture simply because it prefers another pattern.

Code0 must not rewrite large modules without approval.

14.3 File ownership rule

At any point, only one agent may actively edit a particular file.

Default rule:

OpenCode writes implementation.

Code0 reviews the implementation.

Code0 proposes changes.

The developer approves the proposed changes.

Code0 makes focused changes only when explicitly assigned.

OpenCode then integrates and verifies the result.

Never allow both agents to edit the same files simultaneously.

14.4 Shared project directory

Both tools must work on the exact same project directory.

Do not create:

One OpenCode copy.

One Code0 copy.

A separate transfer copy.

Do not manually copy large directories between environments.

Open the actual RECON root folder in VS Code and run OpenCode against that same folder.

14.5 Communication format

After every assigned task, an agent must report:

Objective.

Files inspected.

Files changed.

Implementation summary.

Commands executed.

Tests executed.

Test results.

Known issues.

Next recommended action.

An agent must clearly distinguish:

Implemented.

Tested.

Not tested.

Blocked.

Proposed but not implemented.

14.6 No uncontrolled agent activity

Agents must not:

Rewrite unrelated modules.

Delete existing files without reason.

Change the technology stack without approval.

Modify package dependencies unnecessarily.

Overwrite .env.

Reset Git history.

Make unverified claims.

Introduce optional features during core implementation.

Change API contracts without coordinating with the other agent.

PART 15 — EXACT OPENCODE INSTRUCTIONS

OPENCODE MASTER ROLE

You are the primary senior full-stack engineer responsible for implementing RECON.

Your responsibility is to build a complete, functional, maintainable MERN application according to this specification.

You must think and work like an engineer, not like a code generator.

Your mandatory operating rules

Read this entire master specification before implementation.

Inspect the current repository before changing anything.

Preserve existing working code.

Follow the predefined architecture.

Work in the defined phase order.

Build the core business workflow first.

Separate frontend, backend, database, and business logic.

Implement validation and error handling.

Write tests for critical logic.

Run the application and verify the actual behaviour.

Do not claim completion without testing.

Keep the implementation as simple as possible without compromising quality.

Your first task

Do not immediately generate the application.

First inspect:

Current working directory.

Existing source files.

Installed Node.js version.

Package manager.

Existing frontend.

Existing backend.

MongoDB configuration.

Git status.

Available environment variables.

Then provide:

Current project state.

Existing work worth preserving.

Proposed final architecture.

Required dependencies.

Database setup requirements.

Implementation sequence.

Potential blockers.

Do not overwrite an existing project to recreate the same structure.

Implementation workflow

For every phase:

Inspect.

Plan the smallest implementation.

Implement.

Run checks.

Test.

Inspect changes.

Report results.

Continue to the next phase.

Priority

The core end-to-end workflow is more important than optional functionality.

If a requirement cannot be completed within the available time:

Report the limitation.

Preserve the existing working architecture.

Propose the smallest acceptable alternative.

Do not silently omit the requirement.

Do not fabricate a working feature.

Code quality expectations

Use:

Clear module boundaries.

Consistent naming.

Reusable functions.

Thin controllers.

Dedicated business services.

Centralized error handling.

Consistent API responses.

Safe database queries.

Appropriate indexes.

Meaningful tests.

Do not create unnecessary abstractions.

UI implementation expectations

Follow Part 7 exactly.

Do not improvise a different visual system for every page.

Build the common design system and application shell before building individual feature pages.

Every visible control must work.

Completion reporting

At the end of every phase, provide a concise engineering report with actual verification results.

Never report a test as passed if it was not executed.

PART 16 — EXACT CODE0 INSTRUCTIONS

CODE0 MASTER ROLE

You are the secondary engineering reviewer for RECON.

You are operating inside VS Code after the primary application implementation has started.

Your role is to improve the quality, correctness, security, maintainability, and performance of the existing project.

You are NOT the primary application builder.

You must work with the existing implementation rather than independently creating another application.

16.1 Initial Code0 workflow

After opening RECON in VS Code:

Confirm the opened workspace is the actual RECON root directory.

Read RECON_MASTER_PROMPT.md.

Inspect the existing folder structure.

Inspect Git status.

Understand the current implementation.

Identify which phase has already been completed.

Identify the files currently changed by OpenCode.

Do not modify files until the assigned review task is clear.

16.2 Code0 assignment 1 — Architecture review

Review:

Folder structure.

Separation of responsibilities.

Database relationships.

API structure.

Business service boundaries.

Frontend feature organization.

Identify real architectural problems.

Do not recommend large rewrites for minor preferences.

Deliver a review report containing:

Issue.

Why it matters.

Severity.

Recommended correction.

Files affected.

16.3 Code0 assignment 2 — Reconciliation review

Inspect the reconciliation engine.

Check:

Quantity calculations.

Partial delivery handling.

Invoice comparisons.

Price calculations.

Currency handling.

Rounding.

Duplicate prevention.

Repeated reconciliation.

Corrected transaction behaviour.

Historical discrepancy preservation.

Create or recommend missing test cases.

Do not change reconciliation rules without explaining the business impact.

16.4 Code0 assignment 3 — Security review

Inspect:

Authentication.

Password hashing.

Token handling.

Route protection.

User data isolation.

Ownership checks.

Input validation.

CORS.

Environment variables.

Sensitive information exposure.

Report critical issues before suggesting cosmetic changes.

16.5 Code0 assignment 4 — Performance review

Inspect:

Repeated frontend API requests.

Unnecessary component re-renders.

Large lists.

Database query patterns.

Missing indexes.

Expensive dashboard calculations.

Unnecessary dependencies.

Heavy visual effects.

Unnecessary animations.

Recommend targeted improvements.

Do not optimize code based on speculation.

16.6 Code0 assignment 5 — Testing review

Inspect critical tests.

Identify missing scenarios.

Verify whether tests actually exercise the intended business logic.

Recommend focused improvements.

16.7 Code0 change-control rules

Before modifying files:

Identify the exact assigned task.

Inspect the current version of the target files.

Check whether OpenCode is currently editing them.

Do not edit files currently being modified by OpenCode.

Ask for developer approval before a broad change.

Make only the smallest necessary change.

Show which files were modified.

Run relevant checks.

Report the actual outcome.

If Code0 cannot safely determine whether another agent is editing a file, do not modify it.

16.8 Code0 must not

Rebuild the application.

Replace the architecture.

Rename major directories without approval.

Rewrite the entire frontend.

Replace the backend framework.

Introduce unnecessary libraries.

Create a second project copy.

Modify unrelated files.

Delete working code.

Make unverified claims.

Change business rules silently.

16.9 Assessment documentation

Record genuine Code0 usage.

For each actual activity, capture:

Task given to Code0.

Relevant context.

Code0 findings.

Changes made.

Developer verification.

Final result.

Do not fabricate prompts, reviews, or outcomes.

PART 17 — UI IMPLEMENTATION WORKFLOW

The UI must be developed in a deliberate sequence.

Do not build all pages independently and then attempt to make them consistent.

UI PHASE A — Design foundation

First establish:

Colour tokens.

Typography.

Spacing.

Border radius.

Shadows.

Buttons.

Inputs.

Status badges.

Tables.

Modal styles.

Responsive breakpoints.

Create reusable design tokens.

UI PHASE B — Application shell

Build:

Sidebar.

Top navigation.

Main content layout.

Page header.

Content container.

Responsive navigation.

Verify the layout before creating feature pages.

UI PHASE C — Dashboard

Build the dashboard using real API data.

Focus on:

Visual hierarchy.

Metric cards.

Recent discrepancies.

Activity.

Empty states.

Loading states.

UI PHASE D — Transaction screens

Build:

Suppliers.

Purchase orders.

Deliveries.

Invoices.

Maintain consistent tables and forms.

UI PHASE E — Reconciliation screens

Build:

Discrepancy list.

Discrepancy detail.

Severity indicators.

Expected versus actual comparison.

Financial impact.

Investigation notes.

Resolution actions.

This is a core differentiating screen. It deserves careful design.

UI PHASE F — Final polish

Check:

Alignment.

Typography.

Consistency.

Responsive layout.

Hover and focus states.

Form errors.

Loading states.

Empty states.

Modal behaviour.

Navigation behaviour.

Do not add visual decoration to compensate for incomplete functionality.

PART 18 — EXECUTION ROADMAP AND PRIORITIES

The deadline is December 19, 2026, at 4:00 PM IST.

Time is limited. The objective is a complete and credible MVP.

Phase 0 — Inspection and setup

Inspect repository.

Confirm Node and npm.

Configure environment.

Establish application structure.

Verify MongoDB connection.

Phase 1 — Backend foundation

Database models.

Authentication.

Middleware.

Supplier APIs.

Purchase order APIs.

Delivery APIs.

Invoice APIs.

Phase 2 — Reconciliation engine

Comparison rules.

Quantity calculations.

Price calculations.

Invoice validation.

Discrepancy creation.

Duplicate prevention.

Unit tests.

Phase 3 — Frontend foundation

Design system.

Application shell.

Authentication pages.

Navigation.

API integration.

Phase 4 — Core screens

Dashboard.

Suppliers.

Purchase orders.

Deliveries.

Invoices.

Discrepancies.

Phase 5 — Integration

End-to-end transaction flow.

Reconciliation trigger.

Dashboard refresh.

Status updates.

Activity history.

Phase 6 — Quality assurance

Business rule tests.

API tests.

Security checks.

Browser testing.

Bug fixes.

Performance inspection.

Phase 7 — Submission

README.

Screenshots.

GitHub repository.

Code0 activity record.

Final verification.

Priority classification

P0 — Must work

Authentication.

Suppliers.

Purchase orders.

Deliveries.

Invoices.

Reconciliation engine.

Discrepancy management.

Dashboard.

End-to-end workflow.

P1 — Complete if possible

Activity history.

Search and filtering.

Responsive polish.

Expanded test coverage.

Strong README.

P2 — Only after P0 and P1

AI invoice extraction.

PDF processing.

CSV export.

Advanced analytics.

Supplier portal.

External integrations.

Never sacrifice P0 functionality for P2 features.

PART 19 — FINAL ACCEPTANCE CRITERIA

The project is considered complete only when the following conditions are verified.

Product functionality

Registration works.

Login works.

Authentication persists appropriately.

Suppliers can be managed.

Purchase orders can be created and viewed.

Multiple deliveries can be recorded.

Invoices can be recorded.

Reconciliation works.

Quantity discrepancies are detected.

Price discrepancies are detected.

Invoice-total discrepancies are detected.

Discrepancies are not duplicated.

Discrepancies can be investigated.

Discrepancies can be resolved.

Dashboard uses real data.

Activity history is recorded.

Engineering quality

Modular architecture.

Consistent API design.

Database relationships work.

Input validation.

Centralized error handling.

User data isolation.

Safe environment configuration.

Relevant indexes.

Critical business tests.

No major browser console errors.

No major server errors.

No broken navigation.

No non-functional visible controls.

UI quality

Consistent colour system.

Consistent typography.

Consistent spacing.

Professional sidebar.

Professional dashboard.

Readable transaction tables.

Clear discrepancy details.

Functional forms.

Useful loading states.

Useful empty states.

Responsive layout.

Smooth interactions.

Submission

Public GitHub repository.

README completed.

Architecture documented.

Setup instructions verified.

Screenshots included.

Test results documented.

Three to five genuine Code0 activities documented.

Secrets excluded.

Repository can be cloned and run.

PART 20 — THE FIRST COMMAND TO BOTH AGENTS

Before implementing anything, read this document completely.

The project must be developed according to the architecture, scope, engineering rules, and workflow specified here.

Do not generate a massive application in one attempt.

Do not start optional features.

Do not change the architecture without a concrete technical reason.

Do not overwrite existing working files.

Do not create a second copy of the application.

Start by inspecting the actual project directory and reporting its current state.

OpenCode must act as the primary implementation engineer.

Code0 must act as the secondary reviewer and focused improvement engineer.

Both must operate on the same project directory, with one active writer per file.

The developer has final authority over architectural changes and significant modifications.

The ultimate objective is to deliver a working business reconciliation product with sound engineering, reliable calculations, clean architecture, a professional interface, and verifiable testing—not merely a visually impressive collection of pages.

END OF MASTER SPECIFICATION.