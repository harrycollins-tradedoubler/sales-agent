import {seedSupply} from './domain.mjs';
// Separate named scenarios avoid adding overlapping publisher capacities together.
export const extraDemoSupply=[
 {...seedSupply,estimate_id:'DEMO-V2-SUPPLY-ALT-B',scenario:'Alternative publisher',publisher:'Demo Publisher B (fictional)',publisher_cpi:0.6,publisher_cpr:3,max_installs:2500,max_registrations:400},
 {...seedSupply,estimate_id:'DEMO-V2-SUPPLY-NONE-C',scenario:'No capacity',publisher:'Demo Publisher C (fictional)',max_installs:0,max_registrations:0},
 {...seedSupply,estimate_id:'DEMO-V2-SUPPLY-FR-D',market:'France',publisher:'Demo Publisher D (fictional)',max_installs:1800,max_registrations:270},
 {...seedSupply,estimate_id:'DEMO-V2-SUPPLY-UK-E',market:'United Kingdom',publisher:'Demo Publisher E (fictional)',max_installs:4000,max_registrations:600},
];
