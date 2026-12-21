import { mkdir, readFile, writeFile } from "node:fs/promises";
import { Script } from "node:vm";
import { assembleCatalogue, readJson, referenceData } from "./catalogue.mjs";

const check = process.argv.includes("--check");
const workshop = process.argv.includes("--workshop");
const refs = await referenceData();
const records = await assembleCatalogue(workshop ? "local/workshop" : "data",refs);
const config = await readJson("toolkit.config.json");
const slug = config.githubRepository;
if (typeof slug !== "string" || (slug && !/^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+$/.test(slug))) {
  throw new Error('githubRepository must use the GitHub owner/repository format or be empty.');
}
const sourceFiles = ["index.html","relationships.css","validate.mjs","xlsx.js","connections.js","guide.js","app.js"];
const [template,css,validation,...application] = await Promise.all(sourceFiles.map(name => readFile("src/" + name,"utf8")));
const script = [validation.replace("export function validateCatalogue", "function validateCatalogue"),...application].join("\n");
new Script(script,{filename:"toolkit.js"});
const guideCSS = await readFile("src/guide.css","utf8");
const scene = await readFile("src/roadscape.svg","utf8");
const images = (await readFile("src/practice-images.webp")).toString("base64");
const seed = JSON.stringify({...refs,...records,workshop}).replaceAll("<","\\u003c");
const submit = slug && !workshop ? '<a class="button" rel="noopener noreferrer" target="_blank" href="https://github.com/' +
  slug + '/issues/new?template=best-practice.yml">Submit a practice</a>' : "";
const html = template.replace("__SUBMISSION_LINK__",submit).replace("__RELATIONSHIP_CSS__",css)
  .replace("__GUIDE_CSS__",() => guideCSS).replace("__SCENE__",() => scene)
  .replace("__IMAGES__","data:image/webp;base64," + images).replace("__SEED__",() => seed).replace("__APP__",() => script);
const output = workshop ? "dist-workshop" : "dist";
if (!check) {
  await mkdir(output,{recursive:true});
  await writeFile(output + "/index.html",html,"utf8");
}
console.log((check ? "Verified" : "Built " + output + " with") + " " + records.practices.length + " practices, " +
  records.links.length + " data type links and " + records.standardLinks.length + " standard links.");
