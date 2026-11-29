import {NodeSchemaProvider} from 'file:///C:/Users/harcol/AppData/Roaming/npm/node_modules/@n8n-as-code/cli/node_modules/@n8n-as-code/skills/dist/services/node-schema-provider.js';
const provider=new NodeSchemaProvider();
for(const name of ['crypto','formTrigger','microsoftOutlook']){
 const schema=provider.getNodeSchema(name);console.log(JSON.stringify(schema));
}
