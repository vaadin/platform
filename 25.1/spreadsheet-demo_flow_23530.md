issue: https://github.com/vaadin/flow/issues/23530
repo: vaadin/flow
title: PiT 25.1: pnpm install fails with ERR_PNPM_LOCKFILE_CONFIG_MISMATCH after version bump from 25.0 to 25.1
labels: bug

---

### Description of the bug

When migrating `spreadsheet-demo` from Vaadin 25.0.5 to 25.1.0-alpha6, the dev-mode bundle build fails because pnpm install exits with `ERR_PNPM_LOCKFILE_CONFIG_MISMATCH`:

```
ERR_PNPM_LOCKFILE_CONFIG_MISMATCH  Cannot proceed with the frozen installation.
The current "overrides" configuration doesn't match the value found in the lockfile

Update your lockfile using "pnpm install --no-frozen-lockfile"
```

The server starts (Jetty reports `Started ServerConnector`) but the first request triggers pnpm install which fails because the lockfile generated with 25.0.5 doesn't match the overrides in the 25.1.0-alpha6 `package.json`.

This is a regression — the starter passes with 25.0.5 (stable) but fails after bumping to 25.1.0-alpha6 (target).

Note: reproduces consistently on Linux (GitHub Actions, ubuntu-22.04) but not on macOS. Both environments use Node 24.13.0 (from `~/.vaadin`) with npm 11.6.2. The pnpm version is resolved dynamically via `npx pnpm` — the exact version may differ between CI and local.

### Expected behavior

After bumping Vaadin version, Flow's dev-mode should handle the lockfile mismatch automatically (e.g., by running `pnpm install --no-frozen-lockfile` or regenerating the lockfile).

### Minimal reproducible example

```bash
git clone git@github.com:vaadin/spreadsheet-demo.git
cd spreadsheet-demo

# 1. Run with 25.0.5 first (generates pnpm lockfile)
mvn -ntp -B
# wait for "Started ServerConnector", open http://localhost:8080, then stop the server

# 2. Bump to 25.1.0-alpha6
perl -pi -e 's|(\s*<vaadin.version>)[^\s]+(<\/vaadin.version>)|${1}25.1.0-alpha6${2}|g' pom.xml

# 3. Run again — fails with ERR_PNPM_LOCKFILE_CONFIG_MISMATCH
mvn -ntp -B
# wait for "Started ServerConnector", open http://localhost:8080
# First request triggers pnpm install which fails
```

### Versions

- Vaadin / Flow version: 25.1.0-alpha6 (flow 25.1.0-alpha7)
- Passes with: 25.0.5
- Node: 24.13.0 (from `~/.vaadin`), npm: 11.6.2, pnpm: via `npx pnpm`
- OS: Linux (ubuntu-22.04) — does not reproduce on macOS
