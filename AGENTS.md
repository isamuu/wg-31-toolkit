# NAPCORE WG3.1 toolkit

- Run `npm run check` and `npm run build` from the repository root with Node.js 22 or later. The build has no package installation step.
- Edit the files in `src/` and `data/`. The standalone file in `dist/` is generated.
- Add a practice in a single JSON file under `data/practices/`. Keep its ID stable and name its file after that ID. Use the existing lookup IDs and document the reason for each link.
- The relationship map derives its paths from recorded links. Keep candidate links and evidence status explicit. Retain the source and version when updating a reference snapshot.
- Keep interview material and workshop exports in the ignored `local/` folder. Move a practice into the repository collection when its content and sources are cleared for that audience.
- Record meaningful workflow changes in the README or contribution guide. Use English for the toolkit UI and contributor documentation.
