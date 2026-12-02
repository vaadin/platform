issue: https://github.com/vaadin/flow/issues/25416
repo: vaadin/flow
title: "PiT 25.3: applications cannot keep their own TypeScript version, so typescript-eslint stops installing"
labels: bug

---

### Description of the bug

Since vaadin/flow#25169 the default dependencies pin `typescript` to `7.0.2`, and `TaskUpdatePackages` writes that into the application package.json. An application that declares another version does not keep it: the javadoc of `collectPinnedNpmVersions` states it, and I read it as intentional.

> A version the user changed in package.json does not replace the one the versions files declare; it only produces a warning when the user pinned an older version than Vaadin ships.

Overrides are not an escape either:

> This is not about what package.json currently pins through overrides: those are read separately and are replaced by what this returns.

The effect is that any application using `@typescript-eslint` cannot install its dependencies any more:

```
npm error code ERESOLVE
npm error Found: typescript@7.0.2
npm error   dev typescript@"7.0.2" from the root project
npm error Could not resolve dependency:
npm error peer typescript@">=4.8.4 <6.1.0" from @typescript-eslint/parser@8.68.0
```

There is no version to upgrade to. `@typescript-eslint` 8.69.0, the latest, and its canary still declare the same peer range, so the project cannot solve this on its own side.

The same pin also breaks applications whose own build tooling uses the TypeScript compiler API, because TypeScript 7 no longer exports it from the package entry point. That half is vaadin/start#3727.

### Expected behavior

I would expect one of these, but the choice is yours:

- Flow depends on the TypeScript it needs under a name of its own, and leaves the `typescript` specifier of the application alone.
- Or an application can pin `typescript` and have that respected, with the warning that already exists.

Hilla took the first route in vaadin/hilla#6021 and it seems to work well. Their reasoning was that in an application the `typescript` specifier belongs to the application, so they import and depend on the compiler API by a name they own:

```json
"@typescript/native":      "npm:typescript@7.0.2",
"@typescript/typescript6": "6.0.2"
```

Their published packages already do this, for instance `@vaadin/hilla-file-router@25.3.0-alpha10` depends on `@typescript/typescript6`. As I understand it, an application using Hilla is therefore unaffected regardless of which TypeScript the application itself pins.

### Minimal reproducible example

```bash
git clone git@github.com:vaadin/start.git
cd start
grep '"typescript"' package.json          # the repo pins 6.0.3
perl -pi -e 's|(\s*<vaadin.version>)[^\s]+(</vaadin.version>)|${1}25.3.0-alpha9${2}|g' pom.xml
mvn -ntp -B -Dserver.port=8080
grep '"typescript"' package.json          # Flow rewrote it to 7.0.2
```

The npm install run by `TaskUpdatePackages` then fails with the ERESOLVE above.

### Versions

- Vaadin / Flow version: 25.3.0-alpha9 and 25.3-SNAPSHOT
- Last working version: Flow 25.3.0-alpha7, which pins typescript 6.0.3
- Introduced by: vaadin/flow#25169, commit 9b627a7d, 2026-08-11, "chore: Update to TypeScript 7"
- Not affected: 25.2.x, where Flow pins typescript 6.0.3

### Notes

Found while investigating PiT 25.3.0-alpha9, run 33425998825, where `start` is the only starter that hits it because it is the only one carrying typescript-eslint and its own compiler API tooling. I am reporting it here rather than only in the starter because as far as I can tell no application can work around it, and it will reach users who add typescript-eslint to a 25.3 project.

The precedent I found for the install half is vaadin/flow#23550, closed as a project dependency issue with `legacy-peer-deps=true` used as the remedy in vaadin/docs#5181. That workaround still works, but it did not seem right to leave it as the answer for every 25.3 project.
