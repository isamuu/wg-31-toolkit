import { readFile, readdir } from "node:fs/promises";
import { validateCatalogue } from "../src/validate.mjs";

export const editableTables = {
  Practices:"practices", "Practice - Data type":"links", "Practice - Practice":"relations",
  "NAP profiles":"profiles", "Practice - Standard":"standardLinks"
};

export async function readJson(path) {
  return JSON.parse(await readFile(path,"utf8"));
}

export async function referenceData() {
  const sources = ["its-data-dictionary", "legal-mapping", "ntm-standards", "configuration"];
  const values = await Promise.all(sources.map(name => readJson("data/reference/" + name + ".json")));
  return Object.assign({},...values);
}

export async function assembleCatalogue(contentRoot, refs) {
  const names = (await readdir(contentRoot + "/practices")).filter(name => name.endsWith(".json")).sort();
  const result = {
    practices:[], links:[], standardLinks:[], relations:[],
    profiles:await readJson(contentRoot + "/nap-profiles.json")
  };
  for (const name of names) {
    const {practice,dataTypes,standards,relatedPractices} = await readJson(contentRoot + "/practices/" + name);
    if (!practice || name !== practice.id + ".json" ||
      ![dataTypes,standards,relatedPractices].every(Array.isArray)) {
      throw new Error(name + " must match the practice ID and contain all three link arrays.");
    }
    const id = practice.id;
    result.practices.push(practice);
    result.links.push(...dataTypes.map(link => ({...link,practice:id})));
    result.standardLinks.push(...standards.map(link => ({...link,practice:id})));
    result.relations.push(...relatedPractices.map(link => ({...link,source:id})));
  }
  return validateCatalogue(result,{...refs,editableTables});
}
