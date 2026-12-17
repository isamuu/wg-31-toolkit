import { mkdir, mkdtemp, readFile, rename, rm, writeFile } from "node:fs/promises";
import { editableTables, referenceData } from "./catalogue.mjs";
import { validateCatalogue } from "../src/validate.mjs";

const path = process.argv[2];
if (!path) throw new Error("Provide the original toolkit HTML or a Workshop data JSON backup.");
const source = await readFile(path,"utf8");
const embedded = source.match(/<script id="seed-data" type="application\/json">([\s\S]*?)<\/script>/);
const catalogue = JSON.parse(embedded ? embedded[1] : source);
const refs = await referenceData();
const records = validateCatalogue({standardLinks:[],...catalogue},{...refs,editableTables});

await mkdir("local",{recursive:true});
const temp = await mkdtemp("local/migration-");
try {
  await mkdir(temp + "/practices");
  const save = (path,value) => writeFile(temp + "/" + path, JSON.stringify(value,null,2) + "\n","utf8");
  await save("nap-profiles.json",records.profiles);
  for (const practice of records.practices) {
    const dataTypes = records.links.filter(link => link.practice === practice.id).map(({practice,...link}) => link);
    const standards = records.standardLinks.filter(link => link.practice === practice.id).map(({practice,...link}) => link);
    const relatedPractices = records.relations.filter(link => link.source === practice.id).map(({source,...link}) => link);
    await save("practices/" + practice.id + ".json",{practice,dataTypes,standards,relatedPractices});
  }
  try {
    await rename(temp,"local/workshop");
  } catch (error) {
    if (error.code === "EEXIST" || error.code === "ENOTEMPTY") {
      throw new Error("local/workshop already exists. Move it before importing another copy.");
    }
    throw error;
  }
} finally {
  await rm(temp,{recursive:true,force:true});
}
console.log("Imported " + records.practices.length + " practices to the Git-ignored local/workshop folder.");
