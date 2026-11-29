# Appiness Sales Copilot v2

## Email review integration — 11 November 2026

The current live version of workflow **7YIPGbdLHjYTJSBf**, named **Form Submission Workflow**, is active for internal testing. This section supersedes the older descriptions below of an unpublished workflow without notifications or linked revisions.

Flow: Sales form → stable lead-reference check → current pricing, caps and dummy supply lookups → deterministic proposal → saved version → Outlook email to Harry → private requirements-review form → recalculated proposal under the same reference → revised email. Every version remains an unapproved draft.

- [Submit a test lead](https://coe-n8n.coe-untrust-eu-de.prod.tddrift.net/form/be6a4db2-f1b7-432a-90ff-4c57d3908177)
- [Open the workflow](https://coe-n8n.coe-untrust-eu-de.prod.tddrift.net/workflow/7YIPGbdLHjYTJSBf)

Use a new **Sales lead reference**, such as `DEMO-2026-002` or `DEMO- Harry Test`, for a new opportunity. References accept 1–120 characters, including spaces, and normalize to uppercase with repeated whitespace collapsed. A missing or invalid reference shows a helpful notice without saving or emailing. Repeating a reference shows a notice and does not generate another proposal or email. This is exact reference-based duplicate prevention, not fuzzy advertiser/app matching.

Submission fix, 11 November: execution **179952** failed before persistence or email because the original overly strict reference validation rejected `DEMO- Harry Test`. The reference parser now accepts readable references and returns an in-form validation notice for invalid input instead of throwing an execution error. Both focused regressions failed first, then passed after the fix; all **99 project tests** passed and schema checks passed. The corrected workflow was saved/read back and reactivated. The original failed submission was retried using its original answers; execution **179964** completed successfully, saved proposal version 1 under `APP-DEMO- HARRY TEST`, and Outlook accepted its draft email to Harry. Evidence: `form-reference-fix-verification.json`; pre-fix workflow: `before-form-reference-fix.json`.

All test emails go only to **harry.collins@tradedoubler.com**, using the existing **Microsoft Outlook account 2** credential. No Gunjan, Sales distribution-list, publisher or client recipient is configured. The email contains tentative payout and publisher rates, estimated installs/conversions, client spend, gross profit, supply potential, source gaps and a link for review. R2 remains the user-provided cap library; pricing and publisher availability remain fictional.

### Changed requirements

Open **Review or change campaign requirements** in the latest email. Leave fields blank to keep their current answers. Enter `UNAVAILABLE` to withdraw an unconfirmed value, including budget or geography. The initial form also accepts unavailable answers. Missing client-confirmed details produce clarification questions rather than guessed commercial inputs.

The review form accepts budget, geography, platform, currency, duration, attribution, tracking, commercial model, format, billable-event/KPI details, app information, owners, notes, deadline and demo supply scenario. Structured changes create the next proposal version, rerun AI brief review for fictional demos, and reread current pricing, caps and supply. A changed geography, attribution or period cannot reuse an old matching estimate. Unsupported billable events require pricing review. Review comments are retained and supplied to the AI for review/drafting; they never directly set commercial fields or override calculated numbers. Email replies are not monitored for feedback.

The same campaign row stores the current result, `proposalVersion`, `history`, feedback, a private review token, review state and separate email-delivery status. Earlier snapshots include their original brief, figures and evidence; BD/Supply brief versions advance together. A stale email version or invalid token stops before writing or emailing. Confirmation means a revised draft was saved, not business approval. Imported real client records remain `INTAKE_REVIEW_ONLY`, bypass AI and cannot use fictional rates after revision. Original intake rows are not edited.

### Dummy supply extension

`demo-supply-pool.mjs` adds four fictional records while preserving existing Supply edits:

- Germany / **Alternative publisher**: Publisher B, 2,500 installs, 400 registrations of capacity, EUR0.60 CPI and EUR3 per registration.
- Germany / **No capacity**: Publisher C with zero available capacity.
- France / Publisher D and United Kingdom / Publisher E: additional scope examples. No approved or demo-matching rate card was added for those markets, so they still require pricing review.

The original available, limited and low-margin scenarios remain. Capacities are not added across publishers; ambiguous matching records still require Supply review. The scenario selector is a demo control, not a real salesperson's confirmation of supply.

### Build, deployment and verification

`build-email-review.mjs` builds `email-review.workflow.json` from the pre-integration live snapshot `before-email-review.json`. The older `build-workflow.mjs` still produces the pre-email baseline for regression tests. Use the email integration artifact for the current deployment. Added node IDs and review URLs survive rebuilds; inspected editor positions are preserved. No new production dependency was added.

`deploy-email-review.mjs` uses the updated Jira Automation n8n connection, checks workflow versions, inserts only missing dummy Supply records, saves/read-backs the graph, verifies v1 is unchanged and activates only this workflow. `--update` uses the inspected version in `live-email-review-inspection.json` when present. Refresh and inspect that snapshot with `audit-email-review.mjs` before a deliberate later update; the version guard refuses intervening changes. API secrets are not copied here. Backups include `supply-before-email-review.json` and `before-email-review-update.json`. The first API save rejected an internal `binaryMode` setting; it was removed from the public API request before a successful save. A later editor save changed layout and stripped default parameters; its positions were preserved before the final update.

Run all project tests with the bundled Node runtime and `--test --test-isolation=none` over `rg --files prototype -g '*.test.mjs'`. The integration checks cover initial email, recalculation, source refresh, preserved history, imported-client protection, unknown inputs, unsupported events, duplicate/stale/token handling, delivery failures, schema, wiring and embedded JavaScript.

Live native-form checks completed successfully: **179905** saved/emailed version 1 (3,000 installs, 450 registrations, EUR5,250 spend, EUR3,675 payout); **179910** revised the same proposal to budget EUR3,500 and emailed version 2 (2,000 installs, 300 registrations, EUR2,450 payout), retaining version 1. **179935** blocked a repeated lead reference; **179936** blocked the stale version-1 link. Neither protection check reached the email node. All four executions completed successfully, including the form completion-page acknowledgement. Evidence: `email-review-live-verification.json`, `email-review-live-status.json` and `email-review-deployment.json`. Outlook accepted both emails; inbox receipt was not independently inspected. Browser automation was unavailable, so verification used actual native form HTTP requests, rendered completion HTML, saved rows and execution records.

This is a sequential internal prototype. Data Tables do not enforce atomic uniqueness or provide a cross-execution lock; the workflow rereads the proposal before saving, but production concurrency needs stronger storage controls. Review links are private revision capabilities, not authenticated role-based approval. Delivery failures are recorded separately from saved drafts, without automatic resend; check Sent Items before an operator retries a send. The 90% accuracy and 50% Supply-effort reduction goals have not been validated. Claudia's approval remains required before significant further implementation or live supply collection.

Latest update: 40 real form submissions are available through the new optional **Imported form submission ID** field (see `../client-intake/README.md`). Real intake bypasses AI and fictional commercial sources, and produces review questions. R2 uses the user-supplied Display/CTV monthly install ranges (see the market-cap update below). Historical descriptions of the 2,500-install dummy cap are superseded.

Separate, unpublished demonstration workflow. V1 remains available as the calculation baseline.

## Flow

Sales form → AI brief review → pricing table lookup → Supply table lookup → deterministic calculation → resource lookup and market-cap checks → Supply or human-review branch → AI cover draft → saved campaign result → internal review screen.

The OpenAI connection is referenced through the existing n8n credential. No API secret is stored in these source files. The workflow uses Basic LLM Chains with structured output parsers, not an autonomous tool-using agent.

## Demonstrate

1. Open the v2 workflow and execute **Sales submits v2 brief**.
2. Open the **Test URL shown by that trigger**. On this n8n version, the URL uses the trigger's webhook identifier; do not construct it from the workflow name.
3. Submit the defaults for the complete demonstration.
4. Run again with **Supply pending**. The result should prepare an unsent Supply request and leave publisher cost and margin unknown.
5. Try **Limited capacity**: 1,200 installs, 180 registrations and €3,150 unspent budget.
6. Put “VTA is required” in the notes while the form says VTA No. AI should request clarification, with no forecast calculated.
7. Review the saved status and payload in `appiness_demo_v2_campaigns`.

The Demo scenario field is a presentation control. Real Sales would not decide publisher availability through this field.

## Tables

- `appiness_demo_v2_pricing`: separate client rates, conversion assumption, review threshold, scope, validity and source.
- `appiness_demo_v2_supply`: separate publisher payouts, capacity, conditions and validity. Seed records cover available Supply, limited capacity and low margin. An absent match demonstrates pending Supply.
- `appiness_demo_v2_campaigns`: campaign ID, advertiser, status, AI draft status and a JSON snapshot containing the submitted brief, AI review, selected sources, calculations and draft.

Pricing and Supply rows remain fictional. R2 now contains user-provided monthly market ranges; R1 and R3-R6 remain dummy references. The top Global rate card has not been interpreted as an approved advertiser price list. Seed validity is illustrative, ending 31 December 2026; expired rows correctly stop matching.

## Behaviour

- Code selects one exact, current pricing record and one exact, current publisher estimate. Ambiguous records require review; capacities are not blindly added.
- AI cannot change prices, costs, quantities, status or approval. It reviews contradictions and drafts a short cover note. Figures come from code.
- AI review failure stops the forecast for human review. AI drafting failure saves a clearly marked result without inventing a draft.
- The Supply branch prepares a request but sends nothing. All proposals remain unapproved.
- Each form submission creates a new campaign reference. Automated clarification follow-up, linked resubmissions, Supply-response ingestion and actual human approval are future integrations.
- Internal results include publisher cost and margin. They are not a client-facing offer.

## Build and verify

Use the bundled Node runtime. Run `prototype/v2/build-workflow.mjs` to rebuild, then run the Node tests in `prototype` and `prototype/v2` with `--test --test-isolation=none`.

The local graph tests simulate external AI and table boundaries. Live evidence files record separate checks of the real AI calls, real table reads/writes, expected status and result page. Workflow JSON is also checked with the installed n8n-as-code validator.

Provisioning, saving and verification scripts use the existing Jira Automation connection library. Run those scripts with that folder as the working directory. Provisioning preserves existing seed edits; saves update only the recorded v2 workflow and verify v1 has not changed.

Current node compatibility is checked against n8n 2.20.6. Form Trigger 2.5 is required on this instance.

Verified on 29 October 2026: 20 local tests passed, schema validation passed, and three live executions completed with successful AI review and drafting plus persisted campaign rows: 139920 (ready for human review), 139935 (pending Supply), 139936 (needs information). Live evidence is saved alongside this README. The initial handled draft-expression failure was corrected and regression-tested.

References: [n8n Data Tables](https://github.com/n8n-io/n8n-docs/blob/main/docs/build/work-with-data/data-tables.md), [n8n Form](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.form/), [OpenAI structured output guidance](https://developers.openai.com/api/docs/guides/structured-outputs).

## Team handoff update - 3 November 2026

Reviewed all four pages of `Sales Process - AI automation handoff 2.11.2026.pdf`, including the proposed process diagram. The completed PDF was available in Downloads; the originally mentioned `.crdownload` was no longer present. The PDF is requirements input, not authorization to send messages or share offers. The user explicitly requested dummy sources while approved sources are pending.

The existing v2 workflow now has 24 nodes. Its prior live version is backed up in `before-team-handoff.json`. V1 and the SharePoint sync pilot were not modified.

### What changed

- Intake adds app URL/category, assigned BD/PDM, KPIs and billed events, MMP details, and a requested Supply reply date.
- A separate editable `appiness_demo_v2_resources` Data Table contains six invented R1-R6 reference rows. None came from AppTweak, app stores, Business of Apps, AppsFlyer, or the real Appiness library. Real owners and access remain TBD.
- Each matching resource carries scope, owner placeholder, source location, version, retrieval date, expiry and refresh interval. Missing, ambiguous, malformed, future-dated, expired or stale resources produce explicit review gaps.
- R1 includes CPM reference data and *separate* fictional CPI/CPA PO assumptions. Calculation rates still come from the existing pricing/Supply tables; CPM is never converted into CPI/CPA. R3 is reference pool information, not publisher confirmation.
- R2 demonstrates an install-volume cap with explicit units and period. The default 2,500-install cap reduces the default forecast to 2,500 installs, 375 registrations, EUR4,375 client spend, EUR3,062.50 publisher cost, EUR1,312.50 gross profit and EUR875 unspent budget. The margin remains 30%. Unknown cap units or periods require review. A zero cap gives NO_CAPACITY.
- Two version-1 drafts are linked to the campaign: a BD brief with intelligence, benchmarks, APN/Pub PO assumptions, forecast, evidence and gaps; and a publisher-facing Supply draft with app details, KPIs, billed events, geo, tracking/VTA, request reference and requested reply date. Internal cost and margin are excluded from the Supply draft.
- Both drafts, resource snapshots, provenance, pending BD decision and unsent action records are saved in the existing campaign payload. Missing handoff inputs produce NEEDS_INPUT; resource gaps and overdue pending Supply replies produce NEEDS_REVIEW in `workflowStage`, separate from the numerical calculation status.
- The review screen shows both drafts in readable sections. All inserted text is escaped. AI remains limited to brief review and a short cover draft; it does not calculate or approve figures.

### Demo and source editing

Execute **Sales submits v2 brief**, open its displayed Test URL, and submit defaults. Try **Supply pending**, **Limited capacity**, a past Supply reply date, or a contradiction in notes. View the saved campaign payload for `bdBrief`, `supplyBrief`, `evidence`, `resourceGaps`, `workflowStage` and `reviewControl`.

To demonstrate stale data, change R4 `retrieved_at` to an old date in the demo resource table. To demonstrate a market cap, edit R2 `data_json` while retaining `kind: volume`, `unit: installs` and `periodDays: 30`. Invalid cap units are flagged rather than interpreted. These are dedicated demo records; never edit real business source files for testing. `provision-resources.mjs` preserves existing resource-table edits.

Use `provision-resources.mjs` from the Jira Automation working directory to provision these resources. The original `provision-tables.mjs` only provisions the three original tables and rewrites `tables.json`; if it is rerun, rerun `provision-resources.mjs` before rebuilding. Build with `build-workflow.mjs`. `save-to-n8n.mjs` now requires the current workflow version to match the pre-change backup, preventing a later save from overwriting intervening edits.

### Controls still to connect

The handoff explicitly leaves the form platform, lead record system, file locations, notification channel and proposed controls for agreement. This remains an unpublished demonstration. Authenticated BD decisions, approve/revise/decline persistence, linked revisions and version history, stable submission IDs and duplicate prevention, automated clarification/resume, publisher-reply ingestion, scheduled overdue monitoring and actual notification/sharing are not connected. `reviewControl` records a pending decision, not an approval engine. Each submission remains a new campaign with two version-1 drafts. The deadline check runs only when a form is submitted; it is not a background reminder.

All requests and notifications are prepared only. No publisher, Sales or BD messages are sent. No forecast is approved or shared.

### Verification

26 local tests passed across the v1 baseline, v2 domain, new handoff behaviours and serialized n8n graph. Installed n8n-as-code schema validation passed with no errors or warnings. The updated 24-node workflow and six dummy resource records were saved through the n8n API and read back; workflow remains inactive. A full live form/AI execution of this update was **not verified**: browser connection was unavailable and Windows computer use stopped because it could not reliably identify the current browser URL. Previous October execution evidence describes the older workflow only.


## User-supplied market caps - 3 November 2026

R2 now contains all 20 market/format rows supplied in chat, marked `user_provided` and `demo_only: false`. The user explicitly confirmed that the minimum is a reference range, not a campaign threshold. The former 2,500-install dummy cap is no longer used. R1 and R3-R6, pricing, and Supply remain fictional.

| Market | Display minimum | Display maximum | CTV minimum | CTV maximum |
| --- | ---: | ---: | ---: | ---: |
| UK | 10,000 | 80,000 | 10,000 | 80,000 |
| DE | 10,000 | 80,000 | 10,000 | 80,000 |
| FR | 10,000 | 50,000 | 10,000 | 50,000 |
| NL | 7,500 | 25,000 | 5,000 | 20,000 |
| ES | 7,500 | 30,000 | 5,000 | 25,000 |
| IT | 7,500 | 20,000 | 5,000 | 15,000 |
| PL | 7,500 | 30,000 | 5,000 | 25,000 |
| SE | 7,500 | 20,000 | 5,000 | 15,000 |
| Nordics | 20,000 | 50,000 | 15,000 | 40,000 |
| US | 20,000 | 100,000 | 20,000 | 100,000 |

The new required **Ad format** dropdown selects Display or CTV. Country codes such as DE normalize to the corresponding campaign market. R2 is global across the listed markets and is retrieved without the old Germany-only resource filter; other resources still require their own exact scope. Country rows and the Nordics regional row are never added together. Image/Video in the separately attached CPM rate card is not mapped to Display/CTV. That attachment's prices have not been imported or used by this update.

The maximum caps forecast delivery. Budget and Supply can still limit it further. Below-minimum forecasts remain unchanged and receive `BELOW_REFERENCE_MINIMUM` and BD review. This never creates installs to meet a minimum, promises delivery, or fills unknown Supply costs. The monthly source unit is retained; for the existing 30-day demo only, it is used as the monthly reference, with that convention stated in the brief. Other durations require review rather than automatic proration. R2 owner, effective validity dates and refresh schedule were not supplied and remain explicitly unknown; the workflow flags them for confirmation.

The default Display/Germany demo again forecasts **3,000 installs and 450 registrations**, client spend **EUR5,250**, publisher cost **EUR3,675**, and gross margin **30%**. It flags that 3,000 is below Germany's 10,000 monthly reference minimum. The CTV range can be displayed in briefs, but CTV financial forecasts stop for pricing review: the existing fictional rates/Supply were scoped to the Display demo rather than assumed valid for CTV.

`market-caps.mjs` contains the transcribed source and matching logic. `market-caps.test.mjs` tests format/market matching, regional separation, invalid/ambiguous ranges, maximum-based recalculation, below-minimum warnings, pending Supply and CTV pricing review. The previous handoff/graph expectations were updated to the supplied data. **35 local tests passed and schema validation returned no errors or warnings.** The R2 row and updated unpublished workflow were saved and read back through the n8n API; unrelated resource rows were verified unchanged. No full live n8n form/AI execution was performed for this update.

The pre-update workflow and resource rows are backed up as `before-user-market-caps.json` and `resources-before-user-market-caps.json`. The initial read failed due to a temporary DNS resolution error; a retry succeeded before any changes. Deployment used `save-to-n8n.mjs ./before-user-market-caps.json` with the saved version guard. `install-market-caps.mjs` is a guarded one-time migration; it refuses to overwrite changes made after the resource backup.


## Client form intake connection - 3 November 2026

40 user-supplied form records were imported into a separate `appiness_client_intake` table. The workflow now has 29 nodes and an optional **Imported form submission ID** field. Blank ID retains the demo. IDs 1-40 load the imported record, ignore every demo default, preserve source lineage and produce deterministic intake review questions and draft briefs. No real client is forecast using fictional pricing, Supply or app intelligence. Both AI calls are bypassed in imported mode. A missing or ambiguous source ID cannot fall back to the demo. The source table is idempotent by source namespace and submission ID; each separate workflow submission still saves a new review snapshot.

See `../client-intake/README.md` for field mapping, data-quality limits, examples and operational details. 46 local tests and schema validation passed. The updated unpublished workflow was saved and read back through the n8n API. Full live form execution was not performed.
