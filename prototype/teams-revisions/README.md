# Teams sales conversation pilot

Workflow: [Appiness Sales — Teams Chat Revision Prototype](https://coe-n8n.coe-untrust-eu-de.prod.tddrift.net/workflow/tmxmOv15c3EbFh1W).

Duplicated from the existing n8n chat prototype without modifying it. Authentication uses the existing **Microsoft Teams account 3**, verified through Graph `/me` as **Harry Collins / harry.collins@tradedoubler.com**. The configured destination is the supplied one-to-one chat with **Coe Agent**, verified through chat metadata and membership. COE is the recipient, not the credential owner. Automated replies therefore appear as Harry and begin `[Appiness demo]`.

## Use

In the Harry–Coe Agent chat, send:

1. `/appiness Create a campaign for Demo Wolt called Germany acquisition, GEO Germany, budget EUR3500.`
2. `/appiness Use demo supply for CHAT-001.`
3. `/appiness confirm`
4. `/appiness Increase budget for CHAT-001 to EUR5250.`
5. `/appiness Also change publisher CPI to EUR0.80.`
6. `/appiness confirm`
7. `/appiness Show history for CHAT-001.`

Use the ID actually returned by the pilot, since a live test campaign may already occupy CHAT-001. Every follow-up needs `/appiness`. Only Harry's prefixed commands in this exact chat are processed; COE messages, ordinary messages and automation replies are ignored. Wait for each response before sending another message.

The pilot checks the latest 50 messages every 30 seconds and processes one oldest eligible command per run. Typical reply delay is the next poll plus model processing. It ignores messages created before the cutoff saved in `config.json`. The native Teams webhook trigger could not activate because Microsoft's callback validation could not resolve this n8n hostname. The deployed workflow therefore uses polling and requires no externally reachable inbound webhook.

## Existing form campaigns

All 40 submissions in `appiness_client_intake` are available as `FORM-001` through `FORM-040`, using the original form submission number. `campaign-catalog.json` contains the exact ID/name/source mapping. These are imported brief snapshots, not evidence of active or approved campaigns. Duplicate advertiser names keep distinct source IDs.

Use `/appiness show FORM-027`, `/appiness change FORM-027 budget to EUR12000`, then `/appiness confirm` or `/appiness cancel`. The original form remains unchanged; revisions are saved only in the Teams pilot. Unconfirmed currencies, GEOs, periods, platform, tracking, advertiser rates and publisher costs stay unknown. Imported cases always remain `INTAKE_REVIEW_ONLY` and cannot produce a forecast from demo assumptions.

For figure testing, explicitly request `/appiness create a demo copy of FORM-031 with budget EUR3500 and use demo supply`. The copy receives its own `CHAT-...` ID and a reference to its source FORM ID. Its EUR CPI + registration model, prices, conversion rate, period/platform/attribution defaults and Supply are fictional, even if the original submission uses a different commercial model. Missing GEOs or budgets prompt for details. Nothing approves or edits the original source. Use the returned CHAT ID for subsequent figure changes.

`seed-form-campaigns.mjs` runs only while the Teams pilot is inactive. It validates all source fingerprints, preserves existing campaigns/transcript/receipts and inserts only missing FORM IDs. A repeat load was verified to make no state changes. Changed source fingerprints require a deliberate review rather than overwriting prior versions. This is a snapshot import, not automatic future-form synchronization. The AI sees a compact catalog and selected brief instead of all 40 full form payloads or submitter contacts.

Sixteen focused tests now cover the base conversation, Teams normalization, scoped chat/account selection, arithmetic/confirmation, sequential duplicate suppression, cached delivery retry, cutoff handling, oldest-command selection, all 40 FORM IDs, protected real-brief revisions, ambiguity and explicit demo copies.

## State and delivery

The new `appiness_teams_revision_demo_sessions` table stores campaign state, pending revisions, transcript and delivery receipts, separate from the n8n-chat prototype and all real data imports. Session identity is this Teams chat. The current pilot accepts only Harry's commands; this is not a multi-role approval system.

The original deterministic calculations, missing-input questions, revision previews, explicit confirmation, cancellation and version history are retained. Supply starts pending unless the user explicitly selects fictional demo Supply. All figures use the original EUR CPI + registration demo assumptions, not approved business pricing. Confirmation saves an unapproved draft; it is not commercial approval or a message to a publisher.

The last 200 message IDs are tracked. A delivered duplicate is skipped. State and the intended response are saved before sending; if delivery fails, the next poll retries the cached response without applying the change twice. A send accepted by Teams followed by a lost acknowledgement can still produce a duplicate reply. This prototype has no database-enforced unique constraint or cross-execution lock; do not overlap manual runs with polling or use it for high-volume traffic. Bursts exceeding the latest-50 window are outside its scope. Workflow execution timeout is 25 seconds to limit overlap with the 30-second poll interval; slow model calls can fail and appear in Executions. Production needs an explicit queue/lock, pagination/backlog recovery and role-based approval controls.

Unpublish/deactivate the duplicate in n8n to stop polling. The original n8n chat prototype remains private and inactive.

## Build and verification

`source-workflow.json` is the source snapshot; `connection.json` holds account/chat metadata, not tokens. `provision.mjs` creates the separate table. `build-workflow.mjs` builds the native-trigger draft; `build-polling.mjs` produces the deployed `teams-polling.workflow.json`. `save.mjs` updates only the Teams duplicate, checks it is inactive while editing, and verifies the original workflow version is unchanged. Provision/save scripts use the existing Jira Automation n8n API helper and run from that working directory. No API keys or OAuth tokens are copied here.

The expanded 16-test suite and deployed JSON pass local checks and the installed n8n-as-code schema validator. `test-sender.json` references an inactive, manual-only helper used for end-to-end checks in the selected chat, including a read-only form lookup and an explicit fictional demo copy.

Reference: [Microsoft Graph chat message pagination and ordering](https://learn.microsoft.com/en-us/graph/api/chat-list-messages).

## Live result — 3 November 2026

The polling duplicate is active. Scheduled execution `147074` processed the manual fictional test command and created `CHAT-001` / Teams pilot test. It calculated 2,000 installs, 300 registrations and EUR1,050 gross profit, saved the campaign and posted response `1793722055987` into the selected chat. The actual Teams response was verified as sent by Harry Collins to the chat containing Coe Agent. The delivery receipt is `sent`; subsequent polling did not create another campaign. The original n8n chat workflow version is unchanged. Evidence: `live-verification.json`.

The form update loaded 40 original briefs as FORM-001 through FORM-040, preserving the existing CHAT-001 scenario and transcript. Reloading the same source produced no writes or duplicates. A live `/appiness show FORM-027` returned May with unknown currency and no invented forecast. Scheduled execution `147120` then processed an explicit demo-copy request for FORM-031, created CHAT-002 with fictional EUR3500 inputs, calculated EUR1050 gross profit and sent the labelled reply. FORM-031 retained its original 10000 amount and unconfirmed currency. All 40 original staging payloads and fingerprints were verified unchanged. Evidence: `form-campaigns-live-verification.json`.
