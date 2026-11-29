# Client form intake

The user supplied a pasted form export with 40 submissions and 26 columns. `form-export.txt` is the unchanged source snapshot. It contains client and staff information and should have the same access restrictions as the original form export. It has not been added to a public repository or sent to contacts.

`intake.mjs` parses tab-delimited text including its quoted multiline CPA header. It preserves all original headers and answers, checks row widths and duplicate submission IDs before import, and derives conservative review fields. Instruction-like text inside client comments is retained as client data; it does not authorize messages, documents or offers.

## n8n table

`appiness_client_intake` stores one row per source submission. Its key is `APN-FORM-EXPORT-2026-11-03:<Id>`, deliberately scoped to this supplied snapshot because the actual form identifier has not been provided. A future connection to the source form should use the real form ID plus response ID. This is a manual snapshot import, not live form synchronization.

Columns:

- `lead_id`, `submission_id`: stable source identity.
- `app_name`, `sales_market`, `projection_raw`, `mmp`, `proposal_sent_raw`: selected answers for inspection.
- `intake_status`, `issue_count`, `issues_json`: review status and quality flags.
- `payload_json`: raw headers, original values and answers, source information, normalized fields and review issues.
- `source_fingerprint`: hash of the source headers and answers. Re-importing unchanged rows skips writes.
- `imported_at`: time this source row was imported. Original form timestamps are retained as supplied; their timezone is unknown.

`Proposal Sent` values such as Done/yes mean the source reports a proposal was sent. They do not establish approval, acceptance or an automated sharing event. Client-suggested rates, percentages, zeros, CAC targets and payout discussions are retained as unapproved source text. They never populate the demo pricing or Supply tables.

Sales Market is the submitter's organizational market and is kept separate from the target geography. Exact country/list answers are normalized; narrative current/future expansion plans require review. Store URLs or store locale parameters never fill missing geography. Unclear budgets, ranges, options, per-market amounts and missing currencies are preserved for clarification. No monthly budget allocation or currency is inferred. Named MMPs/direct integration do not imply tracking readiness. Missing app names and contradictory VTA, budget, tracking or APK information remain visible.

All 40 records need intake review because the export does not confirm ad format, campaign duration, BD/PDM assignments and approved commercial sources. The derived review flags are a focused deterministic screen, not an exhaustive semantic review of every free-text answer.

## Use the existing v2 workflow

Execute **Sales submits v2 brief** and open its displayed Test URL. Enter a source ID in **Imported form submission ID**, for example:

- **27**: May; VTA and budget notes need clarification.
- **28**: Betclic Poland; APK/out-of-store journey needs review.
- **30**: the iOS link points to Google Play.
- **32**: target geography is blank; it is not inferred from Polish store URLs.
- **37**: app name is blank; it is not invented from store links.
- **38**: Gnammus; notes indicate MMP implementation is pending.
- **40**: BBVA; original answers and open commercial requirements are retained.

When an imported ID is supplied, the other demo form defaults are ignored. The source payload completely replaces the demo brief. Unknown IDs, duplicate source matches or malformed source payloads stop at intake review and never fall back to DemoShop. Each workflow review submission still creates its own campaign snapshot; source import idempotency is separate from campaign submission idempotency.

Imported mode bypasses both AI nodes. It saves deterministic review questions and draft briefs with `INTAKE_REVIEW_ONLY`, references the source ID/fingerprint, blocks financial forecasts from demo rates, and excludes fictional R1/R3-R6 enrichment. The real client source data is identified as real client intake on the review screen. The workflow remains an unpublished prototype and saved campaign rows still carry the prototype/demo flag; that flag does not mean the source client answers are fictional.

Blank source ID retains the existing fictional demonstration and AI behaviour. No messages or offers are sent. Missing approved sources and business controls must be connected before the imported clients can receive financial forecasts.

## Build and verification

Run `import-to-n8n.mjs` from the existing Jira Automation working directory using the bundled Node runtime. It uses the existing n8n connection, preserves unchanged imported rows, and reads back each source payload to verify preservation. It does not remove source records absent from a later export. If a changed source row is deliberately re-imported under the same key, the staging row is updated; keep reviewer decisions outside this staging table.

The initial import inserted 40 rows; `initial-import-result.json` records counts and flags without staff contact details. `import-result.json` records the latest import verification. The 29-node v2 workflow was saved/read back through the n8n API and remains inactive. The prior workflow is backed up as `../v2/before-client-intake.json`.

46 local tests and installed n8n schema validation passed. The serialized graph test simulates each of the 40 source submissions, checking source lineage, saved review state, no AI traversal and no financial forecast. These are local graph checks with external table writes simulated, not 40 real n8n campaign executions. A full live form submission was not performed for this update.
