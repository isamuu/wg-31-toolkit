"use strict";

const seed = JSON.parse(document.getElementById("seed-data").textContent);
const { vocab, schema, labels, types, legal, maturityUrl, standards, themeTypes, standardsSource, standardsDate } = seed;
const storageKey = seed.workshop ? "napcore-wg31-workshop-v1" : "napcore-wg31-repository-workshop-v1";
const workshopKey = storageKey + "-active";
let workshopActive = false;
const typeIndex = new Map(types.map(type => [type.key, type]));
const standardIndex = new Map(standards.map(standard => [standard.id, standard]));
const editableTables = {
  Practices: "practices", "Practice - Data type": "links",
  "Practice - Practice": "relations", "NAP profiles": "profiles", "Practice - Standard": "standardLinks"
};
const seedRecords = Object.fromEntries(Object.values(editableTables).map(name => [name, seed[name]]));
const main = document.querySelector("main");
const filters = {};
let data = seedRecords;
let noticeTimer;

function flash(message, error = false) {
  const box = document.getElementById("flash");
  clearTimeout(noticeTimer);
  box.textContent = message;
  box.className = error ? "flash error" : "flash";
  box.hidden = false;
  noticeTimer = setTimeout(() => { box.hidden = true }, error ? 10000 : 4500);
}

const escape = value => String(value ?? "").replace(/[&<>"']/g, ch => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
})[ch]);
const en = value => encodeURIComponent(value);
const params = (base, values) => "#" + base + "?" + new URLSearchParams(values).toString();
const slug = () => location.hash.slice(1).split("?")[0] || "home";
const routeParams = () => new URLSearchParams(location.hash.split("?")[1] || "");
const all = (selector, root = document) => [...root.querySelectorAll(selector)];
const getPractice = id => data.practices.find(practice => practice.id === id);
const getProfile = id => data.profiles.find(profile => profile.id === id);
const getLinks = id => data.links.filter(link => link.practice === id);
const getStandardLinks = id => data.standardLinks.filter(link => link.practice === id);
const getRelations = id => data.relations.filter(link => link.source === id || link.target === id);
const getMaturity = practice => getProfile(practice.nap)?.maturity || "Unknown";
const sorted = values => [...new Set(values.filter(Boolean))].sort((a,b) => a.localeCompare(b));
const contains = (text, query) => String(text).toLowerCase().includes(String(query).toLowerCase());
const typeLabel = type => type.scheme + " · " + type.label;
const linksForType = key => data.links.filter(link => link.type === key);
const count = (n, singular, plural = singular + "s") => n + " " + (n === 1 ? singular : plural);
const practiceLink = id => '<a class="text-link" href="#practice/' + en(id) + '">' + escape(getPractice(id)?.title || id) + '</a>';
const typeLink = key => '<a class="text-link" href="#type/' + en(key) + '">' + escape(typeLabel(typeIndex.get(key))) + '</a>';
const standardLink = id => '<a class="text-link" href="#standard/' + en(id) + '">' + escape(standardIndex.get(id)?.name || id) + '</a>';
const pill = (value, style = "") => '<span class="pill ' + style + '">' + escape(value) + '</span>';
const paragraph = value => '<p>' + escape(value || "To be documented.") + '</p>';
const empty = (title, hint) => '<div class="empty"><strong>' + escape(title) + '</strong><span>' + escape(hint) + '</span></div>';

function external(url, label) {
  const value = String(url || "");
  if (!/^https?:\/\//i.test(value)) return "";
  return '<a class="text-link" href="' + escape(value) + '" target="_blank" rel="noopener noreferrer">' + escape(label) + '</a>';
}

function header(title, subtitle, action = "") {
  return '<div class="page-head"><div><h1>' + escape(title) + '</h1><p>' + escape(subtitle) + '</p></div>' + action + '</div>';
}

function select(name, label, options, value, placeholder = "Select", required = false) {
  const values = options.map(item => Array.isArray(item) ? item : [item, item]);
  return '<label class="field"><span>' + escape(label) + '</span><select name="' + escape(name) + '"' +
    (required ? ' required' : '') + '><option value="">' + escape(placeholder) + '</option>' +
    values.map(([key, text]) => '<option value="' + escape(key) + '"' + (key === value ? ' selected' : '') +
      '>' + escape(text) + '</option>').join("") + '</select></label>';
}

function field(name, label, value = "", options = {}) {
  const {required, multiline, type = "text", placeholder = "", maxlength = 4000} = options;
  const attributes = ' name="' + escape(name) + '" maxlength="' + maxlength + '" placeholder="' + escape(placeholder) +
    '"' + (required ? ' required' : '');
  const input = multiline ? '<textarea' + attributes + '>' + escape(value) + '</textarea>' :
    '<input type="' + type + '"' + attributes + ' value="' + escape(value) + '">';
  return '<label class="field"><span>' + escape(label) + '</span>' + input + '</label>';
}

function persist(next) {
  validate(next);
  try {
    localStorage.setItem(storageKey, JSON.stringify(next));
    sessionStorage.setItem(workshopKey, "1");
  } catch {
    throw new Error("Browser storage is unavailable or full. The changes could not be saved.");
  }
  data = next;
  workshopActive = true;
}

function validate(candidate) {
  if (candidate && candidate.standardLinks === undefined && Array.isArray(candidate.practices)) {
    const ids = new Set(candidate.practices.map(row => row?.id));
    candidate = {...candidate, standardLinks: seed.standardLinks.filter(link => ids.has(link.practice))};
  }
  return validateCatalogue(candidate, {editableTables,schema,vocab,types,standards});
}

try {
  const mode = sessionStorage.getItem(workshopKey);
  const saved = (mode === "1" || (seed.workshop && mode === null)) && localStorage.getItem(storageKey);
  if (saved) {
    data = validate(JSON.parse(saved));
    workshopActive = true;
  }
} catch {
  flash("The browser data could not be opened. The starting collection is shown.", true);
}

function hero() {
  return '<section class="hero"><div class="wrap"><div><p class="eyebrow">D3.1.2 · Workshop MVP</p>' +
    '<h1>Mobility data in practice</h1><p>Explore how teams collect, standardise and share mobility data. Open a practice to see what worked, which data types it touches and what still needs checking.</p>' +
    '<div class="actions"><a href="#connections" class="button bright">Explore connections</a></div></div>' +
    '<div class="layers" aria-label="Toolkit layers">' +
    '<a class="layer" href="#dictionary"><strong>Legal</strong><span>Data requirements and geographic scope</span></a>' +
     '<a class="layer" href="#standards"><strong>Technical</strong><span>NTM standards, formats and case links</span></a>' +
    '<a class="layer" href="#catalogue"><strong>Practical</strong><span>Interview cases and transferable lessons</span></a></div></div></section>';
}

const facetKeys = ["scheme","type","standard"];
const contextKeys = ["theme","process","country","scope","audience","audienceStage","stage","status"];
const themePicture = {"Roadworks & closures":1,"Freight & urban access":2,"Parking":4,"Public transport & multimodal":6,
  "Shared mobility":8,"Cycling & walking":15,"Road infrastructure":11,"Road safety":12,"NAP operations":13};

function picture(p) {
  const seedId = /^BP-(00[1-9]|01[0-6])$/.exec(p.id);
  const number = seedId ? Number(seedId[1]) : themePicture[p.theme];
  if (!number) return "";
  const tile = number-1;
  return '<div class="practice-image" aria-hidden="true" style="--tile-x:' + ((tile%4)*100/3) +
    '%;--tile-y:' + (Math.floor(tile/4)*100/3) + '%"></div>';
}

function matchesPractice(p, skip = []) {
  const links = getLinks(p.id);
  const standardLinks = getStandardLinks(p.id);
  const filter = key => skip.includes(key) ? "" : filters[key];
  const search = [p.id,p.title,p.summary,p.challenge,p.approach,p.theme,p.process,p.standards,p.country,
    ...links.map(link => typeLabel(typeIndex.get(link.type))),
    ...standardLinks.map(link => standardIndex.get(link.standard).name)].join(" ");
  if (filter("q") && !contains(search,filter("q").trim())) return false;
  if (filter("type") && !links.some(l => l.type === filter("type"))) return false;
  if (filter("standard") && !standardLinks.some(l => l.standard === filter("standard"))) return false;
  if (filter("scheme") === "Unlinked" && links.length) return false;
  if (filter("scheme") && filter("scheme") !== "Unlinked" &&
    !links.some(l => typeIndex.get(l.type).scheme === filter("scheme"))) return false;
  if (filter("maturity") && getMaturity(p) !== filter("maturity")) return false;
  return contextKeys.every(key => !filter(key) || filter(key) === p[key]);
}

function facetOptions(key) {
  const pool = data.practices.filter(p => matchesPractice(p,[key]));
  if (key === "standard") {
    const ids = sorted(pool.flatMap(p => getStandardLinks(p.id).map(link => link.standard)));
    return ids.map(id => [id,standardIndex.get(id).name])
      .sort((a,b) => a[1].localeCompare(b[1]));
  }
  const linkCounts = new Map();
  for (const p of pool) {
    for (const link of getLinks(p.id)) {
      linkCounts.set(link.type,(linkCounts.get(link.type) || 0)+1);
    }
  }
  const suggestions = (themeTypes[filters.theme] || []).filter(id =>
    (key === "scheme" || !filters.scheme || filters.scheme === typeIndex.get(id).scheme) &&
    (key !== "scheme" || !filters.type || filters.type === id));
  if (key === "scheme") {
    const available = sorted([...linkCounts.keys(),...suggestions].map(id => typeIndex.get(id).scheme));
    if (pool.some(p => getLinks(p.id).length === 0)) available.push("Unlinked");
    return available.map(scheme => [scheme,scheme]);
  }
  return sorted([...linkCounts.keys(),...suggestions]).map(id => {
    const attached = linkCounts.get(id);
    return [id, typeLabel(typeIndex.get(id)) + (attached ? ' (' + attached + ')' : ' · Suggested')];
  }).sort((a,b) => a[1].localeCompare(b[1]));
}

function updateCatalogueFacets(changedKey) {
  for (const key of facetKeys) {
    if (!changedKey || key === changedKey) continue;
    if (filters[key] && !facetOptions(key).some(([value]) => value === filters[key])) delete filters[key];
  }
  for (const key of facetKeys) {
    const control = main.querySelector('.filters select[name="' + key + '"]');
    const choices = facetOptions(key);
    const current = filters[key];
    // Keep an explicit deep link visible when its other filters yield no cases.
    if (current && !choices.some(([value]) => value === current)) {
      const label = key === "type" ? typeIndex.get(current)?.label :
        key === "standard" ? standardIndex.get(current)?.name : current;
      if (label) choices.push([current,label + " · No matches"]);
    }
    control.replaceChildren(new Option("All",""),
      ...choices.map(([value,label]) => new Option(label,value)));
    control.value = current || "";
  }
}

function showCatalogue() {
  const query = routeParams();
  if (query.size) {
    Object.keys(filters).forEach(key => delete filters[key]);
    for (const [key,value] of query.entries()) filters[key] = value;
  }
  const options = [
    ["theme","Theme",vocab.theme],["scheme","ITS scheme",[]],["type","ITS data type",[]],["standard","Data standard",[]],
    ["process","Process category",vocab.process],["country","Country",sorted(data.practices.map(p => p.country))],
    ["scope","Scope",vocab.scope],["audience","Primary audience",vocab.audience],["audienceStage","Audience stage",vocab.audienceStage],
    ["maturity","Source NAP LoS maturity",vocab.maturity],["stage","Implementation stage",vocab.stage],
    ["status","Evidence status",vocab.status]
  ];
  main.innerHTML = (slug() === "catalogue" || query.size ? "" : hero()) + '<div class="wrap page"><div class="workspace">' +
    '<aside class="panel filters" aria-label="Practice filters"><div class="filter-top"><h2>Filters</h2><button class="button quiet" id="reset">Clear</button></div>' +
    '<div class="search">' + field("q","Search",filters.q,{type:"search",placeholder:"Title, keyword, ID or data type"}) + '</div>' +
    options.map(([key,label,values]) => select(key,label,values,filters[key],"All") +
      (key === "type" ? '<p class="filter-note small">Suggested types fit the theme. They may have no linked practice yet.</p>' : '')).join("") + '</aside>' +
    '<section><div class="list-head"><h2>Practice catalogue</h2><span id="results-count" class="small count" aria-live="polite"></span></div><div id="results"></div></section></div></div>';
  for (const control of all(".filters input, .filters select",main)) {
    control.addEventListener(control.tagName === "SELECT" ? "change" : "input", () => {
      filters[control.name] = control.value;
      updateCatalogueFacets(control.name);
      drawCards();
    });
  }
  document.getElementById("reset").onclick = () => {
    Object.keys(filters).forEach(key => delete filters[key]);
    if (location.hash.includes("?")) history.replaceState(null,"","#catalogue");
    showCatalogue();
  };
  updateCatalogueFacets(null);
  drawCards();
}

function drawCards() {
  const matches = data.practices.filter(p => matchesPractice(p));
  const suggested = filters.type && (themeTypes[filters.theme] || []).includes(filters.type);
  document.getElementById("results-count").textContent = matches.length + " of " + count(data.practices.length,"practice");
  document.getElementById("results").innerHTML = matches.length ? '<div class="grid">' + matches.map(p => {
    const links = getLinks(p.id);
    const names = getStandardLinks(p.id).filter(l => l.use === "Used").map(l => standardIndex.get(l.standard).name);
    const schemes = sorted(links.map(l => typeIndex.get(l.type).scheme));
    return '<article class="card">' + picture(p) + '<div class="card-body"><div class="meta">' + pill(p.theme) + '</div><h3>' + practiceLink(p.id) + '</h3>' +
      paragraph(p.summary) + '<div class="small">' + escape([p.country,p.scope,p.stage].join(" · ")) +
      '</div><div class="meta">' + pill(p.status, p.status === "Ongoing pilot" ? "amber" : "neutral") +
      (schemes.length ? pill(schemes.join(" · "), "neutral") : "") +
      '</div><div class="small">' + count(links.length,"data type") + " · " + count(getRelations(p.id).length,"connection") +
      (names.length ? '<div class="card-standards">' + escape(names.join(" / ")) + '</div>' : '') +
      '</div></div></article>';
  }).join("") + '</div>' : suggested ?
    empty("No linked practice in this selection", "The dictionary entry fits the selected theme. Open it to review the definition and decide whether to link a case.") +
    '<p>' + typeLink(filters.type) + '</p>' :
    empty("No practices match", "Clear a filter or try a broader search.");
}

function block(title, contents) {
  return '<section class="block"><h2>' + escape(title) + '</h2>' + contents + '</section>';
}
function facts(rows) {
  return '<dl class="facts">' + rows.map(([label,value]) => '<div><dt>' + escape(label) + '</dt><dd>' +
    escape(value || "—") + '</dd></div>').join("") + '</dl>';
}
function relatedPractice(link, id) {
  if (link.source === id) return {other:link.target,kind:link.kind};
  return {other:link.source,kind:({Supports:"Supported by","Depends on":"Required by"}[link.kind] || link.kind)};
}
function connectedItem(link, id) {
  const {other,kind} = relatedPractice(link,id);
  return '<li>' + pill(kind) + ' ' + practiceLink(other) + '<small class="muted">' + escape(link.rationale) + '</small></li>';
}
function showPractice(id) {
  const p = getPractice(id);
  if (!p) return showMissing("Practice");
  const profile = getProfile(p.nap);
  const links = getLinks(id);
  const relations = getRelations(id);
  const standards = getStandardLinks(id);
  main.innerHTML = '<div class="wrap page"><a class="text-link back" href="#catalogue">Back to practices</a>' +
    header(p.title, p.summary, '<div class="actions">' + connectionLink("practice",id,"View connections","button") +
      '<button class="button" id="download-case" type="button">Download case JSON</button>' +
      '<a class="button" href="#edit/' + en(id) + '">Edit draft</a></div>') +
    '<div class="meta">' + pill(p.theme) + pill(p.status,"neutral") + pill(p.stage,"neutral") + '</div>' +
    '<div class="detail-grid"><div class="stack">' +
    (picture(p) ? '<figure class="practice-figure">' + picture(p) + '<figcaption>Illustrative image generated for the toolkit</figcaption></figure>' : '') +
    block("Practical approach", '<div class="detail-text"><h3>Challenge</h3>' + paragraph(p.challenge) +
      '<h3>What the team did</h3>' + paragraph(p.approach) + '<h3>Reported result</h3>' + paragraph(p.result) +
      '<h3>What others can reuse</h3>' + paragraph(p.lesson) + '</div>') +
    block("Data types and legal context", links.length ? '<ul class="items">' + links.map(link =>
      '<li>' + pill(link.confidence, link.confidence === "Candidate" ? "amber" : "") + ' ' + typeLink(link.type) +
      '<small class="muted">' + escape(link.rationale) + '</small></li>').join("") +
      '</ul><p class="small muted">Data type links describe relevance. Check the legal scope and the practice’s actual coverage before assessing compliance.</p>' :
      paragraph("No dictionary links have been recorded for this practice.")) +
    block("Related practices", relations.length ? '<ul class="items">' + relations.map(link => connectedItem(link,id)).join("") +
      '</ul>' : paragraph("No related practices have been recorded.")) + '</div><aside class="stack">' +
    block("Context", facts([["Practice ID",id],["Country",p.country],["Source NAP",profile?.name],
      ["NAP LoS maturity",getMaturity(p)],["Scope",p.scope],["Coverage",p.coverage],["Process",p.process],
      ["Audience",p.audience],["Audience stage",p.audienceStage]])) +
    block("Standards and tools",paragraph(p.standards) + (standards.length ? '<ul class="items">' +
      standards.map(link => '<li>' + pill(link.use,link.use === "Candidate" ? "amber" : "") + ' ' + standardLink(link.standard) +
        '<small class="muted">' + escape(link.rationale) + '</small></li>').join("") + '</ul>' : '')) +
    block("Evidence and review",paragraph(p.source) + (p.followup ? '<p><strong>To verify</strong><br>' + escape(p.followup) + '</p>' : '') +
      (p.url ? '<p>' + external(p.url,"Further reading") + '</p>' : '')) + '</aside></div></div>';
  document.getElementById("download-case").onclick = () => {
    const dataTypes = links.map(({practice, ...link}) => link);
    const standardLinks = standards.map(({practice, ...link}) => link);
    const relatedPractices = relations.filter(link => link.source === id).map(({source, ...link}) => link);
    const content = {practice:p,dataTypes,standards:standardLinks,relatedPractices};
    download(id + ".json",new Blob([JSON.stringify(content,null,2) + "\n"],{type:"application/json"}));
  };
}

function showStandards() {
  const themes = sorted(standards.flatMap(item => item.themes.split(" | ")));
  main.innerHTML = '<div class="wrap page">' + header("Data standards",
    "Browse the NTM standards catalogue and see how standards relate to the practices in the toolkit.",
    external(standardsSource,"NTM standards catalogue")) +
    '<div class="block"><div class="select-row table-filter">' + field("standardQuery","Search","",{type:"search",placeholder:"Name, application or version"}) +
    select("standardTheme","NTM theme",themes,"","All themes") +
    select("linkedStandard","Practice links",[["yes","With links"],["no","Without links"]],"","All standards") +
    '</div><div id="standards-list"></div></div><p class="small">NTM catalogue snapshot · ' + escape(standardsDate) + '</p></div>';
  const list = document.getElementById("standards-list");
  const [queryInput,themeInput,linkedInput] = all(".table-filter input, .table-filter select",main);
  const update = () => {
    const matches = standards.map(item => [item,data.standardLinks.filter(link => link.standard === item.id).length])
      .filter(([item,total]) => (!themeInput.value || item.themes.split(" | ").includes(themeInput.value)) &&
       (!linkedInput.value || (linkedInput.value === "yes" ? total > 0 : total === 0)) &&
       contains([item.name,item.fullName,item.summary,item.versions].join(" "),queryInput.value.trim()));
    list.innerHTML = '<p class="small" aria-live="polite">' + count(matches.length,"standard") + '</p>' +
      (matches.length ? '<div class="table-wrap"><table class="table"><thead><tr><th>Standard</th><th>NTM themes</th>' +
        '<th>Version(s) listed by NTM</th><th>Linked practices</th></tr></thead><tbody>' +
        matches.map(([item,total]) => '<tr><td>' + standardLink(item.id) + '<div class="small">' + escape(item.summary) +
          '</div></td><td>' + escape(item.themes.replaceAll(" | ",", ")) + '</td><td>' + escape(item.versions || "—") +
          '</td><td>' + total + '</td></tr>').join("") + '</tbody></table></div>' :
        empty("No standards match", "Try another search or theme."));
  };
  queryInput.oninput = update;
  themeInput.onchange = linkedInput.onchange = update;
  update();
}

function showStandard(id) {
  const item = standardIndex.get(id);
  if (!item) return showMissing("Standard");
  const links = data.standardLinks.filter(link => link.standard === id);
  main.innerHTML = '<div class="wrap page"><a class="text-link back" href="#standards">Back to data standards</a>' +
    header(item.name,item.fullName,'<div class="actions">' + connectionLink("standard",id,"View connections","button") +
      external(item.url,"Open NTM standard") + '</div>') +
    '<div class="detail-grid"><div class="stack">' + block("Application",paragraph(item.summary) +
      facts([["NTM themes",item.themes.replaceAll(" | ",", ")],["Agreement types",item.agreements.replaceAll(" | ",", ")],
        ["Version(s) listed by NTM",item.versions],["Source snapshot",standardsDate]])) +
    '</div><aside>' + block("Linked practices",links.length ? '<ul class="items">' +
      links.map(link => '<li>' + pill(link.use,link.use === "Candidate" ? "amber" : "") + ' ' + practiceLink(link.practice) +
        '<small class="muted">' + escape(link.rationale) + '</small></li>').join("") + '</ul>' +
      '<a class="text-link" href="' + escape(params("catalogue",{standard:id})) + '">Filter the practice catalogue</a>' :
      paragraph("This standard has no linked practice in the current collection.")) + '</aside></div></div>';
}

function showConnections() {
  const schemes = sorted(types.map(t => t.scheme)).concat(["Unlinked"]);
  const typeLinks = data.practices.map(p => [p,getLinks(p.id)]);
  const rows = sorted(data.practices.map(p => p.theme)).map(theme =>
    '<tr><td>' + escape(theme) + '</td>' + schemes.map(scheme => {
      const n = typeLinks.filter(([p,links]) => p.theme === theme &&
        (scheme === "Unlinked" ? !links.length : links.some(l => typeIndex.get(l.type).scheme === scheme))).length;
      return '<td>' + (n ? '<a href="' + escape(params("catalogue",{theme,scheme})) + '" aria-label="' +
        escape(count(n,"practice") + " in " + theme + " / " + scheme) + '">' + n + '</a>' : '—') + '</td>';
    }).join("") + '</tr>');
  main.innerHTML = '<div class="wrap page">' + header("Connections", "Explore how practices, ITS data types, legal references and data standards connect.") +
    '<div class="stack">' + connectionExplorer() + allPracticeLinks() + block("Themes × ITS schemes", '<p class="section-copy">Select a cell to open its practices. Each cell counts unique practices, including candidate and supporting links. A practice can appear in more than one scheme.</p>' +
      '<div class="table-wrap" style="margin-top:12px"><table class="table matrix"><thead><tr><th scope="col">Theme</th>' +
      schemes.map(s => '<th scope="col">' + escape(s) + '</th>').join("") + '</tr></thead><tbody>' + rows.join("") + '</tbody></table></div>') +
    block("Practice connections", '<div class="select-row table-filter">' +
      select("source","Practice",data.practices.map(p => [p.id,p.title]),"","All practices") +
      select("kind","Relationship",vocab.kind,"","All relationship types") + '</div><div id="connection-list"></div>') +
    '</div></div>';
  initializeConnectionExplorer();
  const list = document.getElementById("connection-list");
  const controls = all(".table-filter select",main);
  const update = () => {
    const [id,kind] = controls.map(control => control.value);
    const rows = data.relations.filter(r => (!id || r.source === id || r.target === id) && (!kind || r.kind === kind));
    list.innerHTML = rows.length ? '<div class="table-wrap"><table class="table"><thead><tr><th>From</th><th>Relationship</th><th>To</th><th>Why linked</th></tr></thead><tbody>' +
      rows.map(r => '<tr><td>' + practiceLink(r.source) + '</td><td>' + pill(r.kind) + '</td><td>' +
      practiceLink(r.target) + '</td><td>' + escape(r.rationale) + '</td></tr>').join("") + '</tbody></table></div>' :
      empty("No connections match", "Try another relationship type or practice.");
  };
  controls.forEach(control => control.onchange = update);
  update();
}

function showDictionary() {
  main.innerHTML = '<div class="wrap page">' + header("Browse by data type","A data type is one kind of information, like a lane closure. This dictionary explains each term and links to the rules and examples. Try searching for roadworks.") +
    '<p class="actions">For roadworks ' + ["RTTI:roadworks","RTTI:lane-closures","RTTI:road-closures"].map(key =>
      '<a class="button" href="#type/' + en(key) + '">' + escape(typeIndex.get(key).label) + '</a>').join("") + '</p>' +
    '<div class="block"><div class="select-row table-filter">' + field("dictionaryQuery","Search","",{type:"search",placeholder:"Data type, definition or identifier"}) +
    select("dictionaryScheme","ITS scheme",sorted(types.map(type => type.scheme)),"","All schemes") +
    select("linked","Practice links",[["yes","With links"],["no","Without links"]],"","All data types") +
    '</div><div id="dictionary-list"></div></div><p class="small">Legal items without a dictionary identifier (' +
    legal.filter(row => !row.key).length + ' scope rows) are available in the workbook’s Legal context tab.</p></div>';
  const list = document.getElementById("dictionary-list");
  const [queryInput,schemeInput,linksInput] = all(".table-filter input, .table-filter select",main);
  const update = () => {
    const matches = types.filter(t => {
      const n = linksForType(t.key).length;
      return (!schemeInput.value || schemeInput.value === t.scheme) &&
        (linksInput.value === "" || (linksInput.value === "yes" ? n > 0 : n === 0)) &&
        contains([t.label,t.id,t.definition,t.scheme].join(" "),queryInput.value.trim());
    });
    list.innerHTML = '<p class="small" aria-live="polite">' + count(matches.length,"data type") + '</p>' +
      (matches.length ? '<div class="table-wrap"><table class="table"><thead><tr><th>Data type</th><th>Category</th><th>Linked practices</th></tr></thead><tbody>' +
        matches.map(t => '<tr><td>' + typeLink(t.key) + '</td><td>' + escape(t.category) +
          '</td><td>' + linksForType(t.key).length + '</td></tr>').join("") + '</tbody></table></div>' :
        empty("No data types match", "Try a different search or ITS scheme."));
  };
  queryInput.oninput = update;
  schemeInput.onchange = linksInput.onchange = update;
  update();
}

function showType(key) {
  const type = typeIndex.get(key);
  if (!type) return showMissing("Data type");
  const mappings = legal.filter(row => row.key === key);
  const links = linksForType(key);
  const relatedStandards = new Map();
  for (const link of links) {
    for (const standard of getStandardLinks(link.practice)) {
      const examples = relatedStandards.get(standard.standard) || [];
      examples.push(standard);
      relatedStandards.set(standard.standard,examples);
    }
  }
  main.innerHTML = '<div class="wrap page">' + guideReturn(key) + '<a class="text-link back" href="#dictionary">Back to dictionary</a>' +
    header(type.label,type.definition,'<div class="actions">' + connectionLink("type",key,"View connections","button") +
      external(type.url,"Open dictionary source") + '</div>') +
    '<div class="meta">' + pill(type.scheme) + pill(type.category,"neutral") +
    '<span class="small">' + escape(type.id) + '</span></div><div class="detail-grid"><div class="stack">' +
    block("Legal reference and scope", '<p class="notice">Source mapping checked on 4 September 2026. Consult the linked legal text for current applicability. Geographic scopes and dates depend on the legal basis.</p>' +
      '<ul class="items">' + mappings.map(m => '<li><strong>' + escape(m.item) + '</strong> ' + pill(m.basis,"neutral") +
        '<small class="muted">' + escape([m.regulation,m.article,m.reference].filter(Boolean).join(" · ")) + '</small>' +
        '<p>' + escape(m.geoscope) + '</p>' +
        (m.newDate || m.existingDate || m.drDate ? facts([["New / updated",m.newDate],["Existing",m.existingDate],["DR date",m.drDate]].filter(([,v]) => v)) : '') +
        '<p class="small">' + escape(m.obligation) + '</p>' + (m.note ? '<p class="small muted">' + escape(m.note) + '</p>' : '') +
        '<p class="small">' + external(m.url,"EUR-Lex source") + '</p></li>').join("") + '</ul>') + '</div><aside class="stack">' +
    block("Linked practices",links.length ? '<ul class="items">' + links.map(l => '<li>' + practiceLink(l.practice) + ' ' +
      pill(l.confidence,l.confidence === "Candidate" ? "amber" : "") + '<small class="muted">' + escape(l.rationale) + '</small></li>').join("") +
      '</ul><a class="text-link" href="' + escape(params("catalogue",{type:key})) + '">Filter the catalogue</a>' :
      paragraph("There are no linked practices in this collection.")) +
    (relatedStandards.size ? block("Standards in linked practices", '<ul class="items">' +
      [...relatedStandards].map(([id,examples]) => '<li>' + standardLink(id) +
        examples.map(example => '<small class="muted">' + escape(example.use) + ' · ' +
          practiceLink(example.practice) + '</small>').join("") + '</li>').join("") +
      '</ul><p class="small">These relationships come through the cases. Check the standard’s scope for this specific data type.</p>') : '') +
    '</aside></div></div>';
}

function showEditor(id) {
  const existing = id ? getPractice(id) : null;
  if (id && !existing) return showMissing("Practice");
  const p = existing || {stage:"Unknown",status:"Draft"};
  const labelsForPractice = Object.fromEntries(schema.Practices.map((key,i) => [key,labels.Practices[i]]));
  const choice = name => select(name,labelsForPractice[name],vocab[name],p[name],"Select",true);
  const primary = field("title","Title",p.title,{required:true,maxlength:150}) +
    choice("theme") + choice("process") + field("country","Country",p.country,{required:true,maxlength:65,placeholder:"Enter the NAP country if linking a profile"}) +
    select("nap","Source NAP",data.profiles.map(n => [n.id,n.country+" · "+n.name]),p.nap,"No NAP linked") +
    choice("scope") + field("coverage","Practical coverage",p.coverage) + choice("audience") +
    choice("audienceStage") + choice("stage") + choice("status");
  const narrative = ["summary","challenge","approach","result","lesson","standards","source","followup"].map(key =>
    '<div ' + (key === "summary" ? 'class="full"' : '') + '>' +
    field(key,labelsForPractice[key],p[key],{multiline:true,required:key==="summary",maxlength:key==="summary"?500:4000}) + '</div>').join("");
  main.innerHTML = '<div class="wrap page"><a class="text-link back" href="' + (id ? "#practice/" + en(id) : "#catalogue") + '">Cancel</a>' +
    header(id ? "Edit practice" : "Add a practice", "Capture enough detail to discuss the case. Leave fields blank if the source cannot yet support them.") +
    '<form class="stack wide-form" id="practice-form">' + block("Classification",'<div class="form-grid">' + primary + '</div>') +
    block("Practice and evidence",'<div class="form-grid">' + narrative + field("url","Further reading URL",p.url,{type:"url"}) + '</div>') +
    block("Link data types",'<p class="small">Choose a dictionary entry, record the link strength and explain the connection.</p><div id="new-data-links" class="editor-rel"></div><button type="button" class="button" id="add-data-link">Add data type link</button>') +
    block("Link data standards",'<p class="small">Choose a standard from the NTM catalogue and record how the practice relates to it.</p><div id="new-standard-links" class="editor-rel"></div><button type="button" class="button" id="add-standard-link">Add standard link</button>') +
    block("Connect other practices",'<p class="small">Add a relationship from this practice to another practice. Incoming connections are edited from their source.</p><div id="new-relations" class="editor-rel"></div><button type="button" class="button" id="add-relation">Add practice connection</button>') +
    '<div class="actions"><button type="submit" class="button primary">Save practice</button><a class="button" href="' +
    (id ? "#practice/" + en(id) : "#catalogue") + '">Cancel</a></div></form></div>';
  const typeChoices = types.toSorted((a,b) => typeLabel(a).localeCompare(typeLabel(b))).map(t => [t.key,typeLabel(t)]);
  const practiceChoices = data.practices.filter(item => item.id !== id).map(item => [item.id,item.title]);
  const editors = {
    type:{area:"new-data-links",first:["type","Data type",typeChoices],second:["confidence","Link strength",vocab.confidence]},
    standard:{area:"new-standard-links",first:["standard","Data standard",standards.map(t => [t.id,t.name])],second:["use","Use in practice",vocab.use]},
    practice:{area:"new-relations",first:["target","Related practice",practiceChoices],second:["kind","Relationship",vocab.kind]}
  };
  function editableRow(kind, row = {}) {
    const editor = editors[kind];
    const parent = document.getElementById(editor.area);
    const div = document.createElement("div");
    div.className = "edit-row";
    div.innerHTML = [editor.first,editor.second].map(([key,label,values]) =>
      select(key,label,values,row[key],"Select",true)).join("") +
      field("rationale","Why linked",row.rationale,{required:true,maxlength:500}) +
      '<button class="button danger" type="button">Remove</button>';
    div.querySelector("button").onclick = () => div.remove();
    parent.append(div);
  }
  if (id) {
    getLinks(id).forEach(l => editableRow("type",l));
    getStandardLinks(id).forEach(l => editableRow("standard",l));
    data.relations.filter(r => r.source === id).forEach(r => editableRow("practice",r));
  }
  document.getElementById("add-data-link").onclick = () => editableRow("type");
  document.getElementById("add-standard-link").onclick = () => editableRow("standard");
  document.getElementById("add-relation").onclick = () => editableRow("practice");
  const form = document.getElementById("practice-form");
  form.querySelector('[name="nap"]').onchange = event => {
    const profile = getProfile(event.target.value);
    if (profile) form.querySelector('[name="country"]').value = profile.country;
  };
  form.onsubmit = event => {
    event.preventDefault();
    const record = Object.fromEntries(schema.Practices.map(key => [key,form.elements.namedItem(key)?.value.trim() || ""]));
    record.id = id || "BP-W-" + crypto.getRandomValues(new Uint32Array(2)).join("-");
    const readRows = area => all(area + " .edit-row",form).map(div =>
      Object.fromEntries(all("input,select",div).map(el => [el.name,el.value.trim()])));
    const next = {
      ...data,
      practices: id ? data.practices.map(item => item.id === id ? record : item) : [record,...data.practices],
      links: data.links.filter(l => l.practice !== record.id).concat(readRows("#new-data-links").map(l => ({practice:record.id,...l}))),
      standardLinks: data.standardLinks.filter(l => l.practice !== record.id).concat(readRows("#new-standard-links").map(l => ({practice:record.id,...l}))),
      relations: data.relations.filter(l => l.source !== record.id).concat(readRows("#new-relations").map(l => ({source:record.id,...l})))
    };
    try {
      persist(next);
      Object.keys(filters).forEach(key => delete filters[key]);
      location.hash = "#practice/" + en(record.id);
      flash("Draft saved in this browser.");
    } catch (error) {
      flash(error.message,true);
    }
  };
}

function showWorkspace() {
  const catalogueControl = workshopActive ?
    '<button class="button" type="button" id="toggle-workshop">Show repository catalogue</button>' :
    '<button class="button" type="button" id="toggle-workshop">Open saved browser copy</button>';
  main.innerHTML = '<div class="wrap page">' + header("Workshop data","Use your browser’s copy for the session. Export a file afterward to keep or share the changes.") +
    '<div class="stack">' + block("Active catalogue", '<p>' +
      (workshopActive ? 'Workshop copy saved in this browser.' : 'Catalogue built from the repository.') +
      '</p><div class="actions">' + catalogueControl + '</div>') + block("Exchange data with Excel", '<p>Import the workshop workbook after editing its input tabs in Excel. The toolkit reads Practices, Practice - Data type, Practice - Practice, NAP profiles and Practice - Standard together. Keep the table headings and IDs intact.</p>' +
      '<p>Export an Excel copy of the current data or a JSON backup. Importing either format replaces this browser’s editable collection after confirmation.</p><div class="dataset-actions">' +
      '<button class="button primary" id="export-xlsx">Export Excel</button><button class="button" id="export-json">Export backup JSON</button>' +
      '<button class="button" id="import-data">Import Excel or JSON</button><input id="import-file" class="file-picker" type="file" accept=".xlsx,.json"></div>') +
    block("NAP Level of Service maturity", '<p>Use a documented NAPCORE WG2 LoS assessment. Enter the overall assessment level, date and source. ' +
      'Unknown is used when there is no documented score in the collection. ' + external(maturityUrl,"NAPCORE WG2 maturity scale") + '</p>' +
      '<div class="dataset-actions"><a class="button" href="#nap-add">Add NAP profile</a></div><div class="table-wrap" style="margin-top:12px">' +
      '<table class="table"><thead><tr><th>NAP</th><th>Country</th><th>Maturity</th><th>Assessment date</th><th></th></tr></thead><tbody>' +
      data.profiles.map(n => '<tr><td>' + escape(n.name) + '</td><td>' + escape(n.country) + '</td><td>' + escape(n.maturity) +
        '</td><td>' + escape(n.date || "—") + '</td><td><a class="text-link" href="#nap/' + en(n.id) + '">Edit<span class="small"> ' +
        escape(n.id) + '</span></a></td></tr>').join("") + '</tbody></table></div>') +
    block("How to read the classifications", '<ul><li><strong>Audience stage</strong> helps the reader find a case for planning, implementation or sharing.</li>' +
      '<li><strong>Implementation stage</strong> describes how far the practice itself has progressed. <strong>Evidence status</strong> records the level of review and substantiation.</li>' +
      '<li><strong>Direct</strong> connects to a data item described in the case. <strong>Candidate</strong> calls for checking coverage or fit. <strong>Supporting</strong> identifies a dependency or useful input.</li></ul>') + '</div></div>';
  document.getElementById("toggle-workshop").onclick = () => {
    try {
      if (workshopActive) {
        sessionStorage.setItem(workshopKey,"0");
        data = seedRecords;
        workshopActive = false;
      } else {
        const saved = localStorage.getItem(storageKey);
        if (!saved) { flash("There is no saved browser copy."); return }
        const draft = validate(JSON.parse(saved));
        sessionStorage.setItem(workshopKey, "1");
        data = draft;
        workshopActive = true;
      }
      render();
    } catch (error) {
      flash(error.message,true);
    }
  };
  document.getElementById("export-json").onclick = () =>
    download("NAPCORE_WG31_workshop_backup.json",new Blob([JSON.stringify({version:2,...data},null,2)],{type:"application/json"}));
  document.getElementById("export-xlsx").onclick = () => {
    try { download("NAPCORE_WG31_workshop_export.xlsx",makeWorkbook()) }
    catch (error) { flash(error.message,true) }
  };
  const input = document.getElementById("import-file");
  document.getElementById("import-data").onclick = () => input.click();
  input.onchange = async () => {
    const file = input.files[0];
    if (!file) return;
    try {
      const incoming = validate(file.name.toLowerCase().endsWith(".xlsx") ?
        await readWorkbook(await file.arrayBuffer()) : JSON.parse(await file.text()));
      if (!confirm("Replace this browser’s collection with " + count(incoming.practices.length,"practice") + " from " + file.name + "?")) return;
      persist(incoming);
      Object.keys(filters).forEach(key => delete filters[key]);
      render();
      flash("Imported " + count(incoming.practices.length,"practice") + ".");
    } catch (error) { flash(error.message,true) }
    finally { input.value = "" }
  };
}

function showProfile(id) {
  const existing = id ? getProfile(id) : null;
  if (id && !existing) return showMissing("NAP profile");
  const n = existing || {maturity:"Unknown"};
  main.innerHTML = '<div class="wrap page"><a class="text-link back" href="#workspace">Back to workshop data</a>' +
    header(id ? "Edit NAP profile" : "Add a NAP profile","Use a dated NAPCORE WG2 Level of Service assessment to record maturity.") +
    '<form id="nap-form" class="stack wide-form">' + block("NAP and assessment",'<div class="form-grid">' +
      (id ? field("id","NAP ID",id).replace('<input','<input readonly') : field("id","NAP ID","",{required:true,maxlength:40,placeholder:"For example DK-NAP"})) +
      field("country","Country",n.country,{required:true,maxlength:65}) + field("name","NAP name",n.name,{required:true,maxlength:150}) +
      select("maturity","NAP LoS maturity",vocab.maturity,n.maturity,"Select",true) + field("date","Assessment date",n.date,{type:"date"}) +
      field("source","Assessment source",n.source,{placeholder:"Report, version, page or documented self-assessment"}) +
      field("url","Assessment URL",n.url,{type:"url"}) + '</div>') +
    '<div class="actions"><button class="button primary">Save NAP profile</button><a class="button" href="#workspace">Cancel</a></div></form></div>';
  const form = document.getElementById("nap-form");
  form.onsubmit = event => {
    event.preventDefault();
    const profile = Object.fromEntries(schema["NAP profiles"].map(key => [key,form.elements.namedItem(key).value.trim()]));
    const profiles = id ? data.profiles.map(row => row.id === id ? profile : row) : [...data.profiles,profile];
    const practices = id ? data.practices.map(p => p.nap === id ? {...p,country:profile.country} : p) : data.practices;
    try {
      persist({...data,profiles,practices});
      location.hash = "#workspace";
      flash("NAP profile saved in this browser.");
    } catch (error) { flash(error.message,true) }
  };
}

function download(name, blob) {
  const href = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = href;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(href),30000);
}

function showMissing(label) {
  main.innerHTML = '<div class="wrap page">' + empty(label + " unavailable","Return to the catalogue to select a record.") +
    '<p><a class="button" href="#practices">Practice catalogue</a></p></div>';
}

function render() {
  const [page,segment] = slug().split("/");
  document.body.dataset.view = page;
  document.getElementById("catalogue-mode").hidden = !workshopActive || ["home","guide","report","examples","about"].includes(page);
  const id = segment ? decodeURIComponent(segment) : undefined;
  // IDs are generated without slashes. Dictionary IDs can contain URL-safe punctuation.
  document.querySelector(".tool-menu").open = false;
  const navigation = {report:"guide",catalogue:"practices",practice:"practices",edit:"practices",add:"practices",type:"dictionary",standard:"standards",
    nap:"workspace","nap-add":"workspace"};
  for (const link of all("[data-nav]")) {
    const active = link.dataset.nav === (navigation[page] || page);
    link.classList.toggle("active",active);
    if (active) link.setAttribute("aria-current","page");
    else link.removeAttribute("aria-current");
  }
  const pages = {home:showHome,guide:showGuide,report:showReport,examples:showExamples,about:showAbout,practices:showCatalogue,catalogue:showCatalogue,practice:showPractice,add:showEditor,edit:showEditor,
    connections:showConnections,dictionary:showDictionary,type:showType,standards:showStandards,standard:showStandard,
    workspace:showWorkspace,nap:showProfile,"nap-add":showProfile};
  if (Object.hasOwn(pages,page)) pages[page](id);
  else showMissing("Page");
}

document.querySelector(".skip").addEventListener("click",event => {
  event.preventDefault();
  main.focus();
  main.scrollIntoView();
});

addEventListener("hashchange",() => {
  render();
  main.focus({preventScroll:true});
  window.scrollTo(0,0);
});
render();
