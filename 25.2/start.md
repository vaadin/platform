issue: https://github.com/vaadin/start/issues/3650
repo: vaadin/start
title: PiT 25.2: TypeScript compilation fails in production build with allowImportingTsExtensions error
labels: bug

---

### Description of the bug

When building the start project in production mode with Vaadin 25.2.0-alpha3, the `npm run compile-ts` step fails with multiple TypeScript errors:

```
error TS5097: An import path can only end with a '.ts' extension when 'allowImportingTsExtensions' is enabled.
```

Affected files include `analysis/amplitude.ts`, `analysis/segment.ts`, `analysis/tracker.ts`, `index.ts`, and `routes.ts`. These files use `.ts` extension in import paths (e.g. `import { foo } from './bar.ts'`), which is not allowed by TypeScript when emitting declaration files.

This works in dev mode (Vite handles it) but fails in the production Vite build where `compile-ts` is invoked.

### Expected behavior

Production build should compile TypeScript without errors.

### Minimal reproducible example

```bash
git clone git@github.com:vaadin/start.git
cd start
# Upgrade vaadin.version
perl -pi -e 's|(<vaadin.version>)[^<]+(</vaadin.version>)|${1}25.2.0-alpha3${2}|g' pom.xml
# Add prereleases repo
perl -pi -e 's|(\s*)(<repositories>)|$1$2\n$1$1<repository><id>v</id><url>https://maven.vaadin.com/vaadin-prereleases</url></repository>|' pom.xml
# Production build
./mvnw -ntp -B install -Dmaven.test.skip -Pci
```

### Versions

- Vaadin / Flow version: 25.2.0-alpha3
- Works with: 25.1.3 (DEV and PROD)
