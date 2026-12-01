# GitHub Actions (optional)

The workflow definitions in this folder are ready to be enabled:

- `ci.yml` — unit/DOM tests, `web-ext lint`, build and artifact upload;
- `release.yml` — build and attach the ZIP/XPI/checksums to a `v*` release.

Copy them to `.github/workflows/` when the GitHub credential used to push has
the `workflow` scope:

```bash
mkdir -p .github/workflows
cp docs/ci/*.yml .github/workflows/
git add .github/workflows
git commit -m "ci: enable GitHub Actions"
git push
```

The repository content and the extension do not depend on CI.
