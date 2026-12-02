issue: https://github.com/vaadin/start/issues/3727
repo: vaadin/start
title: "PiT 25.3: project build fails with Vaadin 25.3, TypeScript 7 removes the compiler API from the package entry point"
labels: bug

---

### Description of the bug

Building the wizard against Vaadin 25.3 fails in two consecutive places, both caused by TypeScript 7.

**1. `npm install` aborts before the frontend is built**

```
npm error code ERESOLVE
npm error Found: typescript@7.0.2
npm error   dev typescript@"7.0.2" from the root project
npm error Could not resolve dependency:
npm error peer typescript@">=4.8.4 <6.1.0" from @typescript-eslint/parser@8.68.0
```

The repo pins `"typescript": "6.0.3"`, but Flow's `TaskUpdatePackages` overwrites it with `7.0.2`, the version pinned in `flow-server/.../dependencies/default/package.json` since vaadin/flow#25169. No release of `@typescript-eslint` peers on TypeScript 7: 8.69.0 and its canary still declare `>=4.8.4 <6.1.0`, so there is no version to upgrade to.

**2. The wizard's own TypeScript tooling does not compile**

With the install unblocked, the build fails with 70 errors in `src/main/typescript`:

```
transform-ts-view.ts(17,23): error TS2339: Property 'createSourceFile' does not exist on type 'typeof import(".../typescript/lib/version")'
transform-ts-view.ts(17,75): error TS2339: Property 'ScriptTarget' does not exist on type 'typeof import(".../typescript/lib/version")'
transform-util.ts(17,40): error TS2694: Namespace '".../typescript/lib/version"' has no exported member 'Node'
transform-util.ts(131,16): error TS2339: Property 'isIdentifier' does not exist on type 'typeof import(".../typescript/lib/version")'
```

TypeScript 7 restructured its package. There is no `main` and no `types` field, and the main entry point now resolves to `lib/version.cjs`:

```
"."                     -> ./lib/version.cjs
"./unstable/ast"        -> ./dist/ast/index.js
"./unstable/ast/is"     -> ./dist/ast/is.js
"./unstable/ast/factory"-> ./dist/ast/factory.generated.js
"./unstable/sync"       -> ./dist/api/sync/api.js
```

So `import ts from 'typescript'` no longer provides the compiler API. `isIdentifier`, `createSourceFile`, `ScriptTarget`, `SourceFile` and `Node` moved under `typescript/unstable/*`.

### Expected behavior

The project builds with Vaadin 25.3.

### Minimal reproducible example

```bash
git clone git@github.com:vaadin/start.git
cd start
perl -pi -e 's|(\s*<vaadin.version>)[^\s]+(</vaadin.version>)|${1}25.3.0-alpha9${2}|g' pom.xml
mvn -ntp -B -Dserver.port=8080
```

The first failure is the `npm install` above. Adding `legacy-peer-deps=true` to `.npmrc` gets past it and exposes the second.

### Versions

- Vaadin version: 25.3.0-alpha9 and 25.3-SNAPSHOT
- Last working version: 25.3.0-alpha8, whose Flow predates the TypeScript 7 bump
- Introduced by: vaadin/flow#25169, commit 9b627a7d, 2026-08-11, "chore: Update to TypeScript 7"
- Not affected: 25.2.x, where Flow pins typescript 6.0.3

### Notes

Two things worth deciding on:

- The `typescript` pin in this repo is deliberate, since the tooling uses the compiler API, but Flow overwrites it. There is no supported way for a project to keep its own TypeScript version.
- Migrating the tooling means moving to `typescript/unstable/ast/is`, `typescript/unstable/ast/factory` and friends, whose names are explicitly marked unstable.

The install conflict is the same one vaadin/flow#23550 was closed as a project dependency issue, with `legacy-peer-deps=true` used as the remedy in vaadin/docs#5181.

I opened vaadin/flow#25416 for that half, since as far as I can tell no application can work around the `typescript` pin, neither with its own version nor with overrides. So this issue may end up being only about the compiler API import here.
