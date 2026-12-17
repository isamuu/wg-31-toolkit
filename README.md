# NAPCORE WG3.1 Toolkit

A browsable collection of practices for collecting, standardising and sharing mobility data. The toolkit connects practices to ITS data types, legal references, NTM standards and related practices.

## Run locally

Use Node.js 22 or later. Run the following in the repository root.

```sh
npm run check
npm run build
```

Open `dist/index.html` in a browser. The generated HTML also works offline. GitHub Actions checks and builds changes to `main` and pull requests. Choose and configure the public hosting destination when the project owner is ready.

| Path | Role |
| --- | --- |
| `src/` | Toolkit UI, relationship map, Excel exchange and shared validation |
| `data/practices/` | One JSON record per practice, including its type, standard and practice links |
| `data/reference/` | Versioned dictionary, legal mapping and NTM catalogue snapshots |
| `data/nap-profiles.json` | NAP profiles and documented Level of Service assessments |
| `toolkit.config.json` | Set `githubRepository` to the confirmed GitHub owner and repository to enable the submission link |
| `AGENTS.md` | Build and contribution instructions for Codex |

The repository includes two fictional practice records. The workshop collection can be migrated locally using the procedure in the [handover](docs/handover.md).

## Reference sources

- The ITS vocabulary uses identifiers and source links from the pinned [NAPCORE dictionary snapshot](https://github.com/NAPCORE/its-data-dictionary/tree/e58b0fe50693baa06a13b5bba85bba5c710162f5). The upstream repository publishes the dictionary and its license.
- The legal context preserves the workshop mapping checked on 4 September 2026. Individual records link to EUR-Lex. Confirm findings against the cited source when reviewing legal applicability.
- The standards catalogue preserves the [NTM snapshot](https://ntm.ndw.nu/standaarden) captured on 15 December 2026. Each standard links to its NTM entry.
- Example imagery is illustrative. Confirm the toolkit's code and content licensing with the owning organisation before public release.

See the [contribution guide](CONTRIBUTING.md) to submit, edit or publish a practice.
