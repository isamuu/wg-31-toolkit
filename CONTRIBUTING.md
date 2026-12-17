# Contribute a practice

## Submit a proposal

Open the **Propose a best practice** issue form on GitHub. Include the challenge, approach, outcome, scope and shareable sources. Add the precise dictionary identifiers and standards when known. A maintainer can turn the issue into a case file for the toolkit.

You can also use **Add workshop draft** in the toolkit and **Download case JSON** on the saved practice. Add that JSON file to a pull request, or paste its contents into the proposal issue if someone else will prepare the pull request. The browser draft stays on your device.

## Edit the repository collection

1. Copy a sample file in `data/practices/` or download a case from the toolkit. Use the same ID in the filename and inside the practice. Keep the ID unchanged when editing an existing case.
2. Use the reference catalogues for ITS keys and NTM standard IDs. Record the strength of the link and why it applies. For a practice relationship, use the other practice's ID.
3. Run `npm run check` and `npm run build`. Open the practice and its connection map from the build. Open a pull request with any relevant issue number and your test result.

Each file contains `practice`, `dataTypes`, `standards` and `relatedPractices`. An unused link list is an empty array. A relationship has a source implied by its file and an explicit `target`. This repo's build checks required fields, IDs and cross-record links.

## Review and publish

A maintainer merges the case record into `main` when it is ready to enter the toolkit. Run the build from that branch and publish the resulting HTML to the chosen host. An issue is the submission and discussion record.

Once maintainers are appointed, a GitHub repository administrator can require pull requests on `main` and, when needed, require an approving review. Set the verified GitHub user or team as the code owner for `/data/practices/` and enable required code-owner reviews if approval must come from that maintainer. See [GitHub's branch protection documentation](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches) for plan and permissions details.
