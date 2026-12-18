const fs=require('fs'),assert=require('node:assert/strict');const h=fs.readFileSync(require('node:path').join(__dirname,'../public/index.html'),'utf8');const core=h.slice(h.indexOf('function loadEstimate('),h.indexOf('function commitLoads('));const transfer=h.slice(h.indexOf('function transferManagedLoad('),h.indexOf('function renderLoadManager('));
new Function('assert',core+transfer+`
const now=Date.now(), base={id:'L1',stage:'Potential',loaded:'400',deadhead:'50',rate:'1800',cost:'1200',sourceRef:'DEMO-1',availabilityEvidence:'demo check',checkedAt:new Date(now-60000).toISOString(),availableUntil:new Date(now+3600000).toISOString(),pickup:'Demo A',delivery:'Demo B',equipment:'Flatbed'};
assert.deepEqual(loadEstimate(base),{miles:450,gross:1800,cost:1200,profit:600,rpm:4});
assert.equal(loadEstimate({...base,rate:'',cost:''}).profit,null);
assert.ok(loadNextStage({...base,sourceRef:''},'available',now).error);
assert.ok(loadNextStage({...base,availableUntil:new Date(now-1).toISOString()},'available',now).error);
assert.ok(loadNextStage({...base,checkedAt:new Date(now+1).toISOString()},'available',now).error);
assert.equal(loadNextStage(base,'available',now).stage,'Available');
assert.equal(loadNextStage({...base,stage:'Available'},'negotiate',now).stage,'Negotiating');
assert.ok(loadNextStage({...base,stage:'Available'},'book',now).error);
assert.ok(loadNextStage({...base,stage:'Negotiating',rate:'0',bookingEvidence:'demo'},'book',now).error);
assert.equal(loadNextStage({...base,stage:'Negotiating',bookingEvidence:'demo'},'book',now).stage,'Booked');
assert.equal(loadDisplayStage({...base,stage:'Available'},null,now+7200000),'Availability expired');
let dispatchState={jobs:[]},loadRecords=[{...base,stage:'Booked',bookingEvidence:'demo'}],loadStatus={};
function dispatchCommit(next){dispatchState=next;return true}function renderLoadManager(){}
transferManagedLoad(loadRecords[0]);assert.equal(dispatchState.jobs.length,1);assert.equal(dispatchState.jobs[0].loadId,'L1');assert.equal(dispatchState.jobs[0].miles,450);
transferManagedLoad(loadRecords[0]);assert.equal(dispatchState.jobs.length,1);
let j=dispatchState.jobs[0];assert.equal(loadDisplayStage(loadRecords[0],j),'Booked — practice');
assert.equal(loadDisplayStage(loadRecords[0],{...j,status:'Assigned'}),'Assigned — practice');
assert.equal(loadDisplayStage(loadRecords[0],{...j,status:'Delivered'}),'Delivered — practice');
assert.equal(loadDisplayStage({...loadRecords[0],payment:{reference:'demo'}},{...j,status:'Delivered'}),'Paid — practice');
assert.equal(loadDisplayStage(loadRecords[0],{...j,status:'Canceled'}),'Canceled');
console.log('PASS: estimates, evidence and expiry guards, source checks, stage transitions, transfer deduplication, linked dispatch and payment display');
`)(assert);
