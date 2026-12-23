---
name: platform-release-check
description: Report what must, should and could be released for the next Vaadin platform release of a major.minor line (e.g. 25.1), with current and next versions per product. Use when asked "what do I need to release for platform 25.1", "release check 25.3", "which products need a release", or /platform-release-check <major.minor>.
argument-hint: <major.minor>
allowed-tools: Bash(gh api:*), Bash(gh pr view:*), Bash(node scripts/checkUnreleased.js:*)
---

# Platform release check

Input: a platform line `<major>.<minor>` (e.g. `25.1`). If missing, ask for it.

Output: one report for the **next** platform release of that line: each product in the line's `versions.json` as
**Required**, **Recommended**, **Optional**, **Bump only**, **Skip** or **Up to date**, with the pinned version, the
version to release and the reason.

The data comes from `scripts/checkUnreleased.js` in the platform repo (documented in `scripts/checkUnreleased.md`).
Know what it does and doesn't do (section 1) and don't redo its work by hand.

## 0. Setup

- Run from the root of this repository (vaadin/platform). Any branch works: the script reads `versions.json` and
  `pom.xml` of the requested line from GitHub. If the script or its doc differs from what's described here (new options, new statuses, new product mappings),
  trust the script and read `scripts/checkUnreleased.md`.
- `gh auth status` must show a login with access to the private vaadin repos. Use `gh api` for remote data.
- Platform branch for the line: `gh api repos/vaadin/platform/branches/<line> --jq .name`. If it doesn't exist the
  line is still on `main`: use `main` and confirm the script header says `Platform <line>` (it reads the line from
  `pom.xml`). If the header shows another line, stop and tell the user.

## 1. Run the script

```bash
node scripts/checkUnreleased.js <branch> --details --format json > <temp dir>/release-<line>.json
```

(`--local` instead reads an uncommitted `versions.json`/`pom.xml` from the working tree; use it only if the user asks.)

What the JSON gives:
- `platformVersion`: what `{{version}}` resolves to = the **newest released** platform tag of the line, or
  `<line>-SNAPSHOT` if the line has no release yet. It is NOT the next version.
- `products[]`: one row per repository+version (`name`, `entries` = versions.json keys, `repo`, `version` = pinned,
  `base` = tag compared from, `branch`, `unreleased`, `status`, `notes`, `commits[]` with first-line messages,
  oldest first).
- `skipped[]`: `released with platform` (vaadin-core etc.), `no version` (designer, spreadsheet),
  `no repository mapping` (a new versions.json key the script doesn't know yet: report it as a gap, check it by hand).

How the script works, and its limits:
- Grouping: all web components (`mode: lit`) → one `web-components` row; react components → `react-components`
  (repo is `vaadin/web-components` from 25.4); `flow-components` plus the Java `{{version}}` entries → one
  `flow-components` row pinned to `platformVersion`; `mpr-v7, mpr-v8` → one row; collaboration engine tries
  `collaboration-engine-internal` and `collaboration-kit`.
- Tags: tries the product's usual prefix (`v` for web-components, router, dev-mode-detector, usage-statistics) and
  the other form.
- Branch: `<major>.<minor>` of the **pinned** version if the repo has it, else the default branch. Then notes
  `no X.Y branch, using default branch B`, and if a newer line is already released, also
  `<tag> is released, B may have moved past X.Y`.
- `-SNAPSHOT` pin → status `MUST RELEASE`, compared from the newest tag on that line; note `never released on X.Y`
  if there is none.
- More than 250 commits → note `only the oldest N commits are listed`: the commit list is incomplete, so say so and
  look at the newest ones with `gh api "repos/<repo>/commits?sha=<branch>&per_page=50"`.
- `ERROR` → note holds the reason (tag missing, no access).
- It compares from the **pinned** tag only. It does **not** notice that a newer release already exists on the line
  (e.g. pinned 8.0.2 while 8.0.3 is tagged). Section 2 checks that.

## 2. Newer release already exists?

For every product with status `UNRELEASED` (and `up to date`, cheaply), list the tags of its line, using the same
prefix as `base`:

```bash
gh api --paginate "repos/<repo>/git/matching-refs/tags/<prefix><major>.<minor>." --jq '.[].ref'
```

If a final tag newer than the pinned one exists → **Bump only**: update `versions.json`, no release. Re-count from
that tag: `gh api "repos/<repo>/compare/<newTag>...<branch>" --jq '.ahead_by, (.commits[]|.commit.message|split("\n")[0])'`.
If commits remain after the newer tag, classify those (section 3) too.

The newest tag on the line is also the base for "Release as" (section 6).

## 3. Classify each commit

Use the first line of the message:

| Kind | Patterns | Counts as |
| --- | --- | --- |
| User-facing | `fix:`, `fix(...)`, `fix!:`, `feat:`, `perf:`, anything mentioning CVE/security | **real** |
| Runtime dependency bump | bumps of libraries shipped to users: Spring Boot, Jackson, atmosphere, react/react-router, ClassGraph, selenium (testbench), "update frontend dependencies to match Flow", Node/npm/pnpm defaults in Flow | **alignment** |
| Noise | `ci:`, `test:`, `docs:`, `build:`, `style:`, `chore: update package[-lock].json`, dependabot bumps of dev-only deps, spotless/format, license text, CLAUDE.md | **noise** |

If unsure, open the PR (`gh pr view <n> -R <repo>`) instead of guessing. A `feat:` on a maintenance line is unusual:
flag it.

## 4. Decide per product

Use the first rule that matches.

**Required**
1. `MUST RELEASE` (`-SNAPSHOT` pin): release before platform.
2. `flow-components` row: always released together with platform as the next platform version, whatever its
   commit count. (Components in `skipped` as `released with platform` go with it.)
3. `flow` with real commits (it usually drives a maintenance release).
4. **hilla**, if Flow breaks Hilla's plugin sources (section 5). Platform's `vaadin-maven-plugin` and
   `vaadin-gradle-plugin` unpack the `hilla-maven-plugin`/`hilla-gradle-plugin` **sources** and compile them against
   `${flow.version}`, so an API break fails the platform build.
5. **copilot**, if Flow or Hilla break APIs Copilot uses (section 5). Copilot is a prebuilt jar with `provided`
   Flow/Hilla deps, so a break shows only at runtime in dev mode (`NoSuchMethodError`), not in the build.
6. JS entries (`jsVersion` + `npmName`: router, dev-mode-detector, usage-statistics), if Flow's default
   `package.json` now asks for a different version (`scripts/versionConsistency.js` would fail). Usually a
   **Bump only**.

**Bump only**: a newer release already exists (section 2) and nothing real is left after it.

**Recommended**: real, non-breaking commits worth shipping (breaking-only → Optional, below). Also hilla when its alignment commits match what Flow bumped in this
release (atmosphere, Jackson, frontend deps), so Flow and Hilla don't ship mismatched versions.

**Optional**:
- only alignment commits (e.g. a Spring Boot bump platform already has). The current release still works.
- the only real commits are breaking (`fix!:`, `feat!:`, or the PR says "Breaking change"), e.g. web-components
  `fix!: remove custom elements from rendered markdown`. A behaviour change in a maintenance release is the release
  manager's call: list it as Optional, say what breaks, and mention it needs a release-note entry. If the product
  also has non-breaking real fixes, it stays Recommended; name the breaking commit in the reason.

**Skip**: only noise, or commits that don't belong to this line:
- notes say `using default branch` **and** `may have moved past`: the commits are on a newer line; don't count them
  (e.g. feature-pack whose main is already 25.4).
- default branch, no newer line, but only a `feat:` (e.g. a kit without maintenance branches): Skip for a
  maintenance release, mention the feature.

**Up to date**: `up to date` and no newer tag. List compactly.

**ERROR / no repository mapping**: list with the reason; don't guess.

## 5. Compatibility check (when Flow has unreleased commits)

```bash
gh api "repos/vaadin/flow/compare/<flow base>...<flow branch>" --jq '.files[] | select(.filename|test("flow-plugins/|flow-build-tools/src/main|flow-server/src/main/java/com/vaadin/flow/(internal|server/frontend|server/startup)|vaadin-dev-server/src/main|flow-client/package.json|flow-server/src/main/resources/.*/dependencies/")) | "\(.status) \(.filename) +\(.additions)/-\(.deletions)"'
```

Read the patches of the main-source files (`.files[].patch`) and look for:
- removed/renamed public or protected classes, methods or fields; changed signatures; new abstract methods; new
  interface methods without a default (`PluginAdapterBase`, `PluginAdapterBuild*`, Mojo/Task base classes): breaks
  the Hilla plugin → **hilla Required**
- the same in `internal`, dev-server or dev-tools APIs: may break Copilot → **copilot Required**, or at least run
  Copilot's ITs against the new Flow
- changes to the default `package.json` dependencies: check the JS entries (rule 6) and Hilla's frontend deps
- additive changes, private → package-private, constants, tests, `build.gradle`: compatible

If hilla is being released and copilot isn't, do the same on `vaadin/hilla` for the endpoint/engine API Copilot uses.

Always state the result, e.g. "No API breaks: GenerateNpmBOMMojo (private → package-private), FrontendTools
(constants), EncodeUtil (new methods)".

Alignment, one line: platform's `spring.boot.version`
(`gh api "repos/vaadin/platform/contents/pom.xml?ref=<branch>" -H "Accept: application/vnd.github.raw+json"`)
against the Spring Boot bumps in pending commits. Same for Jackson/atmosphere if Flow and Hilla bump them.

## 6. Versions

- **Current** = the pinned `version` from the JSON: what platform ships today. Never present it as the version to
  release.
- **Release as** = next patch after the **newest final tag on that line** (section 2), in the repo's tag style:
  `8.0.2` → `8.0.3`, `v25.1.15` → `25.1.16`. For `MUST RELEASE`: next pre-release after the newest tag
  (`25.5.0-alpha2` → `25.5.0-alpha3`), or `X.Y.0-alpha1`/the release manager's choice when `never released`.
  Name the pre-release stage as a suggestion; the release manager decides.
- **Next platform** = patch + 1 of `platformVersion`. If `platformVersion` is `X.Y-SNAPSHOT`, the next is the line's
  first/next pre-release: say so instead of inventing a number.
- `flow-components` Release as = next platform version.

## 7. Report

Answer in the conversation (no file unless asked):

```
## Platform <line>: next release <next>   (latest released: <platformVersion>)

### Required
| Product | Current | Release as | Why |
### Recommended
| Product | Current | Release as | Pending fixes |
### Optional
| Product | Current | Release as | Pending |
### Bump only (already released)
| Product | Pinned | Use |
### Skip
- product: reason (one line each)
### Up to date
comma-separated list
### Gaps
- ERROR rows, unmapped keys, truncated commit lists

### Compatibility
- Hilla plugins vs new Flow: OK / BREAKS (file, change)
- Copilot jar vs new Flow/Hilla: OK / RISK (file, change)
- Spring Boot / Jackson / atmosphere: ...

### To release
- [1] web-components 25.1.16 *
- [2] flow 25.1.21
- [3] hilla 25.1.13
- [4] flow-components 25.1.15 **
- [5] copilot 25.1.14 **
- [5] testbench 10.1.5
- [6] platform 25.1.15 **

[n] = release step; same number = can be released in parallel
\* optional
\** last release less than 3 days ago
```

"To release" is the last part of the report and stays this plain: one `- [n] <product> <version>` line per Required,
Recommended and Optional product, sorted by step. No other comments, no tables, no Skip/Bump-only products. The
sections above explain why.

Release steps (a product waits for everything it depends on). Number only the steps that have products, so the
numbers stay consecutive (1, 2, 3, …):
1. web-components, react-components (flow-components pins their versions)
2. flow
3. hilla (depends on flow)
4. flow-components (depends on flow and web-components)
5. everything that builds on flow/hilla/flow-components: copilot (uses flow, hilla and flow-components),
   testbench (UI unit testers use flow-components), mpr, quarkus, cdi, kits, collaboration-engine, feature-pack
6. platform (after `versions.json` on the platform branch is updated)

JS-only entries (router, dev-mode-detector, usage-statistics) go in step 1. If a product's own pom shows another
dependency between listed products, follow it and say so in the report.

Markers (both can apply: `* **`):
- ` *`: the product is Optional.
- ` **`: the product's newest release on the line (the tag "Release as" counts up from; for platform, `platformVersion`)
  was published less than 3 days (72 hours) before now. Date: `gh api repos/<repo>/releases/tags/<tag> --jq .published_at`;
  if there is no GitHub release, the tag's commit date `gh api repos/<repo>/commits/<tag> --jq .commit.committer.date`.
  Compare with the current UTC time (`date -u`).

After the list add a legend line for each marker that appears: `\* optional`, `\** last release less than 3 days ago`.

Leave out empty sections. Quote real commit titles (short) as reasons; don't list noise.

This skill only reports. Don't edit `versions.json`, start releases or open PRs; offer that at the end.
