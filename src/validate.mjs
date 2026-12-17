export function validateCatalogue(candidate, {editableTables,schema,vocab,types,standards}) {
  const typeIndex = new Map(types.map(type => [type.key,type]));
  const standardIndex = new Map(standards.map(standard => [standard.id,standard]));
  if (!candidate) throw new Error("Open a workshop workbook or toolkit backup.");
  const prepared = {};
  for (const [table, name] of Object.entries(editableTables)) {
    if (!Array.isArray(candidate[name])) throw new Error("Missing table " + table + ".");
    prepared[name] = candidate[name];
    for (const row of prepared[name]) {
      if (!row || schema[table].some(field => typeof row[field] !== "string")) {
        throw new Error("A row in " + table + " has missing or invalid fields.");
      }
    }
  }
  const unique = (rows, key, label) => {
    const keys = rows.map(key);
    if (new Set(keys).size !== keys.length) throw new Error("Duplicate " + label + ".");
    return new Set(keys);
  };
  const practiceIds = unique(candidate.practices, row => row.id, "practice ID");
  const profileIds = unique(candidate.profiles, row => row.id, "NAP ID");
  const choices = (row, fields) => fields.every(key => vocab[key].includes(row[key]));
  for (const row of candidate.profiles) {
    if (!(/^[A-Za-z0-9_-]+$/.test(row.id) && row.name && row.country && choices(row, ["maturity"]))) throw new Error("Incomplete NAP profile.");
    if (row.maturity !== "Unknown" && !(row.date && row.source)) throw new Error("Enter an assessment date and source for " + row.id + ".");
  }
  for (const row of candidate.practices) {
    const matchingNap = candidate.profiles.find(profile => profile.id === row.nap);
    if (!(/^[A-Za-z0-9_-]+$/.test(row.id) && row.title.trim() && row.country.trim() && row.summary.trim() &&
        choices(row, ["theme","process","scope","audience","audienceStage","stage","status"]))) {
      throw new Error("A practice has missing or invalid required fields (" + row.id + ").");
    }
    if (row.nap && (!profileIds.has(row.nap) || matchingNap.country !== row.country)) {
      throw new Error("Check the NAP ID and country on " + row.id + ".");
    }
    if (row.status === "Validated practice" && !row.source.trim()) throw new Error("A validated practice needs evidence (" + row.id + ").");
  }
  unique(candidate.links, row => JSON.stringify([row.practice,row.type]), "practice–data type link");
  for (const row of candidate.links) {
    if (!(practiceIds.has(row.practice) && typeIndex.has(row.type) && choices(row, ["confidence"]) && row.rationale.trim())) {
      throw new Error("Invalid or incomplete practice–data type link (" + row.practice + ").");
    }
  }
  unique(candidate.standardLinks, row => JSON.stringify([row.practice,row.standard]), "practice–standard link");
  for (const row of candidate.standardLinks) {
    if (!(practiceIds.has(row.practice) && standardIndex.has(row.standard) && choices(row, ["use"]) && row.rationale.trim())) {
      throw new Error("Invalid or incomplete practice–standard link (" + row.practice + ").");
    }
  }
  unique(candidate.relations, row => JSON.stringify([row.source,row.target,row.kind]), "practice connection");
  for (const row of candidate.relations) {
    if (!(practiceIds.has(row.source) && practiceIds.has(row.target) && row.source !== row.target &&
        choices(row, ["kind"]) && row.rationale.trim())) throw new Error("Invalid or incomplete practice connection (" + row.source + ").");
  }
  return prepared;
}
