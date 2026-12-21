import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { runInNewContext } from "node:vm";
import { referenceData } from "./catalogue.mjs";

const {legal,types,standards} = await referenceData();
const source = await readFile("src/guide.js","utf8");
const { reportInfo, networkNote, guideStandard } = runInNewContext(
  source + "\n;({ reportInfo, networkNote, guideStandard })",
  {document:{addEventListener(){}}}
);
assert.equal(standards.find(s=>s.id===guideStandard)?.name,"DATEX II");
const cases = {
  lane:["RTTI:roadworks","RTTI:lane-closures"],
  road:["RTTI:roadworks","RTTI:road-closures"],
  open:["RTTI:roadworks"],
  unknown:["RTTI:roadworks"]
};
for (const [impact,expected] of Object.entries(cases)) {
  const {keys,checklist,location,route}=reportInfo({impact,role:"operator",area:"Utrecht",road:"Example Road"});
  assert.deepEqual([...keys],expected);
  assert.ok(keys.every(k=>types.some(t=>t.key===k)));
  assert.equal(location,"Example Road, Utrecht");
  assert.match(route,/traffic management/);
  assert.equal(checklist.length,5);
  assert.match(networkNote("core",keys,legal),/31 December 2025/);
  assert.match(networkNote("comprehensive",keys,legal),/31 December 2026/);
  assert.doesNotMatch(networkNote("other",keys,legal),/20[0-9]{2}/);
  assert.match(networkNote("unknown",keys,legal),/unconfirmed/);
  assert.match(networkNote("core",keys,[]),/Check the network/);
}
const unknown=reportInfo({impact:"unknown",role:"unknown"});
assert.match(unknown.route,/which authority/);
assert.match(unknown.checklist[2][0],/Confirm/);
assert.equal(unknown.location,"");
assert.match(reportInfo({impact:"lane",role:"contractor"}).route,/your client/);
console.log("Verified guide scenarios, routes and reference links.");
