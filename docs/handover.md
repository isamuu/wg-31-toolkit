# Repository handover

The repository starts with the workshop toolkit's UI and relationship map, versioned reference data and two fictional practices. Confirm the official repository owner and who maintains the practice collection. The suggested name is `wg31-toolkit` under the NAPCORE organisation.

## Create and connect the repository

1. Ask a NAPCORE GitHub owner to create an empty repository and grant you the appropriate access. Begin with a private repository if the team wants to review the setup before public release.
2. Extract the starter directory. Set `githubRepository` in `toolkit.config.json` to the confirmed owner and repository and run `npm run check` and `npm run build`.
3. Initialise Git and push the starter, using the confirmed repository URL. Leave the GitHub repository empty when creating it so it can accept the initial commit.

```sh
git init -b main
git add .
git commit -m "Initialize WG3.1 toolkit"
git remote add origin https://github.com/OWNER/REPOSITORY.git
git push -u origin main
```

4. In Codex desktop, open the repository's local checkout. For Codex Cloud, connect GitHub, create an environment for the repository from desktop or web, and use that environment for subsequent tasks. The repository has `AGENTS.md` with its commands and conventions. [Codex Cloud environments](https://learn.chatgpt.com/docs/environments/cloud-environments)
5. Decide where to publish the built toolkit and which case records to publish. The private workshop deployment remains available for workshop use.

## Migrate the workshop collection locally

Use the latest workshop HTML to recover its starting collection. To recover changes saved in a browser, first export **Workshop data → Export backup JSON** from that browser.

```sh
npm run import:workshop -- /path/to/old-toolkit.html
npm run build:workshop
```

Open `dist-workshop/index.html`. The converted content lives in the Git-ignored `local/workshop/` directory. When approving a case, copy its JSON file to `data/practices/` and review any linked case or NAP profile for inclusion. Use `npm run check` to find links to records that still need to be added. If a browser draft relates to a different workshop collection, use the **Workshop data** controls to choose the appropriate starting collection.

## Continue in Codex

> Read AGENTS.md, README.md and docs/handover.md. Run npm run check and npm run build. I will provide the workshop feedback. Convert it into a prioritised list and work on the first agreed change in a separate branch. Keep the practice files, data type IDs and relationship paths compatible.
