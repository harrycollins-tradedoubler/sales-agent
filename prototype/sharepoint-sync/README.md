# SharePoint to n8n Data Table sync pilot

Source: the shared **Ascendad Wolt September Deductions.xlsx** workbook. The pilot now imports **all four worksheets**, each into its own staging table.

Workflow: `Appiness — SharePoint to Data Table Sync Pilot` (`JEBtWedJf3ZUU3nU`). It stays unpublished, with the 15-minute schedule node disabled.

## Team editing and testing

1. Edit and save the original workbook in SharePoint using an account with edit access. The sync itself only reads it.
2. For the first update test, change a non-identity field, such as **Reason**, on an existing event. Avoid modifying financial values purely for testing in a real report.
3. Open the n8n pilot and click **Execute workflow**, starting from **Sync now**.
4. Inspect **Show sync outcome** and the `appiness_sync_runs` table. A changed Reason should produce one update, not an additional event.
5. Inspect the record in `appiness_sync_client_deductions`; `deduction_reason` and `data_json` should reflect the saved edit.
6. Run again without changing Excel. The result should be `UNCHANGED`, with no event writes.

The edit/insert/invalid-row behaviours are covered by local synthetic tests. Initial real import and repeated unchanged-file detection are checked separately with live runs. The pilot does not edit the source workbook to manufacture a test change.

## Data Tables

- `appiness_sync_client_deductions`: typed event fields, source provenance, original row JSON, event key, fingerprint and last-sync information.
- `appiness_sync_all_delivery`: 6,232 daily delivery rows and all 16 original columns.
- `appiness_sync_ua_fraud`: 126 fraud summary rows and all 18 original columns.
- `appiness_sync_ctv_fraud`: 110 fraud summary rows and all 17 original columns.
- `appiness_sync_state`: one successful checkpoint per worksheet. Each worksheet's eTag is advanced only after its writes complete.
- `appiness_sync_runs`: outcomes, inserted/updated/unchanged counts, rejected counts, retained-missing counts, issues and timestamps.

Original columns include attribution, installation/event timestamps, event name, revenue/currency/USD revenue, media source, campaign, partner, placement fields, country, AppsFlyer ID, platform, app, status and reason. All columns remain in `data_json`; selected fields also have dedicated typed columns. These are staging records, not approved financial calculations or Sales Copilot inputs.

## Record identity

The event key combines drive/file, worksheet name, AppsFlyer ID, Event Time, Event Name, Campaign and App ID. Moving rows does not create new events. Moving a row updates its source-row reference.

Keep identity fields stable. Editing one of them creates a different event identity; the old record is retained and counted as missing from the current source. Duplicate event identities block the whole batch rather than silently overwriting records.

This composite key is a pilot choice, not a confirmed upstream event identifier. Before scaling, confirm an immutable event ID or agree the business key with the source owner.

The other three worksheets are report snapshots with different row meanings and sometimes unavailable dates. Their staging keys use worksheet + source row number. A saved edit updates that row slot; sorting/inserting rows rewrites the affected slots. These keys do **not** identify immutable business events. Missing source rows are retained and reported. Do not manually edit the staging tables or use retained historical slots as current totals without checking the latest source range and sync summary.

The fraud reports use two header rows. All original header cells and row values are retained in `data_json` as `{headers,values}`. Repeated source labels receive `_2`, `_3` suffixes in dedicated columns, in source order. Review header groups in raw JSON before interpreting similarly named fraud measures. No metrics are combined across sheets.

Some All delivery dates are already hash-only strings (`########`) in the Graph response. They are preserved and flagged in the run summary as `SYNCED_REVIEW_REQUIRED`. The workflow does not infer dates or modify source formatting. Mixed numeric/`N/A` columns use string staging fields to preserve both; original types remain in `data_json`. Confirm dates and missing-value handling before financial reporting.

## Sync behaviour

Manual/schedule trigger → four sequential worksheet lanes. Each resolves/pins the workbook, reads its checkpoint, compares eTag, reads changed ranges, rechecks eTag, validates the sheet, compares row fingerprints, upserts changes, commits its checkpoint and logs its result. **All four sheets — sync summary** shows the four outcomes together. A validation failure blocks that worksheet's writes/checkpoint; later worksheets continue. Network/authentication errors stop the execution.

- Same eTag: no worksheet read or event update.
- Missing columns, duplicate headers/keys, invalid amounts or missing event identity: block all event writes and save a validation result.
- Workbook changes during the read: write no events and request a retry.
- Source row disappears: retain the database record and count it for review. No deletes are performed.
- Blank amounts remain null; zero remains zero. Financial values are stored as reported, not recalculated or approved.
- No AI or external messaging is used.
- API/authentication failures stop the execution and are visible in n8n Executions. They do not advance the successful checkpoint. A mid-write failure can leave a partial batch; rerun after resolving the failure to reconcile it.

Run only one pilot sync at a time. Data Tables do not provide a database-enforced unique constraint for this composite key through this setup. PostgreSQL constraints or an execution lock should be added before parallel production runs.

## Scheduling

After reviewing the pilot, enable **Every 15 minutes - enable after pilot** and publish the workflow. A saved edit will be picked up on the next scheduled check. Keep the source read-only in the workflow. Do not enable the schedule until Microsoft authentication, business keys and the edit test have been confirmed.

Connection: existing **Microsoft account** credential. Its sign-in was refreshed by the user during setup. No tokens or secrets were copied into this project.

## Build and verification

Use the bundled Node runtime. The original client-deductions builder and tests remain as the base lane. Provision new sheet tables using `provision-all-sheets.mjs`; build with `build-all-sheets.mjs`, install using `install-all-sheets.mjs`, and verify live rows using `verify-all-sheets.mjs`. The deployed artifact is `all-sheets.workflow.json`. Do not run the old `save-workflow.mjs` to deploy the single-sheet base over the combined workflow.

Test with Node `--test --test-isolation=none` against `sync.test.mjs`, `workflow.test.mjs`, `sheet-sync.test.mjs`, and `all-sheets.test.mjs` (13 focused checks). Schema validation uses the installed n8n-as-code validator. The combined graph tests check per-sheet checkpoint isolation and continuing after a sheet fails validation.

Provision/save/verify scripts use the existing Jira Automation connection library and run with that folder as the working directory. They operate only on the named pilot and its separate Data Tables.

Source snapshots used for local validation contain the original business data and identifiers. Treat this folder according to the same access restrictions as the workbook.

## Live verification — 3 November 2026

Execution `146344` completed successfully: Client deductions unchanged at 12 rows; All delivery inserted 6,232 rows; UA Fraud inserted 126 rows; CTV Fraud inserted 110 rows. Target row counts, unique keys and all original cells in the three additional sheets were reconciled against the Graph source snapshots. No source edits or deletions were performed. All delivery was flagged for review because 4,479 source Date cells contain hash-only strings.

Execution `146350` completed successfully with all four worksheets `UNCHANGED`, zero inserts/updates, no source-range reads, no staging writes and no checkpoint writes. Schedule remains disabled and workflow inactive. Evidence is saved in `live-all-sheets-import.json` and `live-all-sheets-unchanged.json`.
