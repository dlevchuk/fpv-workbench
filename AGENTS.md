# FPV Workbench contribution workflow

- Read `CONTRIBUTING.md` before changing the repository.
- Work on a focused feature/fix/chore branch. Never commit or push directly to `main`.
- Inspect the current working tree first. Do not overwrite unrelated changes.
- Add or update meaningful unit tests for changed parsing, validation, calculation or persistence behavior. UI flow changes should update the Playwright smoke tests when they affect a covered scenario.
- Run `npm run check` before opening a PR. Run `npm run test:e2e` for application, dependency, CI or browser-test changes; report checks not run and their reason.
- Open a pull request against `main` with a concrete behavior description and validation results. Use a body file with `gh pr create --body-file` for multiline descriptions.
- Inspect the PR's GitHub Actions result and fix failures caused by the change. Do not claim success from local checks alone.
- Leave the PR open for review. Do not merge or enable auto-merge unless the user explicitly requests it.
- Preserve local-first behavior: no automatic location requests, uploads of user CLI data, or demo writes to personal storage. Never include real cabinet exports, logs, saved locations or secrets in test artifacts.
