# Chat brief and revision prototype

Private n8n workflow: `w5gxuubmKHMZrc1o`, **Appiness Sales — Chat Brief and Revision Prototype**. Open the editor and click **Open chat**. No publishing is required for editor testing. The workflow remains inactive, and the Chat Trigger is not public.

This is a separate demo of the sales conversation, not the fraud query assistant. It uses its own `appiness_chat_revision_demo_sessions` table, the existing OpenAI connection and the existing deterministic sales-demo forecast function. It does not import real submissions or read/write the v2 campaign tables. The SharePoint sync, existing sales workflows and source workbooks are unchanged.

## Try a conversation

1. `Create a new campaign for Demo Wolt called Germany acquisition.`
2. `Germany, budget EUR3500.`
3. `Use demo supply.`
4. `confirm`
5. `Increase the budget to EUR5250.`
6. `Also change publisher CPI to EUR0.80.`
7. `confirm`
8. `Show history for CHAT-001.`
9. Create another campaign and refer to each using its request ID.

**Reset** in the editor starts another chat session. Campaign IDs are unique within a session, not globally across users. Each session has its own campaigns, active request, unfinished brief, pending revision, saved versions and recent transcript. Run one message at a time. Reloading the editor may start a different session; it does not delete saved session records. Transcript display reload is not implemented; state continues only when the same session ID is supplied.

## Behaviour

The model extracts a typed intent, campaign selector and explicitly supplied field changes. It does not calculate figures, directly write records or approve a brief. The workflow validates that intent, generates a preview, saves a revision only after a later explicit confirmation, then sends the validated reply through a Chat response node. Invalid/ambiguous input asks for clarification. Model failure preserves state and returns a retry message. A database write failure stops the turn before a success reply is sent.

Multiple adjustments before confirmation accumulate in the same proposal. Selecting/showing another campaign changes context; an explicit switch cancels the old pending proposal. An ambiguous advertiser matching multiple campaigns does not select one. Version history preserves the earlier brief and figures. Saved revisions remain unapproved, and confirmation means save only, not business approval. Scope changes (GEO, platform, attribution, duration or commercial model) invalidate demo Supply.

The illustrative model uses EUR, CPI + registration, Android, tracking Ready, no VTA and 30 days. Client CPI EUR1, client registration price EUR5 and registration conversion 15% are fictional. Demo publisher CPI EUR0.70, registration payout EUR3.50, 3,500-install/600-registration capacity and 25% margin threshold are fictional too. Supply starts pending; unknown publisher cost and margin stay unknown. The user must explicitly opt into demo Supply. The same fictional rules can be used for different GEOs to test the conversation; they do not establish market-specific prices or availability. There are no taxes, FX conversions or other cost items in this model. Figures are estimates with whole event counts and cent rounding.

Before production, connect approved advertiser/publisher rates and scoped Supply estimates; define roles and approval/reapproval routing; use globally unique request IDs, authenticated ownership and database uniqueness/locking. This prototype is for sequential editor tests and does not establish multi-user authorization or transaction safety. Session IDs are routing identifiers, not credentials.

## Build and checks

Use the bundled Node runtime. `provision.mjs` and `save.mjs` use the existing Jira Automation API helper and must run with that folder as the working directory. No credentials are copied into this project.

Build with `build-workflow.mjs`. Test `conversation.test.mjs` and `workflow.test.mjs` with Node `--test --test-isolation=none`. Validate `chat-revisions.workflow.json` using the installed n8n-as-code validator. The tests cover missing inputs, previews, confirmation/cancellation, accumulated changes, deterministic forecasts, campaign separation, pending Supply, invalid values, saved versions and model failure. Separate live chat checks exercise actual model interpretation and Data Table persistence.

## Verified 3 November 2026

Nine local checks and workflow schema validation passed. A 13-message live conversation created three separate campaigns (Wolt Germany, Wolt France and Bershka Spain), completed missing details, previewed/confirmed demo Supply, accumulated budget and payout adjustments into version 3, flagged a 24.29% margin, clarified an ambiguous advertiser update, previewed a 1,200-install capacity limit, cancelled it and retrieved the three saved versions. The stored session and figures were reconciled with the actual replies; see `live-verification.json` and `tested-conversation.json`.

One submission received an ingress HTTP 502 before an n8n execution started. Its absence was checked before retrying; the retry completed successfully. The prototype does not implement automatic message retries or multi-user locking. If the browser reports an error, check Executions and saved state before resubmitting a change. Do not send the same update repeatedly while a turn is running.

References: [n8n Chat Trigger](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-langchain.chattrigger/), [n8n Chat response node](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-langchain.chat/), [OpenAI structured output guidance](https://developers.openai.com/api/docs/guides/structured-outputs).
