from pathlib import Path
import json
p=Path('prototype/v2/README.md');s=p.read_text(encoding='utf-8');s=s.replace('Latest update: R2 uses', 'Latest update: 40 real form submissions are available through the new optional **Imported form submission ID** field (see `../client-intake/README.md`). Real intake bypasses AI and fictional commercial sources, and produces review questions. R2 uses',1)
s+='''

## Client form intake connection - 3 November 2026

40 user-supplied form records were imported into a separate `appiness_client_intake` table. The workflow now has 29 nodes and an optional **Imported form submission ID** field. Blank ID retains the demo. IDs 1-40 load the imported record, ignore every demo default, preserve source lineage and produce deterministic intake review questions and draft briefs. No real client is forecast using fictional pricing, Supply or app intelligence. Both AI calls are bypassed in imported mode. A missing or ambiguous source ID cannot fall back to the demo. The source table is idempotent by source namespace and submission ID; each separate workflow submission still saves a new review snapshot.

See `../client-intake/README.md` for field mapping, data-quality limits, examples and operational details. 46 local tests and schema validation passed. The updated unpublished workflow was saved and read back through the n8n API. Full live form execution was not performed.
'''
p.write_text(s,encoding='utf-8')
p=Path('prototype/v2/n8n-workflow.json');r=json.loads(p.read_text(encoding='utf-8'));r['validation']='46 local tests and schema validation passed. 40 real form submissions imported and source payloads verified. 29-node unpublished workflow saved and read back through API; full live form submission not performed.';p.write_text(json.dumps(r,indent=2,ensure_ascii=False)+'\n',encoding='utf-8')
