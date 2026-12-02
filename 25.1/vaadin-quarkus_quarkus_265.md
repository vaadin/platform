issue: https://github.com/vaadin/quarkus/issues/265
repo: vaadin/quarkus
title: PiT 25.1: Generated Vaadin+Quarkus project fails `quarkus:dev` with Quarkus 3.31.3 due to missing `build` goal
---

## Description

When generating a new Vaadin+Quarkus project using `quarkus-maven-plugin:create -Dextensions=rest,vaadin -DwithCodestart`, the resulting `pom.xml` does not include the `build` goal in the `quarkus-maven-plugin` configuration.

Starting from Quarkus 3.31.x, the plugin enforces that the `build` goal must be present. Without it, `mvn quarkus:dev` is silently skipped with a warning:

```
[WARNING] Skipping quarkus:dev as this is assumed to be a support library.
To enable quarkus:dev for this module, make sure the quarkus-maven-plugin configuration includes the build goal
or disable the enforceBuildGoal flag (via plugin configuration or via -Dquarkus.enforceBuildGoal=false).
```

The build completes with `BUILD SUCCESS`, but the dev server never starts.

## Steps to reproduce

```bash
mvn io.quarkus.platform:quarkus-maven-plugin:create \
  -Dextensions=rest,vaadin -DwithCodestart \
  -DprojectGroupId=com.example -DprojectArtifactId=my-app

cd my-app
mvn quarkus:dev
# Dev server does not start, WARNING about "support library" is printed
```

## Expected behavior

`mvn quarkus:dev` should start the Quarkus dev server normally.

## Workaround

```bash
mvn -Dquarkus.enforceBuildGoal=false quarkus:dev
```

## Environment

- Quarkus: 3.31.3
- Vaadin: 25.0.5 / 25.1.0-alpha6 (both affected)
