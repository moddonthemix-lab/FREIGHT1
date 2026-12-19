# Freight Command — Master development roadmap
Updated 2026-12-18. Mission: acquire profitable work through load boards, freight brokers, direct shippers, government procurement, dedicated freight contracts and logistics companies; operate a hybrid owner-operator and hired-driver fleet. Owners may drive when needed, subject to the same eligibility checks.

Status key: [Completed] existing verified foundation or implemented local feature (not a production certification); [In progress] implementation or testing underway; [Planned] not built; [Research] decision or external dependency unresolved.

## Operating focus — confirmed by owner 2026-12-18
- Prioritize semi-truck / tractor-trailer flatbed and open-deck freight; retain dry van, reefer, power-only and other supported categories as secondary equipment options. Do not assume step-deck, lowboy/RGN, oversize, overweight or specialized capabilities without confirmed equipment, authorization and insurance.
- Target construction materials, steel/metals, lumber, heavy equipment dealers, industrial machinery and precast/concrete suppliers for direct-customer research. Research shipping demand before qualification.
- Federal procurement: prioritize flatbed title searches and local/long-distance specialized freight NAICS 484220/484230; retain general freight filters. Codes are search categories, not proof of eligibility or equipment fit.
- Live load feed: prioritize flatbed equipment filters and source-confirmed load availability; capture weight, dimensions, commodity, tarp/securement/accessorial requirements, deadhead and total miles; then assess equipment/driver eligibility and profitability. No automatic booking or unverified load claims.
- [Implemented] Flatbed-focused direct research choices, one-click contract presets, flatbed default for new practice jobs and new company profiles, ready fictional flatbed combination added without resetting existing practice data. Browser retest pending; no change to live directory provider or production authority.

## 0. Existing foundation
- [Completed] Enterprise dashboard, navigation, responsive UI, company profile, local prospect CRM, follow-up dates, local JSON export, estimated load profitability calculator and external freight source links.
- [Completed] Worker runtime and D1 binding; health checks and initial companies/members/leads/followups schema confirmed by owner.
- [In progress / deferred] Shipper Intelligence: Worker proxy returned a mapped prospect successfully, then intermittent upstream network timeouts recurred. Keep existing features; revisit provider reliability, persistent cache and contact enrichment after core acquisition modules.
- [Completed for prototype] Contract Intelligence: runtime secrets configured; owner confirmed live SAM.gov search results (13 source matches, 3 displayed), save notice, pursuit status, notes, refresh persistence and official notice link. Expanded search and watchlist implemented; relevance ranking, automated alerts and additional sources remain planned.
- [Planned] Shared CRM persistence, authenticated API, tenant authorization, backups. Existing UI records stay local; no confidential/driver records or real dispatch through public prototype.

## 1. Revenue and opportunity acquisition
- [In progress] Shipper Intelligence, direct customer prospect acquisition, source provenance and directory reliability.
- [In progress] Contract Intelligence and federal procurement search.
- [In progress] Broker Intelligence: five official carrier network links, local editable relationship CRM, manual authority/bond/identity review fields with dated evidence, onboarding, follow-ups, payment terms, interaction history, duplicate checks and export. Syntax and mock logic tests passed; browser acceptance pending. No live broker verification, live loads or guaranteed approval.
- [Planned] Authorized live load feeds, state/local government opportunities, dedicated and recurring freight, logistics company/subcontracting opportunities, automated discovery where permitted.
- [Research] Provider selection, API access, costs, quotas, terms, carrier eligibility and procurement qualifications.

## 2. Lead and contract management
- [In progress / simulator] Load Management: flatbed-first practice intake, source and posting reference, verification evidence and expiry, negotiation and booking evidence, estimated gross/cost/profit and total-mile revenue, cargo weight/dimensions/securement requirements, edit/filter/export and one-time linkage to practice dispatch. Linked assigned/in-transit/delivered/paid stages are simulation only. Mock logic and syntax tests passed; browser acceptance pending. No actual load feed, booking, payment or operational records.
- [Completed] Local potential-lead CRM and estimated load profit calculator.
- [In progress] Edit saved prospect details in place (preserve identity and pipeline stage), cancel edits and retain local records. Browser acceptance test pending.
- [Planned] Separate prospect, qualified lead, posted/verified available load, negotiation, bid submitted, booked/confirmed job, active recurring contract and completed/cancelled states; source, verification timestamp and booking evidence required. A solicitation or interested prospect is not a booked job. Expire stale availability; distinguish sources-sought notices from bid-ready solicitations.
- [Planned] Customer/broker contact history, quotes, bid and award tracking, estimated revenue/cost/margin per opportunity, secured job conversion and actual results. Preserve existing CRM records and migrate deliberately after authorization.

## 3. Driver management and insurance compliance
- [In progress / simulator] Fictional owner and hired-driver readiness controls, simulated insurance, qualifications, hours and availability. Not real approval or qualification records.
- [Research] Insurer-specific driver eligibility, approval workflow, exclusions, coverage scope and applicable legal qualifications; obtain written criteria from actual provider. Do not assume universal age or experience thresholds.
- [Planned] Driver applications/profiles, CDL and qualifications where applicable, driving history/experience, eligibility requirements, insurer approval evidence, dates and coverage restrictions, secure document storage and expiry alerts, availability, approved/pending/rejected/inactive status.
- [Planned] Server-side fail-closed dispatch gate: require current documented insurer approval AND applicable driver qualifications, availability, vehicle/equipment compatibility and hours-of-service eligibility; unknown, expired, revoked, rejected, inactive or pending status blocks assignments. Recheck at assignment, reassignment and before dispatch; log decisions. Applies equally to owners driving. Insurer approval is not a substitute for legal qualification. No automatic override.

## 4. Dispatch and operations
- [In progress / simulator] Manual fictional job intake, unassigned/assigned/in-transit/delivered/canceled practice board, assign/unassign, recheck before simulated departure, block pending or expired insurance, missing qualifications/hours, unavailable or mismatched equipment and active duplicate assignments. Logic tests passed; owner confirmed browser acceptance of the practice workflow on 2026-12-18. No actual dispatch or notifications.
- [Planned] Assign jobs to eligible owner or employee drivers; truck and trailer assignment, pickup/delivery schedules, job tracking, status and availability, proof of delivery, completed history, recurring assignments and driver mobile portal. Gate real assignments on security, driver approval and fleet readiness; use manual/demo workflow before production.

## 5. Fleet management
- [In progress / simulator] Fictional truck/trailer combinations with readiness and availability controls. Real fleet profiles and maintenance remain planned.
- [Planned] Truck/trailer profiles, availability, maintenance scheduling, registration/insurance records, fuel/mileage, operating expenses per vehicle; prevent unsafe or unavailable equipment assignments.

## 6. Revenue and financial management
- [Completed] Local estimated profit calculator (not realized earnings).
- [Planned] Gross booked/billed/collected revenue, net profit with clearly defined accounting basis, revenue by driver/truck/customer/contract, fuel, insurance, driver compensation/payroll, maintenance, invoicing/payment tracking, outstanding payments/aging, total-mile cost and revenue, per-load profit, weekly/monthly/quarterly/annual reporting, cash flow, forecasts and CSV export. Separate owner labor from operating profits; reconcile against actual transactions.

## 7. Company administration
- [In progress] Secure workspace foundation: Cloudflare Access application JWT signature/issuer/audience/expiry validation using rotating JWKS, explicit initial owner email allowlist, one-time D1 company/member bootstrap, role-checked shared company profile and same-origin write checks. Signed-token mock tests, SQLite schema tests and previous module regression tests passed; live Cloudflare Access setup and acceptance pending. No driver, finance, dispatch or existing local CRM data migrated. Membership invitation/revocation UI and granular dispatcher/driver permissions still planned.
- [Completed] Local company profile; initial database member schema only.
- [Planned] Owner/admin/dispatcher/driver accounts, least privilege, tenant-scoped authorization, company documents, compliance management, audit history, secure storage and retention/backups. Login UI deferred by owner; security is mandatory before private data, real driver records or operational writes. No secrets in repository or browser.

## 8. Automation and intelligence
- [In progress] Interactive business discovery and federal search implementation.
- [Planned] Supported new freight/direct customer/contract monitoring, relevance and estimated-profit ranking, document/insurance expiry flags, eligible-driver and available-vehicle recommendations, operational/financial reports, reviewed outreach drafts with opt-out controls. Human approval for bids, bookings, driver approvals, assignments and financial actions; no unsupported scraping or guaranteed-work claims.

## 9. Integration research
- [Research] Which load boards, brokers and logistics partners to use; authorized API availability, costs, access requirements and usage rights.
- [Research] Trucks, trailers, freight types, operating territories, service areas, authority and carrier qualifications.
- [Research] Actual insurance provider and written driver requirements; government/commercial contract eligibility; automated versus manual processes.
- [Research] Evaluate DAT, Truckstop, Amazon Relay, Uber Freight, 123Loadboard and broker portals based on actual company needs; no assumption of accessible APIs.

## Uber Freight sandbox implementation — 2026-12-19
- [In progress] Owner supplied Carrier Booking API OpenAPI spec and registered developer portal account. Implemented disabled-by-default read-only sandbox search (OAuth client credentials with provider-confirmed application scope freight.carriers.loads only, FLAT_BED default, origin/destination/date/radius filters, provider cursor pagination, reduced response mapping, no token exposure or production hostname). Mock regression tests and UI syntax passed, live sandbox provisioning and acceptance pending. No API results or credentials fabricated. Radius unit not specified in supplied spec; clarify with provider.
- Runtime configuration only after Uber confirms test-app provisioning and approved scope: UBER_SANDBOX_CLIENT_ID, UBER_SANDBOX_CLIENT_SECRET, UBER_SANDBOX_SCOPE, UBER_SEARCH_ACCESS_CODE (independent random 32+ characters), UBER_SANDBOX_ENABLED=true. If user-delegated scope is required, implement authorization-code flow first; do not guess. Keep credentials out of chat, GitHub and browser; do not enable production booking, assets, tracking or persistent provider-data import until approved and secure company auth is deployed.
- Confirm sandbox results, filters and pagination with approved credentials, and ask about production flatbed coverage, data retention, fees and authorized use. Sandbox records are never actual available or booked loads.

## Live freight API research — 2026-12-18
- [Research] Uber Freight: sandbox registration and staff provisioning required before testing; https://sandboxportal.uberfreight.com/get-started (ufapisupport@uberfreight.com). Ask specifically for carrier-side available-load search and sandbox access.
- [Research] 123Loadboard: documented load search, rates, bidding and booking integration options; https://www.123loadboard.com/api/ (partner-integrations@123loadboard.com). Confirm API fees, permitted use and test access separately from carrier subscription pricing.
- [Research] DAT: https://www.dat.com/api-integration; subscription, appropriate user/service account seats, access and certification requirements apply. Confirm cost and permitted usage before subscribing.
- [Research] Truckstop: https://truckstop.com/product/integrations/; Load Board Pro and integration access/approval requirements; confirm additional costs and supported carrier load-search endpoints.
- Start with one authorized read-only carrier feed/sandbox. No provider account, payment or approval assumed. No scraping, automated booking or production secrets in browser. Provider content must remain subject to permitted retention/usage. Secure authentication/tenant authorization before real private operational data and provider credentials.

## Dependency-ordered milestones and acceptance gates
1. Shipper Intelligence (deferred): retest latest deployment with Tampa Bay, manufacturing, 5 km; verify real source links, distance, contacts as available, no duplicates, save/reload CRM, explicit empty/error states. If both free endpoints fail after Worker-side change, research a reliable authorized directory provider before further retries. No fabricated results.
2. Contract Intelligence (prototype accepted): owner confirmed live results, watchlist save/status/notes/reload and official source. Additional filter/paging/award research coverage remains subject to future testing. Verify eligibility manually; add relevance ranking and automated deadline alerts later. No credentials in chat or GitHub.
3. Broker Intelligence (current): test directory, save/edit/reload, manual checks, onboarding stages, contact log, filters and export. Research FMCSA Motus/QCMobile authorized data access; no automated authority verification until supported. Then live freight research: choose providers and equipment/territories; add one authorized integration at a time, validate freshness, rate/mileage and availability against source; fallback to official links/manual entry where API unavailable.
4. Opportunity lifecycle and broker/customer CRM: evidence-based statuses, quotes, bids, confirmed bookings and profit estimates; prototype locally. Implement authenticated shared storage before confidential records.
5. Administration/security, driver eligibility and fleet readiness: actual insurer criteria, secure role-based data and document access, audit, approval gates and tests. Required before real driver or dispatch workflows.
6. Dispatch and operations: move simulator testing earlier at owner request, in parallel with integration research; actual dispatch remains dependent on milestone 5, booked-job evidence and secure backend enforcement. Test blocked cases and proof of delivery; then driver portal and recurring assignments.
7. Revenue center, expenses, invoicing and payroll tracking; reconcile actual financial data and validate reports.
8. Automation, executive reporting and forecasting; future commercial SaaS/multi-tenant subscriptions after production controls.

Test each module before advancing. Preserve working features and browser data; prefer incremental changes, migrations and regression tests. Do not rebuild unnecessarily. Current milestone is Cloudflare Access secure workspace setup and shared company profile acceptance, alongside Uber sandbox approval and Load Management acceptance. Owner confirmed dispatch simulator acceptance (fictional test data only) on 2026-12-18. Owner requested early dispatch workflow without waiting for all external integrations. Shipper Intelligence reliability deferred at owner's request; retain existing module. Business-partner information collection is deferred at owner request until required for integration selection or compliance; no need to gather it for this milestone.
