# Campaign assistant update

Target: existing workflow `w5gxuubmKHMZrc1o`.

Prepared export: `campaign-assistant.workflow.json`. This replaces the existing private chat graph, using its existing node IDs, credentials and session table. It reads all 40 imported submissions from `appiness_client_intake` on each turn and adds missing FORM campaign IDs without overwriting saved conversation revisions. Source submissions remain unchanged. Conversation revisions are session-specific, not shared with Teams.

The display name becomes **Appiness — Campaign Assistant**. The trigger, operating notes, welcome and replies use professional wording. Imported briefs retain unknown commercial figures. Separate planning scenarios retain a concise **Scenario · unapproved assumptions** label.

Checks: 16 focused tests passed, covering existing conversation behaviour, imported briefs, scenario calculations, confirmation and presentation. The generated workflow passed the installed n8n validator with no errors or warnings.

Saved on 4 November 2026 to `w5gxuubmKHMZrc1o`, version `9b8ad35d-6ec7-4e35-94d6-df46223b83ec`. API readback verified the full graph, name, private trigger and inactive status. The Teams workflow version and active status were unchanged. The API write omits the GET-only `binaryMode` setting.

Live verification on 4 November: executions `149688`, `149690` and `149692` successfully retrieved FORM-031, previewed a EUR12000 budget revision and cancelled it. All 40 campaigns loaded; FORM-031 retained its original 10000 budget and one saved version, with no pending revision. Replies and Data Table persistence were reconciled. Screenshot: `live-campaign-assistant.png`. No scenario or confirmation execution was added in this verification; those paths are covered by focused tests and earlier scenario checks.

`save-campaign-assistant.mjs` checks the target version against `before-campaign-assistant.json`, updates only the specified workflow and verifies the Teams workflow remains unchanged. It has already completed; its version guard intentionally prevents rerunning against the updated graph. Refresh the editor and test `Show FORM-031`, a budget preview followed by `cancel`, then a separate planning scenario and confirmation. The workflow remains private and inactive for editor testing.
