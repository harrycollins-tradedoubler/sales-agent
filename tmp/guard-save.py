from pathlib import Path
p=Path('prototype/v2/save-to-n8n.mjs');s=p.read_text(encoding='utf-8')
s=s.replace("assert.equal(saved.active,false);assert.equal(saved.name,desired.name);", "assert.equal(saved.active,false);assert.equal(saved.name,desired.name);\n const backup=JSON.parse(fs.readFileSync(new URL('./before-team-handoff.json',import.meta.url)));\n assert.equal(saved.versionId,backup.versionId,'Workflow changed since team-handoff backup; inspect before saving');")
p.write_text(s,encoding='utf-8')
