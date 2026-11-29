from pathlib import Path
import json
p=Path('prototype/v2/README.md');s=p.read_text(encoding='utf-8')
s=s.replace('Only fictional demonstration rows were inserted.', 'Pricing and Supply rows remain fictional. R2 now contains user-provided monthly market ranges; R1 and R3-R6 remain dummy references.')
s=s.replace('Sales form → AI brief review → pricing table lookup → Supply table lookup → deterministic matching/calculation → Supply or human-review branch', 'Sales form → AI brief review → pricing table lookup → Supply table lookup → deterministic calculation → resource lookup and market-cap checks → Supply or human-review branch')
s=s.replace('# Appiness Sales Copilot v2\n', '# Appiness Sales Copilot v2\n\nLatest update: R2 uses the user-supplied Display/CTV monthly install ranges (see the market-cap update below). Historical descriptions of the 2,500-install dummy cap are superseded.\n',1)
s+='''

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
'''
p.write_text(s,encoding='utf-8')
p=Path('prototype/v2/n8n-workflow.json');r=json.loads(p.read_text(encoding='utf-8'));r['validation']='35 local tests and schema validation passed. User-provided R2 (20 monthly Display/CTV ranges) and workflow read back through n8n API; inactive. Full live form/AI execution not performed.';p.write_text(json.dumps(r,indent=2,ensure_ascii=False)+'\n',encoding='utf-8')
