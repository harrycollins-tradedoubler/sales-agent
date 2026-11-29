# Appiness Sales Copilot prototype

This is a fictional CPI + registration demonstration for the Amsterdam discussion. It is a deterministic workflow, not a connected AI sales agent yet.

Compatibility: the target instance is n8n 2.20.6 and supports Form Trigger through version 2.5. Do not use 2.6 from the newer schema catalogue. The trigger was corrected and live manual execution 139858 succeeded through the result screen with the expected base-case values. The workflow remains unpublished.

## Try it in n8n

1. Open the saved Appiness demo workflow, or import `appiness-sales-demo.workflow.json`.
2. Execute **Sales submits demo brief** and open its **Test URL**. The workflow can remain unpublished.
3. Keep the defaults: DemoShop, Germany, Android, EUR, 5,250 budget, 30 days, CPI + registration, tracking Ready, VTA No.
4. Submit the form. The ending screen shows the forecast and assumptions.
5. Repeat with **Supply pending**, **Limited capacity**, **Low margin**, and **Mismatched Supply**.

The Demo scenario field is a presentation control. In a real intake, Supply information comes from matching records or a Supply response, not from Sales selecting a scenario.

## Expected outcomes

| Scenario | Result |
| --- | --- |
| Supply available | 3,000 installs; 450 registrations; €5,250 client spend; €3,675 publisher cost; €1,575 gross profit before other costs; 30% gross margin |
| Supply pending | 3,000 affordable installs and 450 assumed registrations; cost and margin remain unknown; a structured Supply request is prepared |
| Limited capacity | 1,200 installs; 180 registrations; €2,100 client spend; €1,470 publisher cost; €3,150 budget unspent |
| Low margin | Negative gross profit; commercial review required |
| Mismatched Supply | Estimate requires VTA while the brief disallows it; Supply confirmation requested |
| Missing/invalid fields | Questions displayed; no financial forecast |
| Unsupported market, platform, currency or duration | Pricing review required; no fallback to unrelated rules |

## Demo assumptions

- Client CPI €1, registration price €5, conversion 15%: arithmetic from the previously discussed TCB example, not approved DemoShop or Germany pricing/evidence.
- Publisher CPI €0.70, registration payout €3.50, 3,500 installs and 600 registrations per 30 days: invented demonstration values.
- Client and publisher both bill installs plus completed registrations with identical event definitions. Taxes, fees, refunds and other costs are excluded.
- 25% minimum gross-margin review threshold: invented demonstration policy.
- All outputs require review and are explicitly unapproved, even when fictional Supply is available.
- The prototype does not send messages or offers, request live Supply input, persist campaigns, use Data Tables, or call an AI model. These are subsequent integrations.

## Files and checks

`forecast.mjs` owns the calculation logic. `build-workflow.mjs` embeds it into self-contained n8n Code nodes and generates the workflow JSON and local HTML preview. Rebuild after source changes.

Run with the bundled Node executable:

```powershell
& 'C:\Users\harcol\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe' prototype/build-workflow.mjs
& 'C:\Users\harcol\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe' --test --test-isolation=none prototype/forecast.test.mjs prototype/workflow.test.mjs
```

Local tests exercise the exact JavaScript embedded in the serialized workflow. A successful local test is not a substitute for submitting the form inside the target n8n instance.

## After the meeting

Replace the demo fixture node with approved pricing and Supply Data Table lookups. Agree intake requirements, model selection, payout and event definitions, estimate validity, benchmark selection, margin policy and approval ownership before extending the calculation. Add saved campaign/forecast versions and a real review process before client use.

Node configuration references: [n8n Form](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.form/) and the installed n8n-as-code node schemas.
