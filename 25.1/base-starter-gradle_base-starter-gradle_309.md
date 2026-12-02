issue: https://github.com/vaadin/base-starter-gradle/issues/309
repo: vaadin/base-starter-gradle
title: "PiT 25.1: dev-bundle missing when running with jettyStart"
labels: bug

---

### Description of the bug

The `vaadin-dev` dependency is only included when running the `appRun` Gradle task, but `jettyStart` and `jettyRun` also need it for dev-mode to work. Without it, requests fail with:

```
NullPointerException: Frontend development bundle is expected to be in the project or on the classpath, but not found.
```

### Fix

PR vaadin/base-starter-gradle#308 fixes the condition in `build.gradle`.
Temporary patch in lib-patch.sh until merged.
