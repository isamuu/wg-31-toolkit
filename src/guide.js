// Only the current tab holds the operator's answers. Never include a location in a URL or catalogue export.
const roadGuide = {role:"operator", area:"", road:"", network:"unknown", impact:"", done:new Set()};
const guideRoles = {operator:"Road operator / road authority", contractor:"Contractor", unknown:"I’m not sure who manages the road"};
const guideNetworks = {unknown:"I haven’t checked yet",core:"TEN-T core network",comprehensive:"TEN-T comprehensive network (outside the core)",other:"Public road outside both networks"};
const guideImpacts = {
  lane:["One or more lanes close","Traffic can still get past the work.","RTTI:lane-closures"],
  road:["The whole road closes","Traffic cannot pass through this section.","RTTI:road-closures"],
  open:["All lanes stay open","The work does not close a lane or the road."],
  unknown:["I’m not sure yet","I need to check the traffic plan."]
};
const guideSources = {
  map:"https://www.toegangspuntmobiliteit.nl/data/its-scope-viewer",
  nl:"https://zoek.officielebekendmakingen.nl/stcrt-2025-38981.html",
  melvin:"https://docs.ndw.nu/en/handleidingen/Melvin/aan-de-slag/melding-aanmaken/",
  contractor:"https://docs.ndw.nu/en/handleidingen/Melvin/aan-de-slag/voor-aannemers/"
};
const guideStandard = "b87d19f1-1f2f-4f14-b77f-df97e6bdf577";
const guideArrow = '<span class="guide-arrow" aria-hidden="true">→</span>';
const nlFlag = '<span class="nl-flag" aria-hidden="true"></span>Netherlands';
function guideIcon(kind) {
  const paths = {
    book:'<path d="M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5q-5-2-10 1v15M5 9l4 1m-4 3 4 1m6-4 4-1m-4 5 4-1"/>',
    layers:'<path d="m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5"/>',
    pin:'<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>'
  };
  return '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">'+paths[kind]+'</svg>';
}

function showHome() {
  main.innerHTML = `<section class="road-hero">
    <div class="road-scene">${document.querySelector("#landscape").innerHTML}</div>
    <div class="road-width"><div class="road-intro">
      <div class="guide-country">${nlFlag} <span>Roadworks</span></div>
      <h1>What do I need<br>to deliver?</h1>
      <p>Planning roadworks? Find out what to report, who needs to know and what to do if plans change.</p>
      <a class="road-cta" href="#guide">Start the roadworks guide ${guideArrow}</a>
    </div></div></section>
    <section class="road-width shortcuts" aria-label="Other ways to explore">
      <a href="#dictionary"><span class="quick-icon">${guideIcon("book")}</span><div><h2>Browse by data type</h2><p>Look up a term like “lane closure” and see which rules apply.</p></div>${guideArrow}</a>
      <a href="#examples"><span class="quick-icon">${guideIcon("layers")}</span><div><h2>Explore examples</h2><p>See how to report two nights of roadworks and handle a change of plan.</p></div>${guideArrow}</a>
    </section>`;
}
function guideFrame(title,content,back="#home",backText="Home",step="") {
  main.innerHTML = `<div class="road-page"><div class="road-top">
    <a class="text-link" href="${back}">← ${backText}</a><div class="guide-country">${nlFlag}</div></div>
    ${step ? '<div class="guide-step">'+step+'</div>' : ''}
    <h1>${title}</h1>${content}</div>`;
}
function setAnswer(key,value) {
  if (roadGuide[key] !== value) {
    roadGuide[key] = value;
    roadGuide.done.clear();
  }
}
function guideSelect(key,title,choices) {
  return `<label class="field"><span>${title}</span><select name="${key}">${Object.entries(choices).map(([v,name])=>
    '<option value="'+v+'"'+(roadGuide[key]===v?' selected':'')+'>'+name+'</option>').join("")}</select></label>`;
}
function showGuide(step) {
  if (step === "traffic") {
    guideFrame("What changes for drivers?",`<p>Choose the option that best describes your planned roadworks.</p>
      <div class="guide-list">${Object.entries(guideImpacts).map(([id,[label,hint]])=>`
        <button type="button" class="guide-choice" data-impact="${id}"><span><strong>${label}</strong><small>${hint}</small></span>${guideArrow}</button>`).join("")}</div>`,
      "#guide","Location and role","Step 2 of 2");
    for (const button of all("[data-impact]",main)) button.onclick=()=>{
      setAnswer("impact",button.dataset.impact);
      location.hash="report";
    };
    return;
  }
  guideFrame("Where are you working?",`<p>Enter the part of the road you’re working on. You can leave the location blank if you’re still planning.</p>
    <form class="guide-box" autocomplete="off">
      ${guideSelect("role","Your role",guideRoles)}
      ${field("area","Town or municipality (optional)",roadGuide.area,{placeholder:"For example, Utrecht",maxlength:90})}
      ${field("road","Road section or coordinates (optional)",roadGuide.road,{placeholder:"Road name, start and end points, direction",maxlength:180})}
      <small>Your location stays in this tab unless you download the checklist. The guide doesn’t send a report.</small>
      <details ${roadGuide.network!=="unknown"?"open":""}><summary>Check which road network applies</summary>
        <p>Find your section on the ${external(guideSources.map,"Dutch road network map (ITS-scope viewer)")}. Check each data type separately. The guide can’t determine the network from a name or coordinates.</p>
        <p>TEN-T is the EU’s main transport network. If your road appears on both layers, choose the core network.</p>
        ${guideSelect("network","Network shown on the map",guideNetworks)}
      </details>
      <button class="road-cta" type="submit">Continue ${guideArrow}</button>
    </form>`,"#home","Home","Step 1 of 2");
  const form=main.querySelector("form");
  form.oninput=event=>setAnswer(event.target.name,event.target.value.trim());
  form.onsubmit=event=>{
    event.preventDefault();
    for(const [key,value] of new FormData(form)) setAnswer(key,value.trim());
    location.hash="guide/traffic";
  };
}
function guideReturn(key) {
  return roadGuide.impact && guideKeys(roadGuide.impact).includes(key) ?
    '<p><a class="text-link" href="#report">← Return to my roadworks checklist</a></p>' : "";
}
function guideKeys(impact) {
  return ["RTTI:roadworks",guideImpacts[impact]?.[2]].filter(Boolean);
}
function reportInfo({impact,role,area,road}) {
  const traffic = {
    lane:["Which lanes close","Identify each closed lane and direction. Say which lanes stay open."],
    road:["Where the road closes","Give both closure points, affected directions and any agreed diversion."],
    open:["How traffic gets past","Confirm that all lanes stay open. Note any other restrictions."],
    unknown:["Confirm the traffic plan","Ask the project lead whether a lane or the whole road will close. Update this checklist before reporting."]
  }[impact];
  const route = {
    operator:"Check the plan with your traffic management team. Use your organisation’s reporting system. Ask who shares the information through the Dutch national access point, where others can find traffic data.",
    contractor:"Send the plan to the road authority using the channel agreed with your client. Confirm who approves it and who sends updates.",
    unknown:"Ask the client or project lead which authority manages this section and who accepts the report. Confirm the reporting channel before you submit anything."
  }[role];
  const location=[road,area].filter(Boolean).join(", ");
  const checklist=[
    ["What you’re doing","Describe the work in a few words, such as resurfacing."],
    ["Where it happens",(location ? location+". " : "")+"Check the road, start and end points and direction of travel."],
    traffic,
    ["When it happens","Give the start and end date and time for each working period. Keep separate nights separate."],
    ["Who checked the details","Record the source, last check and any uncertainty. Follow the quality checks agreed with the receiving team."]
  ];
  return {route,checklist,location,keys:guideKeys(impact)};
}
function networkNote(network,keys,rows) {
  if(network==="unknown") return "The network is unconfirmed. Check the exact road section for each item on the Dutch map before applying a date.";
  if(network==="other") return "Outside both networks, the TEN-T dates for these items do not apply. The separate rules for sharing collected data on public roads may still apply.";
  const dates=keys.map(key=>rows.find(r=>r.key===key && r.newDate && r.geoscope.includes(network))?.newDate);
  if(!dates[0] || dates.some(date=>date!==dates[0])) return "Check the network and date for each item in its dictionary entry.";
  const date=new Date(dates[0]+"T00:00:00Z").toLocaleDateString("en-GB",{dateStyle:"long",timeZone:"UTC"});
  return "For the "+guideNetworks[network]+", the date for these items is "+date+". If the underlying information was created or updated on or after that date, the responsible parties must make it available in machine-readable form without delay. Use the date of the information when checking this rule.";
}
function showReport() {
  const g=roadGuide;
  if (!g.impact) return showGuide();
  const {route,location:place,checklist,keys}=reportInfo(g);
  const scope=networkNote(g.network,keys,legal);
  const when="Share planned changes in advance where possible. If a night is cancelled or work runs late, update the original report promptly and confirm the receiving team has the change.";
  const topic=keys.map(key=>typeIndex.get(key).label).join(" and ");
  const melvin=g.role==="unknown"?"":"If your team uses Melvin, the Dutch reporting tool, follow the instructions for your role.";
  guideFrame("Your roadworks checklist",`
    <p>Include <strong>${escape(topic)}</strong> in your report.${g.impact==="unknown"?" The closure type is still open.":""} One report can cover several items.</p>
    <div class="report-place">${guideIcon("pin")}<span>${escape(place||"Road section not yet specified")}<small>${guideRoles[g.role]}</small></span><a class="text-link" href="#guide">Edit</a></div>
    <section class="guide-box">
      <div class="report-heading"><h2>What to prepare</h2><span id="guide-count" aria-live="polite"></span></div>
      <div>${checklist.map(([title,hint],i)=>`<label class="guide-task"><input type="checkbox" value="${i}" ${g.done.has(i)?"checked":""}><span><strong>${title}</strong><small>${escape(hint)}</small></span></label>`).join("")}</div>
      <button class="button" id="guide-save">Download checklist (.txt)</button>
    </section>
    <section class="guide-send"><h2>Who needs to know?</h2><p>${route}</p>
      ${melvin?`<p>${melvin} ${external(guideSources[g.role==="contractor"?"contractor":"melvin"],"Open the Melvin instructions")}</p>`:""}
      <h2>When to send updates</h2><p>${when}</p></section>
    <section class="guide-more"><h2>Explore further</h2>
      <details><summary>Which rules apply here?</summary>
        <p>${scope}</p><p>${external(guideSources.map,"Check the Dutch map")} · ${external(guideSources.nl,"Dutch ITS rules, articles 4.3–4.4 and Annex 3")}</p>
        <p>Separately, EU real-time traffic information rules cover data that road authorities, operators and other parties listed in Article 6 collect. They generally apply on roads open to motor traffic, with exceptions for some private roads. Check your organisation’s duties with the responsible authority.</p>
        <p>${external("https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX%3A32022R0670","EU 2022/670, articles 1, 3, 6 and 10, Annex point 4")} · ${external("https://eur-lex.europa.eu/eli/dir/2023/2661/oj/eng","ITS Directive as amended, article 6a and Annex III, 1.2")}</p>
      </details>
      <details><summary>What are these items called in the data dictionary?</summary>
        <p>The dictionary gives each kind of information a common name. Open an entry to see its definition, rules and examples. RTTI means real-time traffic information.</p>
        <ul>${keys.map(key=>'<li>'+typeLink(key)+'</li>').join("")}</ul>
      </details>
      <details><summary>How do systems share the report?</summary>
        <p>${standardLink(guideStandard)} is the common format that traffic systems use to exchange this information under Article 6. Ask your data team which version and fields they use, and who supplies the dataset description and quality information.</p>
        <p>A national access point helps others find and use the data. In the Netherlands this is the ${external("https://ntm.ndw.nu/","NTM register")}. Your team or its data provider can handle this step.</p>
      </details>
      <a class="example-link" href="#examples">See the two-night resurfacing example ${guideArrow}</a>
    </section>
    <button class="button" id="guide-reset">Start over</button>`,"#guide/traffic","Change traffic impact","Planned roadworks");
  const count=()=>document.getElementById("guide-count").textContent=g.done.size+" of "+checklist.length+" checked";
  count();
  for(const input of all(".guide-task input",main)) input.onchange=()=>{
    if(input.checked) g.done.add(+input.value); else g.done.delete(+input.value);
    count();
  };
  document.getElementById("guide-save").onclick=()=>{
    const lines=["Roadworks | Netherlands",guideRoles[g.role],guideImpacts[g.impact][0],guideNetworks[g.network],"",
      ...checklist.map(([name,detail],i)=>(g.done.has(i)?"[x] ":"[ ] ")+name+" — "+detail),"",route,when,scope,guideSources.map,
      ...(melvin?[melvin,guideSources[g.role==="contractor"?"contractor":"melvin"]]:[]),
      ...keys.map(k=>typeIndex.get(k).label+" — "+typeIndex.get(k).url),"Planning aid only. No report has been sent."];
    download("roadworks-checklist.txt",new Blob([lines.join("\n")],{type:"text/plain;charset=utf-8"}));
  };
  document.getElementById("guide-reset").onclick=()=>{
    Object.assign(roadGuide,{role:"operator",area:"",road:"",network:"unknown",impact:"",done:new Set()});
    location.hash="guide";
  };
}
function showExamples() {
  const back=roadGuide.impact;
  guideFrame("Two nights, one lane closed",`<p>A crew will resurface the right lane on a Dutch road. Drivers can still use the left lane.</p>
    <section class="guide-box"><h2>Example report</h2>
      <p><strong>Location</strong><br>Example Road, northbound, between exits 3 and 4.</p>
      <p><strong>Work and impact</strong><br>Resurfacing. Right lane closed, left lane open.</p>
      <p><strong>Working periods</strong><br>12 June 2027, 22:00 to 13 June, 05:00<br>13 June 2027, 22:00 to 14 June, 05:00<br>Local time in the Netherlands.</p>
      <p><strong>Check</strong><br>The traffic coordinator confirmed both shifts against the works plan on 10 June.</p>
      <small>Fictional example. The report covers ${typeLink("RTTI:roadworks")} and ${typeLink("RTTI:lane-closures")}.</small>
    </section>
    <section class="guide-more"><h2>What if the plan changes?</h2>
      <details><summary>The second night is cancelled</summary><p>Keep the first period. Remove the second period for both the works and the closure. Tell the receiving team and check that traffic services stop showing the cancelled restriction.</p></details>
      <details><summary>The whole road has to close</summary><p>Replace the lane restriction for the affected period with a full closure. Confirm the closure points and diversion, then update the same report. See ${typeLink("RTTI:road-closures")}.</p></details>
      <details><summary>The road authority is unknown</summary><p>Send the section and dates to the person who commissioned the work. Ask who manages the road, who reviews the plan and which reporting tool to use.</p></details>
    </section>
    <div class="actions"><a class="road-cta" href="#guide">Check my project ${guideArrow}</a>
    <a class="text-link" href="#practices">Browse the practice catalogue</a></div>`,back?"#report":"#home",back?"My checklist":"Home","Workshop example");
}
function showAbout() {
  guideFrame("About this toolkit",`<p>NAPCORE working group 3.1 brings together ways to collect and share road and traffic information. This workshop version covers planned roadworks in the Netherlands.</p>
    <section class="guide-box"><h2>Where to start</h2><p>Use the <a class="text-link" href="#guide">roadworks guide</a> to prepare a report. Confirm the exact road network and reporting arrangements with the road authority.</p>
    <p>For definitions and original sources, browse the <a class="text-link" href="#dictionary">data dictionary</a>. The legal mapping is a snapshot from 4 September 2026. Check the current rules before relying on a date.</p>
    <p>Examples illustrate possible approaches. The guide does not determine legal compliance or file a report.</p></section>`);
}
document.addEventListener("click",event=>{
  const menu=document.querySelector(".tool-menu");
  if(!menu.contains(event.target) || event.target.closest("a")) menu.open=false;
});
document.addEventListener("keydown",event=>{
  const menu=document.querySelector(".tool-menu");
  if(event.key==="Escape" && menu.open) { menu.open=false; menu.querySelector("summary").focus(); }
});
