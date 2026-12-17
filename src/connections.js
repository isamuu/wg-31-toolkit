const connectionKinds = {
  practice: {label:"Practice", records:() => data.practices, id:p => p.id, title:p => p.title},
  type: {label:"ITS data type", records:() => types, id:t => t.key, title:t => typeLabel(t)},
  standard: {label:"Data standard", records:() => standards, id:s => s.id, title:s => s.name}
};

function connectionLink(kind, id, label, style = "text-link") {
  return '<a class="' + style + '" href="' + escape(params("connections",{kind,id})) + '">' + escape(label) + '</a>';
}

function connectionExplorer() {
  const viewChoices = Object.entries(connectionKinds).map(([key,kind]) => [key,kind.label]);
  return '<section class="block relationship-explorer" aria-labelledby="relationship-heading">' +
    '<div class="explorer-head"><div><h2 id="relationship-heading">Relationship map</h2>' +
    '<p class="section-copy">Choose a starting point. Select any linked item to follow its connections.</p></div>' +
    '<div class="explorer-controls">' + select("focusKind","Start from",viewChoices,"practice") +
    select("focusRecord","Item",[],"") + '</div></div>' +
    '<p class="visually-hidden" id="relationship-status" role="status"></p><div id="relationship-map"></div></section>';
}

function initializeConnectionExplorer() {
  const kindSelect = main.querySelector('[name="focusKind"]');
  const recordSelect = main.querySelector('[name="focusRecord"]');
  const query = routeParams();
  const requested = query.get("kind");
  kindSelect.value = Object.hasOwn(connectionKinds,requested) ? requested : "practice";
  kindSelect.remove(0);
  const setOptions = preferred => {
    const kind = connectionKinds[kindSelect.value];
    const records = kind.records().slice().sort((a,b) => kind.title(a).localeCompare(kind.title(b)));
    const ids = records.map(kind.id);
    const defaults = {practice:"BP-001",type:"RTTI:roadworks"};
    const fallback = defaults[kindSelect.value];
    recordSelect.replaceChildren(...records.map(row => new Option(kind.title(row),kind.id(row))));
    recordSelect.disabled = ids.length === 0;
    recordSelect.value = ids.includes(preferred) ? preferred : ids.includes(fallback) ? fallback : ids[0] || "";
  };
  const updateMap = writeHash => {
    const kind = kindSelect.value;
    const id = recordSelect.value;
    const target = document.getElementById("relationship-map");
    const focus = {practice:practiceConnections,type:typeConnections,standard:standardConnections}[kind](id);
    if (!focus) {
      target.innerHTML = empty("No records to show", "Add a practice or choose another starting point.");
      return;
    }
    const label = connectionKinds[kind].label;
    const detailHref = "#" + kind + "/" + en(id);
    target.innerHTML = '<div class="map-root"><div class="map-root-label">' + escape(label) + '</div>' +
      '<h3>' + escape(focus.title) + '</h3>' + (focus.subtitle ? '<p>' + escape(focus.subtitle) + '</p>' : '') +
      '<div class="meta">' + focus.tags.map(tag => pill(tag,"neutral")).join("") + '</div>' +
      '<a class="button" href="' + detailHref + '">Open ' + escape(label.toLowerCase()) + '</a></div>' +
      '<div class="map-branches" data-branches="' + focus.branches.length + '">' + focus.branches.join("") + '</div>' +
      '<p class="small map-note">' + escape(focus.note) + '</p>';
    document.getElementById("relationship-status").textContent = "Showing connections for " + focus.title + ".";
    if (writeHash) history.replaceState(null,"",params("connections",{kind,id}));
  };
  kindSelect.onchange = () => {setOptions();updateMap(true)};
  recordSelect.onchange = () => updateMap(true);
  setOptions(query.get("id"));
  updateMap(false);
}

function mapBranch(title, relationship, items, fallback) {
  return '<section class="map-branch"><div class="map-branch-body"><div class="map-edge">' + escape(relationship) +
    '</div><h3>' + escape(title) + ' <span class="map-total">' + items.length + '</span></h3>' +
    (items.length ? '<ul class="items map-items">' + items.join("") + '</ul>' :
      '<p class="small muted">' + escape(fallback) + '</p>') + '</div></section>';
}

function mapItem(title, status = "", details = "", extra = "") {
  return '<li><div class="map-item-title">' + title +
    (status ? pill(status,status === "Candidate" || status === "Potential link" ? "amber" : "neutral") : "") +
    '</div>' + (details ? '<small class="muted">' + escape(details) + '</small>' : '') + extra + '</li>';
}

function legalSummary(typeId) {
  const rows = legal.filter(row => row.key === typeId);
  const grouped = new Map();
  for (const row of rows) {
    const designation = [row.basis, row.reference || row.article].filter(Boolean).join(" · ");
    grouped.set(designation,(grouped.get(designation) || 0) + 1);
  }
  return {rows,grouped};
}

function legalDisclosure(typeId) {
  const {rows,grouped} = legalSummary(typeId);
  if (!rows.length) return "";
  return '<details class="map-legal"><summary>Legal context · ' + count(rows.length,"scope row") + '</summary>' +
    '<ul>' + [...grouped].map(([label,total]) => '<li>' + escape(label) + ' (' + total + ')</li>').join("") + '</ul>' +
    '<a class="text-link" href="#type/' + en(typeId) + '">View geographic scopes and dates</a></details>';
}

function practiceConnections(id) {
  const practice = getPractice(id);
  if (!practice) return null;
  const typeItems = getLinks(id).map(link => mapItem(
    connectionLink("type",link.type,typeLabel(typeIndex.get(link.type))),
    link.confidence,link.rationale,legalDisclosure(link.type)));
  const standardItems = getStandardLinks(id).map(link => mapItem(
    connectionLink("standard",link.standard,standardIndex.get(link.standard).name),link.use,link.rationale));
  const others = getRelations(id).map(link => {
    const {other,kind} = relatedPractice(link,id);
    return mapItem(connectionLink("practice",other,getPractice(other).title),kind,link.rationale);
  });
  const nap = getProfile(practice.nap);
  return {title:practice.title,subtitle:practice.summary,
    tags:[practice.theme,practice.country,practice.scope,practice.status,nap ? "NAP LoS: " + getMaturity(practice) : ""].filter(Boolean),
    branches:[
      mapBranch("ITS data types","Addresses",typeItems,"No dictionary entries are linked to this practice."),
      mapBranch("Data standards","Uses or considers",standardItems,"No NTM standards are linked to this practice."),
      mapBranch("Related practices","Connects to",others,"No relationships to other practices have been recorded.")
    ],
    note:"A candidate link needs review. The legal mapping belongs to the data type. Check geographic scope and applicability in the legal source."};
}

function practicePaths(links, connectionsFor, targetKey) {
  const grouped = new Map();
  for (const link of links) {
    for (const connected of connectionsFor(link.practice)) {
      const key = connected[targetKey];
      if (!grouped.has(key)) grouped.set(key,[]);
      grouped.get(key).push({practice:link.practice,incoming:link.confidence || link.use,outgoing:connected.confidence || connected.use});
    }
  }
  return grouped;
}

function sharedPracticeList(paths) {
  return '<ul class="map-paths">' + paths.map(path => '<li>Via ' +
    connectionLink("practice",path.practice,getPractice(path.practice).title) +
    ' <span class="muted">(' + escape(path.incoming + " / " + path.outgoing) + ')</span></li>').join("") + '</ul>';
}

function typeConnections(id) {
  const type = typeIndex.get(id);
  if (!type) return null;
  const links = linksForType(id);
  const linkedPractices = links.map(link => mapItem(
    connectionLink("practice",link.practice,getPractice(link.practice).title),link.confidence,link.rationale));
  const linkedStandards = [...practicePaths(links,getStandardLinks,"standard")].map(([key,paths]) => mapItem(
    connectionLink("standard",key,standardIndex.get(key).name),"","",sharedPracticeList(paths)));
  const {grouped} = legalSummary(id);
  const legalItems = [...grouped].map(([label,total]) => mapItem(escape(label),"",count(total,"scope row")));
  return {title:type.label,subtitle:type.definition,tags:[type.scheme,type.category],branches:[
    mapBranch("Linked practices","Addressed by",linkedPractices,"No practices are linked to this data type."),
    mapBranch("Legal context","Mapped to",legalItems,"No legal mapping is recorded for this entry."),
    mapBranch("Data standards","Through shared practices",linkedStandards,"No standards are linked through these practices.")
  ],note:"Connections through a practice show where both items appear in the same case. Check the standard’s scope for the particular data type."};
}

function standardConnections(id) {
  const standard = standardIndex.get(id);
  if (!standard) return null;
  const links = data.standardLinks.filter(link => link.standard === id);
  const linkedPractices = links.map(link => mapItem(
    connectionLink("practice",link.practice,getPractice(link.practice).title),link.use,link.rationale));
  const linkedTypes = [...practicePaths(links,getLinks,"type")].map(([key,paths]) => mapItem(
    connectionLink("type",key,typeLabel(typeIndex.get(key))),"","",sharedPracticeList(paths)));
  return {title:standard.name,subtitle:standard.summary,tags:standard.themes.split(" | ").filter(Boolean),branches:[
    mapBranch("Linked practices","Used or considered by",linkedPractices,"No practices are linked to this standard."),
    mapBranch("ITS data types","Through shared practices",linkedTypes,"No data types are linked through these practices.")
  ],note:"Connections through a practice show where both items appear in the same case. Open the NTM record to verify the specification."};
}

function allPracticeLinks() {
  const rows = data.practices.map(practice => {
    const id = practice.id;
    const compactLinks = items => items.length ? '<ul class="map-table-links"><li>' + items.join("</li><li>") + '</li></ul>' : "—";
    const typeLinks = getLinks(id).map(link => connectionLink("type",link.type,typeLabel(typeIndex.get(link.type))));
    const standards = getStandardLinks(id).map(link => connectionLink("standard",link.standard,standardIndex.get(link.standard).name));
    const related = getRelations(id).map(link => {
      const {other,kind} = relatedPractice(link,id);
      return connectionLink("practice",other,getPractice(other).title) + ' <span class="small">(' + escape(kind) + ')</span>';
    });
    return '<tr><th scope="row">' + connectionLink("practice",id,practice.title) + '<div class="small">' +
      escape(practice.theme) + '</div></th><td>' + compactLinks(typeLinks) + '</td><td>' +
      compactLinks(standards) + '</td><td>' + compactLinks(related) + '</td></tr>';
  });
  return '<details class="block map-inventory"><summary>All practices and their links</summary>' +
    '<div class="table-wrap"><table class="table map-table"><thead><tr><th scope="col">Practice / theme</th>' +
    '<th scope="col">ITS data types</th><th scope="col">Data standards</th><th scope="col">Related practices</th>' +
    '</tr></thead><tbody>' + rows.join("") + '</tbody></table></div></details>';
}
