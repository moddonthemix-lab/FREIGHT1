# Freight Command — Product roadmap

Mission: help carriers acquire recurring customers and profitable freight before expanding into a full transportation management platform.

## Priorities
- [x] Enterprise interface (source committed; deployment and browser testing pending)
- [ ] Secure accounts, authorization, tenant-scoped D1 database, backups
- [ ] Direct shipper discovery with source provenance, equipment and service-area filters, lead scoring and verification
- [ ] Shared CRM, quotes, pipeline and follow-up tasks
- [ ] Authorized freight feeds and total-mile profitability analysis
- [ ] Commercial and government procurement opportunities
- [ ] Reviewed outreach drafts, consent/opt-out controls and follow-up workflows
- [ ] Dispatch, routes, fleet and driver management
- [ ] Revenue and financial intelligence center
- [ ] Invoicing, payments and receivables
- [ ] Compliance document workflows (operational compliance required from day one)
- [ ] Executive reporting and forecasting
- [ ] Multi-tenant commercial SaaS and subscriptions

## Revenue center — planned scope
Gross billed revenue, cash collected, outstanding invoices and aging, operating costs, estimated and actual operating profit, revenue and cost per total mile, deadhead miles, margins per load/truck/customer/lane, weekly/monthly trends, cash-flow forecasts and CSV exports. Distinguish booked, billed and collected amounts; reconcile against actual transactions; do not treat estimated load profit as realized earnings.

## Immediate next milestone
Secure a shared workspace before storing confidential information. Configure Cloudflare Access for authorized family members and D1; implement server-side authentication and authorization, migrations and tests. Next, implement a licensed/public business discovery source with cost controls and manual verification. No fake leads or unsupported live-load claims.
