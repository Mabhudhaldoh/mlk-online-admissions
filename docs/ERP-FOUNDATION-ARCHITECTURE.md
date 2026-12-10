# MLK School ERP — Foundation Architecture

## Purpose

Extend the existing MLK Online Admissions application into a modular School ERP without disrupting the working 2027 admissions portal. The existing React 19 + Vite client, Express 5 API, MongoDB/Mongoose data layer, Vercel deployment, and admissions workflows remain in place.

ERP endpoints are namespaced under `/api/erp`. Existing `/api/applications` and `/api/auth` routes must remain backward compatible until the shared identity migration is deliberately completed and tested.

## Product modules

1. Finance & Accounting
   - General Ledger, chart of accounts, journals, accounting periods
   - Accounts Receivable: customers/parents, student accounts, fee schedules, invoices, receipts, credit notes, statements, allocations and ageing
   - Accounts Payable: suppliers, supplier bills, AP batches, payment vouchers, approvals and remittances
   - Cashbook, bank accounts, deposits, transfers and bank reconciliation
   - Budgets, departmental cost centres, resource allocations and variance reports
   - Financial statements and audit reports
2. Admissions & Student Records
   - Reuse the existing admissions records and tracking process; approved applicants can be converted into student records through a controlled workflow.
3. Procurement
   - Requisitions, quotation comparison, purchase orders, goods received and supplier invoice matching.
4. Stores & Assets
   - Item catalogue, stock receipts/issues/transfers, stock counts and fixed-asset register.
5. Academics
   - School divisions, academic years, classes, enrolments and results integration.
6. Human Resources
   - Staff records and leave first; payroll only after statutory, tax and payroll rules are approved.
7. Management & Administration
   - Role-based access, approvals, audit trail, dashboards, configuration and reporting.

## Accounting invariants (non-negotiable)

- Use a double-entry ledger. Every posted journal must balance: total debits equal total credits in the journal's transaction currency and functional currency.
- Draft documents do not affect the General Ledger. Posting is an explicit, permission-checked action.
- Posted journals and source documents are immutable. Corrections use linked reversal and replacement entries; never silently edit or delete posted accounting records.
- Every posting is idempotent and protected against duplicate submission.
- Use Decimal128 (or integer minor units where currency precision is fixed) for money. Never use JavaScript floating-point arithmetic for financial calculations.
- Store transaction currency, functional currency, applied exchange rate, rate date and rounded functional-currency amounts. Exchange rates must be recorded, not guessed.
- Each posting records source document, accounting date, created-by, posted-by, approval references and timestamps.
- Period close/lock prevents unauthorised back-dated posting. Reopening a period requires elevated approval and an audit event.
- Audit events are append-only and include actor, action, entity, timestamp and before/after summary (excluding secrets and unnecessary personal data).

## Initial finance data model

- Organisation / SchoolUnit: legal/operating entity, school division, address, functional currency and configuration.
- FiscalYear / AccountingPeriod: start/end dates, status and close metadata.
- Account: code, name, account type, control-account flag, parent account, active status.
- CostCentre / Department / Project: codes, owners and active periods.
- Customer: parent/guardian or other debtor, contacts and billing references.
- StudentAccount: student, school unit, academic year, customer/payer relationship.
- Supplier: legal name, contacts, tax details and payment terms.
- FeeItem / ServiceItem: code, description, revenue account, tax treatment and active status.
- Invoice / InvoiceLine: customer, student account, dates, currency, line quantities/prices, tax, totals, status and posting references.
- Receipt / ReceiptAllocation: cashier, payment method, reference, amount, currency, bank/cash account and allocations to invoices.
- SupplierBill / SupplierBillLine: supplier, due date, invoice reference, currency, lines, tax and status.
- APBatch / PaymentVoucher / Payment: batch membership, approval state, payee, payment instrument/reference and settlement status.
- Journal / JournalLine: source, date, currency, account, debit/credit, exchange rate and cost centre.
- BankAccount / BankTransaction / BankReconciliation: imported or manually captured statement lines and matching state.
- Budget / BudgetLine / ResourceAllocation: period, account, department/cost centre, approved allocation, commitments and actuals.
- ApprovalRequest: document type/id, approval step, assigned role/user, decision, reason and timestamps.
- AuditEvent: append-only activity history.

## Workflow and controls

### Receivables
Customer and student account -> fee schedule/charge -> draft invoice -> review -> post -> receive payment -> issue sequential receipt -> allocate payment -> ledger and cashbook posting -> statement and ageing.

### Payables
Supplier -> requisition -> quotation / purchase order -> goods received -> supplier bill -> AP batch -> payment voucher -> approval workflow -> payment -> bank/cashbook and ledger posting.

### Resource allocation
Approved annual/term budget -> departmental allocation -> requisition/commitment -> approved spend -> actual posting -> available balance and variance reporting. Commitments and actual expenditure must be distinguishable.

### Approval roles
Start with configurable maker-checker controls. Proposed roles: System Administrator, Finance Clerk/Cashier, Accountant, Bursar/Finance Manager, Head/Principal, Procurement Officer, Stores Officer, Department Head, Auditor/Read-only. A user must not approve their own transaction where maker-checker is required. Approval limits and routing are configuration, not hard-coded assumptions.

## Security and deployment

- Introduce a shared User + Role + Permission model in a compatibility-safe migration; retain the existing admissions Admin login until migration tests pass.
- Enforce permissions on the API, not only in the user interface. Apply school-unit and department scope to every query.
- Use short-lived sessions, secure password hashing, rate limits, input validation, CSRF-safe deployment choices, and secrets only in environment variables.
- Do not expose uploaded identity documents or financial records through public URLs.
- Keep ERP APIs separate from public admissions routes. Add tests for tenant/school-unit isolation and role permissions.
- Preserve current Vercel + MongoDB Atlas deployment initially. Confirm MongoDB transaction support in the selected Atlas tier before enabling multi-document financial posting; use MongoDB sessions/transactions for atomic journal posting.
- Backups, restore tests, audit retention and financial data retention must be agreed before production finance use.

## Currency and local configuration

Design currency handling as configurable. Initial candidate currencies are USD and ZiG, but finance must confirm the functional/reporting currency, permitted transaction currencies, exchange-rate source and rate approval process before live posting. Do not assume a fixed exchange rate. Tax/VAT treatment, invoice numbering, receipt numbering, fiscalisation requirements and statutory reporting must be validated with the school's accountant and current Zimbabwe requirements before production.

## Delivery phases

1. Foundation: shared identity/RBAC, school-unit structure, audit events, accounting periods, chart of accounts and cost centres.
2. Receivables: customers, student accounts, fee items, invoices, payment capture, allocations, receipts and statements.
3. Ledger: posting engine, journals, trial balance, General Ledger and period controls; reconcile every subledger control account.
4. Payables: suppliers, bills, AP batches, vouchers, maker-checker approvals and payments.
5. Cashbook & banking: cashbooks, bank accounts, transfers, statement import and reconciliation.
6. Budgets & resource allocation: budgets, departmental allocations, commitments, actuals and variance reports.
7. Procurement, stores, assets and academic/student integration.
8. Management reporting, export, audit review, performance hardening and production acceptance.

## Definition of done for each financial workflow

- Unit and integration tests cover valid, invalid, duplicate, unauthorised and reversal cases.
- A posted transaction produces balanced journal entries and the correct subledger/control-account effect.
- Concurrent requests cannot double-post or allocate the same payment twice.
- Printable PDF documents show school identity, unique document number, currency, date, payer/payee, line details, totals and approval details where relevant.
- Reports reconcile to the underlying ledger and show the report date/period and currency.
- Finance staff perform user-acceptance testing with approved test data before live balances or payments are entered.

## Important implementation boundary

This document establishes the architecture and delivery controls. It does not authorise live financial posting, create opening balances, define tax rates, or replace the school's accountant's approval of the chart of accounts and statutory configuration.
