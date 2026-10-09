# Vaadin dependency model across release series

This document describes how the Vaadin Maven artifacts are composed, how that changed from 24.x to the current main (25.4), and how Flow, Hilla, SSO Kit, the platform SBOM and the official starters follow those changes.

Sources, as of 2026-10-03: platform `origin/24.8` to `origin/main`, flow `origin/24.9` to `origin/main` (240a7dc5fc), hilla `origin/24.9` to `origin/main` (9f5fe2d96), sso-kit `origin/3.2`, `origin/4.1`, `origin/main`, and the starter repositories read from GitHub on their v24 and v25 branches. Section 3 is based on dependency trees resolved with Maven for the latest release of every maintained series (14.14.7, 23.6.15, 24.9.22, 24.10.10, 25.0.13, 25.1.13, 25.2.9, 25.3.0 and 25.4.0-alpha1), both without and with the Spring Boot parent.

Everything said here about a `vaadin-bom` was re-measured on 2026-10-04 against the artifacts as published on Maven Central and `maven.vaadin.com`, not against the current state of the branch. The two differ, because several overrides were removed from a branch after its latest release had been cut: the branch no longer carries them and the released artifact, which is what a build and a scanner resolve, still does. Where this document says "released" it means the published artifact.

## 1. Platform artifacts

```
vaadin-bom                    imported by applications
 └─ vaadin-spring-bom         imports flow-bom, flow-components-bom, hilla-bom

vaadin                = vaadin-internal + vaadin-core          (meta jar, no classes)
vaadin-ee             = vaadin-core-internal + vaadin-internal + license-checker
vaadin-internal       = vaadin-core-internal + commercial components
vaadin-core           = vaadin-core-internal
vaadin-core-internal  = flow-server, flow-client, flow-push, flow-data, flow-dnd,
                        flow-lit-template, flow-react, flow-html-components,
                        lumo and aura themes, vaadin-core-components

vaadin-spring-boot-starter = vaadin-spring + vaadin-core-internal
                             + spring-boot-starter-webmvc, -websocket, -validation
hilla-spring-boot-starter  = hilla + vaadin-spring-boot-starter (provided)
vaadin-dev                 = vaadin-dev-server + vaadin-dev-bundle + copilot
```

The `*-internal` artifacts (63ae8114) and `vaadin-ee` (fefac190) were introduced in July 2026, so `vaadin` and `vaadin-core` are leaf artifacts used only by applications. The starter, Quarkus and jandex modules depend on the internal ones.

### Changes per series

| Artifact | 24.8 to 24.10 | 25.0, 25.1 | 25.2, 25.3 | main (25.4) |
|---|---|---|---|---|
| `vaadin-core` | `vaadin-core-internal` + **`vaadin-dev`** | `vaadin-core-internal` only | same | same |
| `vaadin-spring-boot-starter` | `vaadin-spring`, `vaadin-core`, **`hilla`**, `spring-boot-starter-web` | `vaadin-spring`, `vaadin-core`, `spring-boot-starter-webmvc` | `vaadin-core` replaced by `vaadin-core-internal` | adds `spring-boot-starter-websocket` and `-validation` |
| `hilla-spring-boot-starter` | does not exist | `hilla` + Vaadin starter (provided) | same | same |
| `vaadin-dev` | dev-server, dev-bundle, **hilla-dev**, copilot | dev-server, dev-bundle, copilot | same | same |
| `vaadin` | `vaadin-internal` + `vaadin-core` (spreadsheet provided) | same | same | same |
| Themes in core | lumo, material | lumo, aura | same | same |

`flow-react` and `flow-lit-template` are compile dependencies of `vaadin-core-internal` in every series. Removing React or Lit at Maven level still requires an exclusion.

Key commits: 94c5749f (hilla-spring-boot-starter, hilla out of the Vaadin starter), 35d0764d (Vaadin starter provided inside the Hilla starter), 64460208 and 1209faca (`vaadin-dev` out of `vaadin-core` and then out of the starter, vaadin/flow#22715), 825f9e44 (`-web` replaced by `-webmvc`), 4ea1a4de (websocket and validation added to the starter).

## 2. Spring Boot parent vs vaadin-spring-boot-starter

They are not alternatives, an application normally uses both.

| | `spring-boot-starter-parent` (`<parent>`) | `vaadin-spring-boot-starter` (`<dependency>`) |
|---|---|---|
| Kind | Parent POM | Regular dependency |
| Provides | Version management of Spring and its third parties (`spring-boot-dependencies`), configuration of `spring-boot-maven-plugin` (repackage), compiler and resource defaults | `vaadin-spring` (auto configuration, servlet registration, security integration), core components, Boot web starters |
| Vaadin versions | None | Come from the imported `vaadin-bom` |

Since 9dd7c200 the `vaadin-bom` on `main` no longer manages Spring Framework, Micrometer or Tomcat, so on 25.4 those versions come only from Spring Boot. That change is recent and no maintained release carries it yet: the released `vaadin-bom` of 25.1, 25.2 and 25.3 still fixes third party versions, as the table in section 3 shows. Without the Boot parent, the application has to import `spring-boot-dependencies` and configure the Boot plugin itself.

What keeps `vaadin-dev` out of production is the `repackage` goal of `spring-boot-maven-plugin`, which leaves `<optional>true</optional>` dependencies out of the executable jar. The parent only supplies that plugin ready configured, so an application that declares the plugin itself gets the same result without the parent, as setup B below shows.

The Vaadin starter only brings free components. Commercial components need `vaadin` as an additional dependency.

### Is the starter needed when the Boot parent is declared?

Yes, unless its content is declared by hand. The parent adds no dependency at all, it only manages versions and configures plugins. With the parent and without the starter, neither `vaadin-spring` nor any web server reaches the classpath.

The starter can be replaced by declaring what it brings:

| Series | Replacement for `vaadin-spring-boot-starter` |
|---|---|
| 24.x | `vaadin-spring` + `spring-boot-starter-web` (+ `hilla` if used) |
| 25.0 to 25.3 | `vaadin-spring` + `spring-boot-starter-webmvc` |
| 25.4 | `vaadin-spring` + `spring-boot-starter-webmvc` + `spring-boot-starter-websocket` + `spring-boot-starter-validation` |

Plus `vaadin` or `vaadin-core` for the components, which applications normally declare anyway.

What happens when neither the starter nor its replacement is declared:

* Up to 25.3 `vaadin-spring` brings Spring MVC but not Tomcat nor Boot's web support, so there is no embedded server.
* In 25.4 `vaadin-spring` exports no Spring at all. Without the web starters Spring Boot starts as a non web application and the Vaadin auto configuration, which depends on Boot web classes, does not activate.
* Without `spring-boot-starter-websocket`, push falls back to long polling and a warning is logged.
* `hilla-spring-boot-starter` declares the Vaadin starter as `provided`, so a Hilla application must declare the Vaadin starter anyway.

Recommendation: keep the starter. It is what keeps the application POM stable across versions. In 25.4, when `vaadin-spring` stopped exporting websocket and validation, applications using the starter did not have to change anything, while applications declaring `vaadin-spring` directly must add those two Boot starters.

### Three ways to set up a Vaadin Spring Boot application

A Vaadin application with Spring needs to solve two separate things:

1. **Which dependencies come in**: Vaadin, the Spring integration and the web server. This is the job of `vaadin-spring-boot-starter`, or its manual equivalent.
2. **Which version each one gets**: this is the job of the BOMs (`spring-boot-dependencies`, `vaadin-bom`) and, if present, the parent.

The Boot parent only solves the second point (and configures plugins). The figures below come from the measurements in section 3.

**A. `spring-boot-starter-parent` + `vaadin-spring-boot-starter` (the usual setup)**

```xml
<parent>spring-boot-starter-parent 4.1.1</parent>
<dependencyManagement>vaadin-bom 25.3.0 (import)</dependencyManagement>
<dependencies>
  vaadin
  vaadin-spring-boot-starter
</dependencies>
```

* Dependencies: brought by the starter (`vaadin-spring`, Boot's web starter, Tomcat).
* Versions: Boot wins for everything it declares directly (Spring, Tomcat, slf4j, Jackson 2, Kotlin and so on), even when `vaadin-bom` or the starter force another version. In 25.3.0 Tomcat stays at 11.0.24 instead of Vaadin's 11.0.25, in 23.6.15 Spring stays at 5.3.31 instead of 5.3.32. Vaadin only wins for what Boot does not know (jsoup, guava, javaparser) and for what Boot manages through an imported BOM (Jackson 3).
* Plugins: `repackage`, `-parameters` and the Java release come preconfigured.

**B. No Spring parent, `spring-boot-dependencies` imported first + `vaadin-spring-boot-starter` (equivalent to A)**

```xml
<dependencyManagement>
  spring-boot-dependencies 4.1.1 (import)   <- first
  vaadin-bom 25.3.0 (import)
</dependencyManagement>
<dependencies>
  vaadin
  vaadin-spring-boot-starter
</dependencies>
<build>
  maven-compiler-plugin with <parameters>true</parameters>
  spring-boot-maven-plugin 4.1.1 with the repackage goal
  vaadin-maven-plugin with build-frontend
</build>
```

* Dependencies: identical to A.
* Versions: both are imports, so for every library both manage, the first one wins. With Boot first the result matches A (measured on 25.3.0: Spring 7.0.9, Tomcat 11.0.24, slf4j 2.0.18). With `vaadin-bom` first, Vaadin's overrides win (Tomcat 11.0.25, slf4j 2.0.17).
* Plugins: configured by hand. Optional `vaadin-dev` is still left out of the jar, because that is done by `repackage`, not by the parent.
* This is the option for projects that already have a corporate parent.

**C. No Spring parent, only `vaadin-bom` + `vaadin-spring-boot-starter` (to avoid)**

```xml
<dependencyManagement>vaadin-bom 25.3.0 (import)</dependencyManagement>
<dependencies>vaadin, vaadin-spring-boot-starter</dependencies>
```

* Dependencies: the same.
* Versions: nobody manages Spring, so each module brings the version it was built with. Measured on 25.0.13: Spring 7.0.8 from `vaadin-spring`, 7.0.7 from Hilla, `spring-boot-autoconfigure` 4.0.6 from SSO Kit and 4.0.0 from Kubernetes Kit, all in the same application.
* The released `vaadin-bom` still fixes Tomcat in 25.1, 25.2 and 25.3, and logback in 25.2, so C does get those versions. It does not get Spring, which no released `vaadin-bom` manages except 25.3.0, and there only by importing `spring-framework-bom` at the same 7.0.9 Boot uses. From 25.4 nothing at all is fixed, so C only gets worse.

**The starter** is needed in A and B, or its content declared by hand, because neither the parent nor the BOM bring dependencies. See the previous subsection for the manual equivalent per series.

Two artifacts with similar names play different roles here:

* `spring-boot-starter-parent` is Spring's parent POM (`<parent>`). It sets versions and configures plugins, it brings no dependency.
* `vaadin-spring-boot-starter` is Vaadin's dependency (`<dependency>`). It brings the dependencies, it sets no Spring version.

| Setup | `<parent>` | `<dependencyManagement>` imports, in order | `<dependencies>` | Who decides Spring and Tomcat versions | Build plugins |
|---|---|---|---|---|---|
| A | `spring-boot-starter-parent` | `vaadin-bom` | `vaadin-spring-boot-starter` | Spring Boot, always | preconfigured by the parent |
| B | none or corporate | 1. `spring-boot-dependencies` 2. `vaadin-bom` | `vaadin-spring-boot-starter` | Spring Boot (same result as A) | declared by hand |
| B' | none or corporate | 1. `vaadin-bom` 2. `spring-boot-dependencies` | `vaadin-spring-boot-starter` | Vaadin where `vaadin-bom` manages them, Spring Boot elsewhere | declared by hand |
| C | none or corporate | `vaadin-bom` only | `vaadin-spring-boot-starter` | each Vaadin module its own, mixed | declared by hand |

Use A, or B with Boot's BOM first when the parent is not an option. In both cases upgrade Spring Boot to the version each Vaadin release was built with (`spring.boot.version` in the platform `pom.xml`).

### Verified on 25.4

The three setups were tested on 25.4.0-alpha1 with Spring Boot 4.1.1, using a minimal Flow application with `@Push`, built in production mode, started and requested over HTTP. A fourth variant D uses the old recipe without the Vaadin starter (`spring-boot-starter-parent` + `vaadin-spring` + `spring-boot-starter-webmvc`), the one affected by the 25.4 scope change in `vaadin-spring`.

| Variant | Starts | `spring-websocket` in jar | `hibernate-validator` in jar | Versions |
|---|---|---|---|---|
| A. `spring-boot-starter-parent` + Vaadin starter | yes, HTTP 200 | yes | yes | Spring 7.0.9, Boot 4.1.1, Tomcat 11.0.24, slf4j 2.0.18 |
| B. Boot BOM first + Vaadin starter | yes, HTTP 200 | yes | yes | same as A |
| C. Only `vaadin-bom` + Vaadin starter | yes, HTTP 200 | yes | yes | same as A except slf4j 2.0.17 |
| D. Old recipe without the Vaadin starter | yes, HTTP 200 | **no** | **no** | same as A |

A, B and C are not affected by the scope change: `vaadin-spring` no longer exports `spring-webmvc`, `spring-websocket` and `hibernate-validator`, but the Vaadin starter brings them back through `spring-boot-starter-websocket` and `spring-boot-starter-validation`, so the final jar has the same content as before.

D starts but loses functionality. Vaadin logs at startup:

```
WARN SpringBootAutoConfiguration: Spring WebSocket is not on the classpath, so push can not use websockets in an embedded server. Add spring-boot-starter-websocket to the application
```

Push falls back to long polling, and there is no Bean Validation implementation. Applications not using the starter must add both Boot starters when moving to 25.4.

C works until another module brings its own Spring Boot version. On its own it is fine, because in 25.4.0-alpha1 the Boot starters that the Vaadin starter declares are already at 4.1.1. Adding `kubernetes-kit-starter`, which declares `spring-boot-autoconfigure` 4.0.4, makes Maven pick the nearest version for each artifact and the result is mixed:

| Version | Artifacts |
|---|---|
| Boot 4.0.4 | `spring-boot`, `spring-boot-autoconfigure` (from the kit) |
| Boot 4.1.1 | `spring-boot-webmvc`, `-tomcat`, `-websocket`, `-validation` and others (from the Vaadin starter) |
| Spring 7.0.6 | `spring-core`, `spring-context` |
| Spring 7.0.9 | `spring-web`, `spring-webmvc`, `spring-websocket` and others |

The application does not start:

```
APPLICATION FAILED TO START
An attempt was made to call a method that does not exist.
  WebMvcAutoConfiguration (spring-boot-webmvc-4.1.1) calls
  WebConversionService.<init>(StringValueResolver, DateTimeFormatters)
  which is loaded from spring-boot-autoconfigure-4.0.4
```

The same application in setup A with the kit starts normally, because the parent aligns everything to 4.1.1. This is not caused by the scope change, it is the general weakness of C: without Boot's BOM nobody aligns Spring versions.

Summary for 25.4:

* A and B: no change needed.
* C: works only while no module brings another Spring Boot version. With a kit or Hilla it can fail at startup. Avoid it.
* Without the Vaadin starter: add `spring-boot-starter-websocket` and `spring-boot-starter-validation`, otherwise push loses websockets.

## 3. Which modules bring Spring, and how

### How a dependency reaches the application

A Spring artifact declared in a Vaadin POM only ends up in the application when it is declared at `compile` (or `runtime`) scope and is not `<optional>`. Maven does not propagate `provided` or `optional` dependencies to consumers. So a Vaadin module can relate to Spring in four ways:

| Mechanism | Reaches the application | Who picks the version |
|---|---|---|
| `compile` dependency on a Spring library | yes, transitively | the version written in the Vaadin POM, unless the application manages it (Boot parent or `spring-boot-dependencies` import) |
| `compile` dependency on a Spring Boot starter | yes, with the whole starter tree (Tomcat, Jackson, logging, ...) | same as above |
| `provided` | no, the module compiles against it and expects the application to supply it | the application |
| `optional` | no, it is only activated at runtime if the application adds it (`@ConditionalOnClass`) | the application |

When the application uses the Spring Boot parent, the versions of every Spring artifact are aligned by Boot's dependency management, whichever Vaadin module brought them. Without it, each artifact keeps the version its Vaadin POM was built with, and those differ between modules (see 25.0.13 below: `vaadin-spring` resolves Spring 7.0.8 and `hilla-endpoint` 7.0.7).

### What each artifact brings to the application

Measured by resolving `mvn dependency:tree` of a project that only imports `vaadin-bom` (no Spring Boot parent) and depends on a single Vaadin artifact, for the latest maintenance release of every series: 14.14.7, 23.6.15, 24.9.22, 24.10.10, 25.0.13, 25.1.13, 25.2.9, 25.3.0 and 25.4.0-alpha1. Only Spring, Micrometer, Tomcat and Hibernate Validator entries are listed, grouped by the module through which they enter. All of them are `compile` scope. Versions are the ones resolved without a Boot parent. "n/a" means the artifact is not part of that release's BOM.

| Artifact | 14.14 | 23.6 | 24.9, 24.10 | 25.0 | 25.1, 25.2, 25.3 | 25.4 |
|---|---|---|---|---|---|---|
| `vaadin-core` | nothing | nothing | `spring-data-commons` 3.5.8 via `vaadin-combo-box-flow` | nothing | nothing | nothing |
| `vaadin` | nothing | nothing | `spring-data-commons` 3.5.8 via `vaadin-crud-flow` > `vaadin-grid-flow` | nothing | nothing | nothing |
| `vaadin-dev`, `collaboration-engine`, `vaadin-cdi` | nothing (or n/a) | nothing (or n/a) | nothing | nothing | nothing | nothing |
| `vaadin-spring` | direct: `spring-webmvc`, `spring-websocket` 5.3.31 | direct: `spring-webmvc`, `spring-websocket` 5.3.32, `hibernate-validator` 6.2.5 | direct: `spring-webmvc`, `spring-websocket` 6.2.19, `hibernate-validator` 8.0.3 | direct: same set, 7.0.8, validator 9.0.1 | direct: same set, 7.0.9, validator 9.0.1 (25.1) or 9.1.3 | **nothing** |
| `vaadin-spring-boot-starter` | direct: `spring-boot-starter-web` 2.7.18; via `vaadin-spring`: webmvc, websocket | direct: `spring-boot-starter-web` 2.7.18 plus `spring-web`, `spring-webmvc` 5.3.32 and `tomcat-embed-*` 9.0.104 declared again with forced versions; via `vaadin-spring`: websocket, validator | direct: `spring-boot-starter-web`; via `vaadin-spring`: webmvc, websocket, validator; via `hilla` > `hilla-endpoint`: `spring-data-commons`, `spring-security-core` | direct: `spring-boot-starter-webmvc`; via `vaadin-spring`: webmvc, websocket, validator | same as 25.0 | direct: `spring-boot-starter-webmvc`, `-websocket`, `-validation` (nothing via `vaadin-spring`) |
| `hilla` | n/a | n/a (Hilla 2 had its own BOM) | via `hilla-endpoint`: `spring-core`, `-beans`, `-context`, `-aop`, `-expression`, `-websocket` 6.2.19, `spring-security-core` 6.5.11, `spring-data-commons` 3.5.12 | same set, Spring 7.0.7, Security 7.0.5, Data 4.0.5 | same set, Spring 7.0.9, Security 7.0.7 (25.1) or 7.1.1, Data 4.0.7 (25.1) or 4.1.1 | same set, Spring 7.0.9, Security 7.1.1, Data 4.1.1 |
| `hilla-spring-boot-starter` | n/a | n/a | n/a | same as `hilla` (the Vaadin starter is `provided`) | same as `hilla` | same as `hilla` |
| `sso-kit-starter` | n/a | direct: `spring-security-config`, `-oauth2-client`, `-oauth2-jose` 5.8.9, `spring-boot-autoconfigure` 2.7.18; via `vaadin-spring`: webmvc, websocket, validator | direct: `spring-boot-autoconfigure`; via `sso-kit-core`: `spring-security-config`, `-oauth2-client`, `-oauth2-jose` 6.5.10 | adds direct `spring-boot-security-oauth2-client` | same (Security 7.0.7 in 25.1 and 25.2, 7.1.1 in 25.3) | same |
| `kubernetes-kit-starter` | n/a | direct: `spring-boot-autoconfigure`; via `vaadin-spring`: webmvc, websocket, validator | same | same | same | only `spring-boot-autoconfigure` |
| `observability-kit-starter` | n/a | n/a | nothing | nothing | nothing in 25.1 and 25.2; in 25.3 direct: `spring-boot-autoconfigure`, `spring-boot-starter-micrometer-metrics`; via `observability-kit-spring`: `spring-context` and `vaadin-spring`; via `observability-kit-micrometer`: micrometer | direct: `spring-boot-autoconfigure`, `spring-boot-starter-micrometer-metrics`, `spring-web`; via `observability-kit-micrometer`: micrometer |
| `appsec-kit-starter` | n/a | n/a | `spring-data-commons` via `vaadin-combo-box-flow` | nothing | nothing | nothing |

### Reading the table

* Plain Flow applications (`vaadin-core`, `vaadin`, CDI, Quarkus) get no Spring at all, except in 24.9 and 24.10 where the combo box and grid components pulled `spring-data-commons` at compile scope.
* `vaadin-spring` is the integration module. From 14.14 to 25.3 it exports Spring MVC and Spring WebSocket (and Hibernate Validator since 23). In 25.4 (Flow b57616af12) it exports nothing, everything Spring is `provided` or `optional`.
* `vaadin-spring-boot-starter` is the module that is meant to bring Spring. In 23.6 it went further and re-declared `spring-web`, `spring-webmvc` and Tomcat with fixed versions to push security fixes. In 25.4 it brings Spring only through Spring Boot starters.
* Hilla is the main source of loose Spring libraries since it joined the platform BOM in 24: `hilla-endpoint` declares eight Spring artifacts at compile scope in every series, and this did not change in 25.4.
* The kits bring Spring through two routes: Spring Boot auto configuration (expected for a starter) and, from 23.6 to 25.3, `vaadin-spring` at compile scope. SSO Kit also brings Spring Security directly.
* Without a Boot parent the resolved versions are inconsistent across modules, for example in 25.0.13 Spring 7.0.8 (vaadin-spring), 7.0.7 (hilla), and `spring-boot-autoconfigure` 4.0.6 (sso-kit) next to 4.0.0 (kubernetes-kit). With the Boot parent all of them are aligned to the Boot version.

### Same analysis with the Spring Boot parent

The same trees were resolved again with `spring-boot-starter-parent` as parent, using the Boot version each platform release was built with, plus the `vaadin-bom` import:

| Platform | 14.14.7 | 23.6.15 | 24.9.22 | 24.10.10 | 25.0.13 | 25.1.13 | 25.2.9 | 25.3.0 | 25.4.0-alpha1 |
|---|---|---|---|---|---|---|---|---|---|
| Spring Boot | 2.7.18 | 2.7.18 | 3.5.15 | 3.5.16 | 4.0.7 | 4.0.8 | 4.1.1 | 4.1.1 | 4.1.1 |

Every resolved version was then compared with the version managed by the Boot BOM, and with the tree resolved without the parent.

**The set of Spring artifacts does not change.** Each Vaadin artifact brings exactly the same Spring libraries through the same modules as in the table above. The parent only changes versions, it never adds or removes Spring dependencies. The only structural differences are Boot managed relocations, such as `jakarta.activation` replaced by `jakarta.activation-api` in Hilla trees.

**All Spring versions are aligned to Boot.** No Spring, Spring Boot, Spring Security, Spring Data, Micrometer or Tomcat artifact keeps a Vaadin chosen version. What the parent changes:

| Platform | Artifact | Without parent | With parent |
|---|---|---|---|
| 23.6.15 | `vaadin-spring-boot-starter` | Spring 5.3.32, `tomcat-embed-*` 9.0.104 (forced by the starter) | **5.3.31, 9.0.83** (Boot 2.7.18) |
| 23.6.15 | `vaadin-spring`, `kubernetes-kit-starter` | Spring 5.3.32 | **5.3.31** |
| 23.6.15 | `sso-kit-starter` | Spring Security 5.8.9, Spring 5.3.32 | **5.7.11, 5.3.31** |
| 24.9.22 | `vaadin-core`, `vaadin`, `appsec-kit-starter` | `spring-data-commons` 3.5.8 | 3.5.12 |
| 24.9.22 | `sso-kit-starter` | Spring 6.2.18, Security 6.5.10, Boot 3.5.14 | 6.2.19, 6.5.11, 3.5.15 |
| 24.9.22, 24.10.10 | `kubernetes-kit-starter` | `spring-boot-autoconfigure` 3.5.7 | 3.5.15 / 3.5.16 |
| 24.10.10 | `vaadin-core`, `appsec-kit-starter` | `spring-data-commons` 3.5.8 | 3.5.13 |
| 24.10.10 | `sso-kit-starter` | Spring 6.2.18, Security 6.5.10, Boot 3.5.14 | 6.2.19, 6.5.11, 3.5.16 |
| 25.0.13 | `hilla`, `hilla-spring-boot-starter` | Spring 7.0.7, Security 7.0.5, Data 4.0.5 | 7.0.8, 7.0.6, 4.0.6 |
| 25.0.13 | `sso-kit-starter` | Spring 7.0.7, Security 7.0.5, Boot 4.0.6 | 7.0.8, 7.0.6, 4.0.7 |
| 25.0.13 to 25.3.0 | `kubernetes-kit-starter` | `spring-boot-autoconfigure` 4.0.0 or 4.0.4 | Boot version of the release |
| 25.1.13, 25.2.9, 25.3.0 | `vaadin-spring-boot-starter` | `tomcat-embed-*` 11.0.25 (forced by `vaadin-bom`) | **11.0.24** (Boot) |
| 25.2.9 | `sso-kit-starter` | Security 7.0.7, Boot 4.0.8 | 7.1.1, 4.1.1 |
| 25.2.9, 25.4.0-alpha1 | `vaadin-spring`, starter, kits | Micrometer 1.16.x or 1.17.0 | 1.17.1 |
| 25.4.0-alpha1 | `kubernetes-kit-starter` | Spring 7.0.6, Boot 4.0.4 | 7.0.9, 4.1.1 |

In 14.14.7 the versions Vaadin resolves already match Boot 2.7.18, so the parent changes no Spring version.

### What the released vaadin-bom actually fixes

Measured on 2026-10-04 on the artifacts as published, Vaadin's own entries omitted. The difference between fixing a version directly and importing a BOM is not cosmetic, it decides who wins against Spring Boot, as the next section shows.

| Released `vaadin-bom` | Fixes directly | Imports |
|---|---|---|
| 25.0.13 | `jna` 5.18.1 | `slf4j-bom` 2.0.17 |
| 25.1.13 | `tomcat-embed-core`, `-el`, `-websocket` 11.0.25, `jna` 5.18.1 | `slf4j-bom` 2.0.17 |
| 25.2.9 | `logback-core`, `logback-classic` 1.5.35, `tomcat-embed-*` 11.0.25, `jna` 5.18.1 | `com.fasterxml.jackson:jackson-bom` 2.22.1, `tools.jackson:jackson-bom` 3.1.5, `slf4j-bom` 2.0.17 |
| 25.3.0 | `tomcat-embed-*` 11.0.25, `jna` 5.18.1 | `spring-framework-bom` 7.0.9, `micrometer-bom` 1.17.1, `slf4j-bom` 2.0.17 |
| 25.4.0-alpha1 | nothing | `slf4j-bom` 2.0.17 |

Three things follow. The overrides did not go away in one step, each series dropped a different subset, and `slf4j-bom` is still imported in every series including 25.4. 25.3.0 is the only released series that manages Spring Framework, and it does so through a BOM import, at 7.0.9, which is the version Boot 4.1.1 fixes too, so it changes nothing either way. And the logback entry of 25.2.9 points at 1.5.35, which is three patches **older** than the 1.5.38 Boot 4.1.1 fixes, so for an application without the Boot parent that entry holds logback back rather than pushing it forward.

### Who wins when Vaadin and Boot both manage a version

These results come from Maven's precedence rules for dependency management. `spring-boot-starter-parent` inherits from `spring-boot-dependencies`, so Boot's own entries are inherited declarations, while `vaadin-bom` is an import in the application POM.

* **Entries declared directly in `spring-boot-dependencies` win over `vaadin-bom` and over versions written in Vaadin POMs.** In 25.1.13, 25.2.9 and 25.3.0 `vaadin-bom` forced `tomcat-embed-*` 11.0.25 as a security override, and with the parent the application still gets Boot's 11.0.24. In 23.6.15 the starter re-declared Spring 5.3.32 and Tomcat 9.0.104 to ship fixes, and with the parent the application gets 5.3.31 and 9.0.83, the versions of the last open source Boot 2.7 release. Those overrides only ever applied to applications without the Boot parent. Boot users have to set properties such as `tomcat.version` or `spring-framework.version` to raise them.
* **BOMs that Boot itself imports lose against BOMs the application imports.** Boot manages Jackson by importing `jackson-bom`. Two cases were found:
  * 25.0.13: Vaadin reaches `tools.jackson:jackson-bom` 3.1.2 (Jackson 3) through `flow-bom`, whose parent `flow-project` is what declares the import, and it wins over Boot's 3.1.4. Confirmed by bisection: the same probe on the Boot 4.0.7 parent alone resolves `jackson-databind` 3.1.4, and adding the `vaadin-bom` import drops it to 3.1.2.
  * 25.2.9: `vaadin-bom` imports `com.fasterxml.jackson:jackson-bom` (Jackson 2) and it wins over Boot: the application gets 2.22.1 instead of Boot's 2.21.5. This BOM entry was removed after 25.2.9 (ae651a68).

  In the other releases the versions match or `vaadin-bom` does not import these BOMs.

Both rules were measured on 2026-10-04 with a probe inheriting `spring-boot-starter-parent` 4.1.1, importing `vaadin-bom` 25.2.9 and depending only on `vaadin-spring-boot-starter`:

| Library | `vaadin-bom` asks for | Boot 4.1.1 asks for | How Boot declares it | Resolved |
|---|---|---|---|---|
| `tomcat-embed-core` | 11.0.25, directly | 11.0.24 | directly | **11.0.24**, Boot wins |
| `logback-classic` | 1.5.35, directly | 1.5.38 | directly | **1.5.38**, Boot wins |
| `slf4j-api` | 2.0.17, through `slf4j-bom` | 2.0.18 | directly | **2.0.18**, Boot wins |
| Jackson 2 | 2.22.1, through `jackson-bom` | 2.21.5, through `jackson-bom` | by import | **2.22.1**, Vaadin wins |
| Jackson 3 | 3.1.5, through `jackson-bom` | 3.1.5, through `jackson-bom` | by import | 3.1.5, both agree |

The Jackson 2 row is what proves the second rule, being the only library here where both sides manage through a BOM import and ask for different versions. `jackson-annotations` resolves to 2.22, the version inside Vaadin's `jackson-bom` 2.22.1, not the one Boot's import would give. The `slf4j` row is the mirror image: Vaadin manages it through a BOM import too, but Boot declares the eleven `org.slf4j` artifacts one by one instead of importing `slf4j-bom`, and a direct entry inherited from the parent beats an import in the child.

Consequences for the application:

* With the Boot parent, Spring and Tomcat versions are fully controlled by the Boot version, whatever Vaadin module brings them. The Spring and Tomcat overrides that `vaadin-bom` or the starter had in some releases had no effect there, which is consistent with removing them in 9dd7c200.
* Without the Boot parent and without importing `spring-boot-dependencies`, each Vaadin module resolves the Spring version it was built with, so one application can mix Spring 7.0.7 and 7.0.8 or Boot 4.0.0 and 4.0.6.
* Importing `spring-boot-dependencies` instead of using the parent behaves differently: both BOMs are imports and the first one declared wins for every overlapping artifact, Tomcat and Spring included. See "Without the Spring Boot parent" below.

### Third party libraries Vaadin needs, with the Spring Boot parent

The Boot BOM manages between 1150 (Boot 2.7) and 1900 (Boot 4.1) artifacts, not only Spring. Its versions apply to every transitive dependency, so libraries that Vaadin needs and that Boot also manages are resolved to Boot's version, not to the version Vaadin was built and tested with. This can be an upgrade or a downgrade. Libraries Boot does not manage keep Vaadin's version.

Measured on the same trees (`vaadin`, `vaadin-spring-boot-starter`, `hilla`, `vaadin-dev` and the kits), comparing the resolution without and with the parent:

| Platform | Library | Vaadin resolves | With Boot parent | Brought by |
|---|---|---|---|---|
| 25.3.0, 25.4.0-alpha1 | Jackson 2 (`com.fasterxml.jackson.*`) | 2.22.1 | **2.21.5** (downgrade) | `hilla-typescript-generator` |
| 25.2.9, 25.3.0, 25.4.0-alpha1 | `kotlin-stdlib`, `kotlin-reflect` | 2.4.20 | **2.3.21** (downgrade) | `hilla-typescript-generator` |
| 25.1.13 | `kotlin-stdlib`, `kotlin-reflect` | 2.1.21 | 2.2.21 | `hilla-typescript-generator` |
| 24.9 to 25.4 | `jakarta.xml.bind-api` | 3.0.1 | 4.0.5 (major upgrade) | `swagger-core-jakarta` via `hilla-typescript-generator` |
| 25.0.13 | Jackson 2 | 2.21.2 | 2.21.4 | `hilla-typescript-generator` |
| 25.0.13 | `commons-lang3` | 3.20.0 | **3.19.0** (downgrade) | Hilla |
| 25.1.13, 25.2.9 | OpenTelemetry | 1.65.0 | **1.55.0 / 1.62.0** (downgrade) | `observability-kit-starter` |
| 25.0.13 | OpenTelemetry | 1.62.0 | **1.55.0** (downgrade) | `observability-kit-starter` |
| 24.9.22, 24.10.10 | OpenTelemetry | 1.62.0 | **1.49.0** (downgrade) | `observability-kit-starter` |
| 24.9.22, 24.10.10 | `commons-lang3` | 3.18.0 | **3.17.0** (downgrade) | `copilot` via `vaadin-dev` |
| 24.9.22, 24.10.10 | Netty | 4.1.137 / 4.1.136 | **4.1.135** (downgrade) | `copilot` via `vaadin-dev` |
| 24.10.10, 24.9.22 | Jackson 2 | 2.21.5 | **2.21.4** (downgrade) | `kubernetes-kit-starter` |
| 23.6.15 | Jackson 2 | 2.14.2 | **2.13.5** (downgrade) | `kubernetes-kit-starter` |
| 23.6.15 | `commons-lang3` | 3.18.0 | **3.12.0** (downgrade) | `kubernetes-kit-starter` |
| 23.6.15 | `commons-codec` | 1.19.0 | **1.15** (downgrade) | `kubernetes-kit-starter` |
| 23.6.15 | `oauth2-oidc-sdk`, `lang-tag` | 9.43.3, 1.7 | **9.35, 1.6** (downgrade) | `sso-kit-starter` |
| 14.14.7 | `commons-lang3` | 3.14.0 | **3.12.0** (downgrade) | `vaadin-spring-boot-starter` |
| 14.14.7 | `commons-codec` | 1.16.1 | **1.15** (downgrade) | `vaadin-spring-boot-starter` |
| 14.14.7 | `byte-buddy` | 1.14.8 | **1.12.23** (downgrade) | `vaadin-spring-boot-starter` |
| 14.14.7 | Jackson 2, `httpclient`, `httpcore` | 2.13.4, 4.5.13, 4.4.13 | 2.13.5, 4.5.14, 4.4.16 | `vaadin-spring-boot-starter` |
| all | `slf4j-api`, `jul-to-slf4j` | 1.7.32 to 2.0.17 | Boot version | several |
| all | `classmate`, `commons-logging`, `reactor-core`, `json-smart` | Vaadin version | Boot version (minor bumps) | several |

Jackson 3 (`tools.jackson.*`), the one Flow uses since 25.0, is the exception described above: Vaadin reaches `tools.jackson:jackson-bom` through `flow-bom`, whose parent `flow-project` declares the import, and in 25.2.9 `vaadin-bom` imports it directly as well. Because Boot only ever imports that BOM, Vaadin's version wins. In 25.1.13 and later both sides are at 3.1.5, in 25.0.13 Vaadin keeps 3.1.2 over Boot's 3.1.4. This is the one library on the classpath of a Spring Boot application whose version a Vaadin release can still move, which matters because it is also the library every Flow application parses browser input with, as shown next.

Libraries Boot does not manage and that therefore always keep Vaadin's version: `jsoup`, `asm`, `javassist`, `classgraph`, `commons-io`, `commons-compress`, `commons-fileupload2`, `ph-css`, `guava`, `javaparser`, `directory-watcher`, `jna`, `swagger-*`, `snakeyaml-engine`, `nimbus-jose-jwt`, among others. `oauth2-oidc-sdk` is managed by Boot 2.7 and Boot 4.1 but not by Boot 3.5.

Consequences:

* With the parent, the application runs Vaadin against third party versions chosen by Boot. Most differences are patch level, but some are downgrades below what the Vaadin module declares (Jackson 2 and Kotlin for Hilla in 25.2 to 25.4, OpenTelemetry for the observability kit in every series that has it, commons-lang3, commons-codec and Jackson 2 in 23.6 and 14.14).
* The downgrades are largest in 14.14 and 23.6 because Boot 2.7.18, the last open source 2.7 release, is from November 2023 while Vaadin kept updating its own dependencies after that.
* Vaadin does not test those combinations explicitly. In practice it works because Boot and Vaadin release on close schedules, but a newer Vaadin on an older Boot widens the gap.
* An application that needs Vaadin's version back sets the matching Boot property, for example `<jackson-2-bom.version>` (Boot 4, `<jackson-bom.version>` in Boot 2 and 3), `<kotlin.version>`, `<opentelemetry.version>`, `<netty.version>`, `<commons-lang3.version>` or `<tomcat.version>`. A `vaadin-bom` import cannot do it for libraries that Boot declares directly.

### Relevance for the vulnerability report

A vulnerability scan of a Vaadin release resolves dependencies without a Spring Boot parent, so it reports the versions Vaadin declares. For a Spring Boot application those versions only apply to libraries Boot does not manage. Findings can be split in three groups:

| Group | Version actually used by a Boot application | Who can fix it |
|---|---|---|
| Libraries Boot declares directly (Spring, Spring Security, Spring Data, Tomcat, Micrometer, slf4j, commons-lang3, commons-codec, Netty, Kotlin, OpenTelemetry, ...) | Boot's version, whatever Vaadin declares | The application, by upgrading Spring Boot or setting a Boot version property. A Vaadin release cannot change it |
| Libraries Boot manages through an imported BOM (Jackson 2 and 3) | `vaadin-bom`'s version if it imports that BOM, otherwise Boot's | Vaadin when `vaadin-bom` manages it, otherwise the application |
| Libraries Boot does not manage (jsoup, asm, guava, commons-io, javaparser, swagger, nimbus, ...) | Vaadin's version | Vaadin |

For 14.14 and 23.6 the first group is bound to Boot 2.7.18, which is end of life in open source. A Spring or Tomcat CVE in those series is not fixable from the Vaadin side for applications using the Boot parent, as the 23.6.15 starter shows: its forced Spring 5.3.32 and Tomcat 9.0.104 are replaced by 5.3.31 and 9.0.83.

The same reasoning applies to the Tomcat and logback entries of 25.1 to 25.3. They belong to the first group, so they do nothing for an application with the Boot parent, which is what every Spring starter uses. They take effect only for an application that does not inherit the parent, and in the logback case what they do there is hold the version down, since 25.2.9 asks for 1.5.35 while Boot 4.1.1 fixes 1.5.38.

### Jackson 3 is reachable in every Flow application

This deserves its own statement because it is easy to get wrong in the other direction, by assuming Jackson only concerns applications that expose Hilla endpoints.

Measured on `flow-server` 25.2.10 with `javap` over every class in the jar, counting constant pool references: 1951 to `tools.jackson.databind`, 79 to `tools.jackson.core`, and none at all to `com.fasterxml.jackson`. Per class, on the request path:

| Class | What it does | References to `tools.jackson` |
|---|---|---|
| `ServerRpcHandler` | parses every UIDL request the browser sends, in every Flow application | 58 |
| `UidlWriter` | writes every UIDL response | 73 |
| `JacksonUtils` | the shared helper | 211 |
| `PublishedServerEventHandlerRpcHandler` | invokes `@ClientCallable` methods, through `ObjectMapper`, `JsonNode` and `ArrayNode` | 93 |

So a Jackson 3 deserialization vulnerability is reachable in a plain Flow application with no Hilla, no endpoints and no `@ClientCallable`, because the ordinary UIDL round trip already goes through `tools.jackson.databind` on input the browser controls. `@ClientCallable` is one more route into the same library, not the boundary between affected and unaffected.

Combined with the precedence rules above, Jackson 3 is the unusual case where a finding is both reachable in every application and fixable by Vaadin, since Vaadin's BOM import wins over Boot's. Jackson 2, which arrives through the Hilla TypeScript generator and the Kubernetes Kit, is a separate question and has to be judged on its own.

### In practice

Take a typical Hilla application on 25.3, close to the official skeleton:

```xml
<parent>
  <groupId>org.springframework.boot</groupId>
  <artifactId>spring-boot-starter-parent</artifactId>
  <version>4.1.1</version>
</parent>

<dependencyManagement>
  <dependencies>
    <dependency>
      <groupId>com.vaadin</groupId>
      <artifactId>vaadin-bom</artifactId>
      <version>25.3.0</version>
      <type>pom</type>
      <scope>import</scope>
    </dependency>
  </dependencies>
</dependencyManagement>

<dependencies>
  <dependency><groupId>com.vaadin</groupId><artifactId>vaadin</artifactId></dependency>
  <dependency><groupId>com.vaadin</groupId><artifactId>vaadin-spring-boot-starter</artifactId></dependency>
  <dependency><groupId>com.vaadin</groupId><artifactId>hilla-spring-boot-starter</artifactId></dependency>
</dependencies>
```

There are two version lists: Boot's (about 1900 libraries) and Vaadin's (`vaadin-bom`). For each library on the classpath Maven decides like this:

| Case | Who decides | Example in this application |
|---|---|---|
| Boot declares it directly | **Boot, always** | Spring 7.0.9, Tomcat 11.0.24, slf4j 2.0.18, Jackson 2 at 2.21.5 |
| Boot only manages it through a BOM it imports, and Vaadin also reaches it through a BOM | **Vaadin** | Jackson 3 (`tools.jackson`) |
| Boot does not manage it | **Vaadin**, the version written in its POM | jsoup, asm, guava, javaparser, commons-io |

So in this application:

* All of Spring runs at Boot's version, whatever `vaadin-spring` or Hilla declare. This is the intended behavior.
* Tomcat runs at Boot's version. If `vaadin-bom` tries to force another one for a CVE, it is ignored, as happened in 25.3.0 with 11.0.25.
* Jackson 3 runs at Vaadin's version. Flow needs it and Vaadin wins here. Today both versions match, in 25.0.13 they did not.
* Jackson 2 and Kotlin, used by the Hilla TypeScript generator, run at Boot's version. Hilla asks for Jackson 2.22.1 and gets 2.21.5, asks for Kotlin 2.4.20 and gets 2.3.21, so it runs with older libraries than it requested.
* jsoup, guava and similar run at Vaadin's version because Boot does not know them.

**Does it show?** Rarely. Most differences are patch level and libraries are backwards compatible. When it breaks, it does not break at compile time but at runtime, with a `NoSuchMethodError` or `ClassNotFoundException`: Vaadin calls a method that exists in the version it asked for but not in the one Boot supplied. Downgrades, such as Jackson 2 and Kotlin for Hilla, are the risky case.

**How to see what you got:**

```
mvn dependency:tree -Dverbose -Dincludes=com.fasterxml.jackson.core
```

It prints lines such as `jackson-databind:2.21.5 (version managed from 2.22.1)`. "managed from" means that someone, normally Boot, replaced the version Vaadin asked for.

**How to fix it if something breaks:** change the parent's property instead of adding another dependency:

```xml
<properties>
  <jackson-2-bom.version>2.22.1</jackson-2-bom.version>
  <kotlin.version>2.4.20</kotlin.version>
</properties>
```

Overriding the version through `vaadin-bom` or through another imported BOM in your own `dependencyManagement` does not work for libraries Boot declares directly, Boot still wins. What works is the property, or declaring the dependency with an explicit version in your own `<dependencies>`.

**Rule of thumb:** with the Boot parent, Boot controls everything it knows (Spring, the server, logging, Jackson 2, Kotlin, Netty and so on). Vaadin only controls what Boot does not know, plus Jackson 3. When upgrading Vaadin, upgrade Spring Boot to the version that Vaadin release was built with (`spring.boot.version` in the platform `pom.xml`, 4.1.1 for 25.3). Then both lists agree and there are no surprises.

### Without the Spring Boot parent

A Vaadin Spring Boot application does not need `spring-boot-starter-parent`. This is the usual situation when a company already has its own corporate parent POM. The parent is a convenience, and what it provides can be declared by hand:

| The parent provides | Without the parent |
|---|---|
| Boot's version list | Import `spring-boot-dependencies` in `dependencyManagement` |
| `spring-boot-maven-plugin` configured with the `repackage` goal | Declare the plugin version and the `repackage` execution |
| `-parameters` for the compiler (Spring and Hilla read parameter names) | `<parameters>true</parameters>` in `maven-compiler-plugin` |
| Java release, encoding, filtering of `application.properties` | Configure them if needed |

```xml
<dependencyManagement>
  <dependencies>
    <dependency>
      <groupId>org.springframework.boot</groupId>
      <artifactId>spring-boot-dependencies</artifactId>
      <version>4.1.1</version>
      <type>pom</type>
      <scope>import</scope>
    </dependency>
    <dependency>
      <groupId>com.vaadin</groupId>
      <artifactId>vaadin-bom</artifactId>
      <version>25.3.0</version>
      <type>pom</type>
      <scope>import</scope>
    </dependency>
  </dependencies>
</dependencyManagement>

<build>
  <plugins>
    <plugin>
      <groupId>org.apache.maven.plugins</groupId>
      <artifactId>maven-compiler-plugin</artifactId>
      <configuration><parameters>true</parameters></configuration>
    </plugin>
    <plugin>
      <groupId>org.springframework.boot</groupId>
      <artifactId>spring-boot-maven-plugin</artifactId>
      <version>4.1.1</version>
      <executions>
        <execution><goals><goal>repackage</goal></goals></execution>
      </executions>
    </plugin>
    <plugin>
      <groupId>com.vaadin</groupId>
      <artifactId>vaadin-maven-plugin</artifactId>
      <version>25.3.0</version>
      <executions>
        <execution><goals><goal>build-frontend</goal></goals></execution>
      </executions>
    </plugin>
  </plugins>
</build>
```

`vaadin-dev` declared as optional is still left out of the executable jar, because that is done by the `repackage` goal of the plugin, not by the parent.

**What changes is the BOM order.** With the parent, Boot always wins for what it declares directly. Without it, both BOMs are imports and, for every library managed by both, the one declared first wins. Measured with `vaadin-spring-boot-starter` and `hilla-spring-boot-starter` on 25.3.0 and Boot 4.1.1:

| Library | With parent | Boot BOM first | `vaadin-bom` first |
|---|---|---|---|
| Spring, Spring Security | 7.0.9, 7.1.1 | same | same |
| Tomcat | 11.0.24 | 11.0.24 | **11.0.25** (the `vaadin-bom` override) |
| slf4j | 2.0.18 | 2.0.18 | **2.0.17** (the `slf4j-bom` imported by `vaadin-bom`) |
| Jackson 3 | 3.1.5 | 3.1.5 | 3.1.5 |
| Jackson 2, Kotlin | 2.21.5, 2.3.21 | same | same |

Spring is the same in all three because in 25.3.0 the `vaadin-bom` override matches Boot's version. Jackson 2 and Kotlin do not change because `vaadin-bom` does not manage them. From 25.4 `vaadin-bom` no longer manages Spring or Tomcat, so the order only matters for slf4j and Jackson.

Recommendation: import `spring-boot-dependencies` first. The result is then the same as with the parent, except for Jackson 3, where with the parent Vaadin wins. Import `vaadin-bom` first only to let Vaadin's overrides win over Boot, which is exactly what the parent prevents.

### Spring declared but not exported

These modules use Spring but keep it out of the application's classpath. They are listed for completeness, the table above does not include them.

* `vaadin-spring`: `spring-boot-starter-web(mvc)` and `vaadin-dev-server` provided in every series. Spring Security (config, web, oauth2), `spring-data-commons`, `flow-data`, configuration processors and devtools optional in every series. From 25.4 also `spring-webmvc` provided and `spring-websocket`, `hibernate-validator` optional.
* `hilla-endpoint`: `spring-web`, `spring-webmvc`, `spring-boot-autoconfigure`, `spring-boot-webmvc`, `spring-boot-data-commons`, `spring-data-jpa` provided. `vaadin-spring` provided and optional from 25.0.
* `hilla-spring-boot-starter`: `vaadin-spring-boot-starter` provided.
* SSO Kit starters: `vaadin-spring` and `hilla-endpoint` provided.

## 4. Timeline of Spring scope changes

Obtained by reading the scope of every Spring dependency in the POMs of each release branch of flow, platform, hilla, flow-components and the kits, keeping only the branches where something changes. `compile` reaches the application, `provided` and `optional` do not.

### Flow: vaadin-spring

| Since | Change |
|---|---|
| 23.0 | Baseline: `spring-webmvc`, `spring-websocket` and `hibernate-validator` compile. `spring-boot-starter-web` provided. Spring Security, `spring-data-commons` and the configuration processors optional |
| 23.3 | `spring-security-oauth2-client` added as optional |
| 24.2 | `spring-boot-devtools` added as optional |
| 25.0 | `spring-boot-starter-web` replaced by `spring-boot-starter-webmvc`, the Boot 4 rename, still provided |
| **25.4** | **`spring-webmvc` compile to provided. `spring-websocket` and `hibernate-validator` compile to optional** (b57616af12). The only real scope change in the history of the module |

### Platform starters

| Since | `vaadin-spring-boot-starter` |
|---|---|
| 14.14 | `vaadin-spring` and `spring-boot-starter-web` compile |
| 23.4 | `spring-web` and `spring-webmvc` (and Tomcat) added at compile scope to force versions with CVE fixes (cba0a8e1). Kept until 23.6 |
| 24.0 | Those forced declarations removed |
| 24.4 | `hilla` added at compile scope (Hilla joins the platform) |
| 25.0 | `hilla` removed. `spring-boot-starter-web` replaced by `spring-boot-starter-webmvc` |
| 25.4 | `spring-boot-starter-websocket` and `spring-boot-starter-validation` added at compile scope to compensate for the Flow change |

`hilla-spring-boot-starter` existed in three periods: in platform from 23.0 to 24.1 (`vaadin-spring` and `spring-boot-starter-web` compile), in the Hilla repository in 24.2 and 24.3, and again in platform from 25.0 (`hilla` compile, Vaadin starter provided).

### Hilla: hilla-endpoint

| Since | Change |
|---|---|
| Hilla 2.0 (24.0) | `spring-websocket`, `spring-security-core`, `spring-data-commons` compile. `spring-web`, `spring-webmvc`, `spring-boot-autoconfigure` provided |
| Hilla 2.5 (24.3) | `spring-core`, `-beans`, `-context`, `-aop`, `-expression` added at compile scope. `spring-data-jpa` provided |
| 24.4 | Artifact `endpoint` renamed to `hilla-endpoint`, scopes unchanged |
| 25.0 | `spring-boot-webmvc`, `spring-boot-data-commons` and `vaadin-spring` (also optional) added as provided |
| 25.4 | No change. The eight Spring libraries remain compile |

### flow-components

| Since | Change |
|---|---|
| 24.7 | `vaadin-combo-box-flow` and `vaadin-grid-flow` add `spring-data-commons` at **compile** scope (and `vaadin-spring` optional). `crud` and `grid-pro` add it as provided |
| 25.0 | `spring-data-commons` compile to optional in combo box and grid |
| 25.1 | AI components add `spring-ai-*` as optional. Moved to `vaadin-ai-core-flow` in 25.3, still optional |

This is why in 24.7 to 24.10 even a Flow application without Spring received `spring-data-commons`.

### Kits

| Kit (platform) | Change |
|---|---|
| SSO Kit 2.2 (24.2) | `vaadin-spring` compile to provided. Spring Security (config, oauth2-client, oauth2-jose) and `spring-boot-autoconfigure` remain compile in every version |
| SSO Kit 4.0 (25.0) | `spring-boot-security-oauth2-client` added at compile scope |
| Kubernetes Kit, all | `vaadin-spring` and `spring-boot-autoconfigure` compile. 3.0 (25.0) only renames the optional Redis dependency |
| Observability Kit 5.0 (25.3) | New `observability-kit-spring` with `spring-context` and `vaadin-spring` compile, `spring-web` optional. The starter adds `spring-boot-autoconfigure` and `spring-boot-starter-micrometer-metrics` at compile scope |
| Observability Kit 25.4 | `spring-context` compile to optional, `spring-web` compile in the starter |

### Summary per series

* 14.14: Spring comes only from `vaadin-spring` and the starter.
* 23.4 to 23.6: the starter also forces Spring web and Tomcat versions.
* 24.0 to 24.3: Hilla 2 brings its own Spring at compile scope, Spring core included since 2.5.
* 24.4 to 24.10: the starter brings Hilla. From 24.7 the combo box and grid components bring `spring-data-commons`.
* 25.0: Hilla leaves the starter and `spring-data-commons` becomes optional in the components. First big cut.
* 25.4: `vaadin-spring` stops exporting Spring. Second big cut. Hilla and the kits have not changed.

## 5. Flow: vaadin-spring

| Dependency | 24.9, 24.10 | 25.0 to 25.3 | main |
|---|---|---|---|
| `spring-boot-starter-web(mvc)` | provided (web) | provided (webmvc) | provided |
| `spring-webmvc` | compile | compile | **provided** |
| `spring-websocket` | compile | compile | **optional** |
| `hibernate-validator` | compile | compile | **optional** |
| `reflections`, `javassist` | compile | removed | removed |
| security, oauth2, data-commons, flow-data, devtools | optional | optional | optional |
| `vaadin-dev-server` | provided | provided | provided |

The main change is b57616af12 (2026-09-25, "feat(spring)!: stop exporting Spring dependencies at compile scope"). Without `spring-boot-starter-websocket` push falls back to long polling and a warning is logged at startup. The platform starter compensates by declaring websocket and validation, so only applications that use `vaadin-spring` directly need to add them.

Other Flow module changes:

* `flow-server` 24 to 25.0: Jackson 2 replaced by Jackson 3 (`tools.jackson`). commons-io, commons-compress, fileupload, ph-css, gwt-elemental and throw-if-servlet3 removed. `license-checker` becomes provided.
* `flow-server` 25.0 to 25.3: `signals` and `asm` removed.
* `vaadin-dev-server`: `flow-build-tools` added in 25.0, `flow-devloop-daemon` in 25.3.
* main: the Quarkus extension now lives in Flow (`vaadin-quarkus/`, c077c36a19).

### Runtime detection of optional pieces

* Hilla: `EndpointRequestUtil.isHillaAvailable()` checks `com.vaadin.hilla.EndpointController` by reflection and caches the result. `FrontendUtils.isHillaUsed` additionally requires Hilla views in the frontend folder. The Maven plugin looks for the same class on the project classpath. Spring security matchers for Hilla are only added when it is available.
* Dev server: `DevModeHandlerManager` is resolved through `Lookup` and is empty when `vaadin-dev-server` is not on the classpath.
* Spring features: `@ConditionalOnClass` in `SpringBootAutoConfiguration`, `SpringSecurityAutoConfiguration` and `VaadinApplicationConfiguration`.

## 6. Hilla: hilla-endpoint

* 25.0: adds `vaadin-spring` as provided and optional, `signals` compile, Jackson 3.
* 25.3 and main: adds `vaadin-dev-server` as provided and optional, `signals` removed from endpoint.
* Spring web modules (`spring-web`, `spring-webmvc`, `spring-boot-autoconfigure`, `spring-boot-webmvc`, `spring-data-jpa`) are provided in every series.
* Still compile in main: `spring-websocket`, `spring-context`, `spring-beans`, `spring-core`, `spring-aop`, `spring-expression`, `spring-security-core`, `spring-data-commons`, `reactor-core`, `atmosphere-runtime`.

Hilla does not follow the Flow main change yet. A Hilla application still receives Spring artifacts from Hilla at compile scope, with whatever version Maven resolves unless Spring Boot manages it.

## 7. SSO Kit

Platform ships 3.2.4 in 24.10, 4.0.2 in 25.0 and 4.2.0 in 25.3 and main.

| Module | 3.2 | 4.1, main (4.2) |
|---|---|---|
| `sso-kit-core` | `jakarta.servlet-api` compile, spring-security oauth2 jose, config and client compile, `json-smart` forced | same without `json-smart` |
| `sso-kit-starter`, `sso-kit-starter-hilla` | core, `vaadin-spring` provided, `license-checker`, `spring-boot-autoconfigure` (`hilla-endpoint` provided) | adds `spring-boot-security-oauth2-client` |

Observations:

* `jakarta.servlet-api` at compile scope would end up in `WEB-INF/lib` of a WAR and appears in dependency trees and the SBOM.
* Spring Security is compile scope with no version managed by the kit, so it depends on the application's Spring Boot BOM now that `vaadin-bom` no longer manages Spring.

## 8. Platform SBOM

`scripts/generateAndCheckSBOM.js` installs the platform with `-Poss,ee`, generates CycloneDX SBOMs with `cyclonedx-maven-plugin:makeAggregateBom` for `vaadin-core-sbom` and `vaadin-platform-sbom` plus `@cyclonedx/cyclonedx-npm` for the frontend, and scans them with bomber (osv and ossindex), `osv-scanner` and OWASP `dependency-check`. Licenses are checked against a whitelist and known false positives are filtered through `cveWhiteList`.

The second column is about what the released `vaadin-bom` of that series fixes, which is not the same as what the branch fixes today, since several entries were removed from a branch after its latest release was cut.

| Series | Spring related roots in the SBOM modules | Third party versions the released `vaadin-bom` fixes |
|---|---|---|
| 24.10 | `vaadin-spring-boot-starter` | no Spring, no Tomcat |
| 25.0 | `vaadin-spring-boot-starter`, `hilla-spring-boot-starter` | no Spring, no Tomcat |
| 25.1 | same starters | **Tomcat** 11.0.25 |
| 25.2 | `vaadin-spring`, `hilla` (ae651a68) | **Tomcat** 11.0.25, **logback** 1.5.35, both Jackson BOMs |
| 25.3 | `vaadin-spring`, `hilla` (3b474928) | **Tomcat** 11.0.25, plus **Spring Framework** 7.0.9 and **Micrometer** 1.17.1 by BOM import |
| main (25.4.0-alpha1) | `vaadin-spring`, `hilla` (9dd7c200) | none, only `slf4j-bom` |

Consequences:

* Up to 25.1 the SBOM reported Tomcat and the whole Boot web starter of the build's Boot version as if Vaadin shipped them.
* From 25.2 they are gone because `vaadin-spring` declares them provided. In main `spring-webmvc`, `spring-websocket` and `hibernate-validator` also leave the `vaadin-spring` tree.
* Spring artifacts still reach the SBOM through Hilla (websocket, context, security-core, data-commons) and the kits (SSO Kit oauth2 client, plus the kubernetes, appsec and observability starters). Spring CVEs that Spring Boot manages in applications can still show up there.
* 25.1, 25.2 and 25.3 all still declare Tomcat versions in their released `vaadin-bom`, and 25.3.0 additionally imports `spring-framework-bom`. As shown in section 3 that only reaches applications without the Spring Boot parent, because with the parent Boot's versions win. Only 25.4 has dropped them entirely.

## 9. Starters

The branches are named after the minor, `v24.9`, `v25.0` up to `v25.4`. There is no plain `v25` branch, and the column below was read on `v25.3` and `v25.4`, which agree.

| Starter | v24 | v25 (v25.0, v25.3, v25.4) |
|---|---|---|
| skeleton-starter-flow-spring | Boot 3.5, `vaadin` + starter, `prepare-frontend`, `production` profile excluding `vaadin-dev` from `vaadin-core` | Boot 4.0 or 4.1, `vaadin` + starter + `vaadin-dev` optional, `build-frontend` always, no production profile |
| skeleton-starter-hilla-react | same as flow-spring (Hilla came with the starter) | adds `hilla-spring-boot-starter`, `vaadin-dev` optional |
| skeleton-starter-kotlin-spring | `vaadin-core` + starter, production profile | `vaadin-dev` optional, no profile |
| skeleton-starter-flow (WAR, Jetty) | `vaadin` excluding `hilla-dev`, production profile | `vaadin-dev` optional (`maven-war-plugin` does not package optional dependencies), `development` profile making it non optional for IDE or server deployments |
| skeleton-starter-flow-cdi (WAR, TomEE, WildFly) | `vaadin` excluding `hilla-dev`, production profile | `production` profile active by default, `vaadin-dev` only with `-Pdevelopment` |
| base-starter-flow-quarkus | `vaadin-quarkus-extension`, production profile with exclusion | extension only, no `vaadin-dev`, no profile |
| base-starter-spring-gradle | `vaadin-spring-boot-starter` | `developmentOnly('spring-boot-devtools', 'com.vaadin:vaadin-dev')` |

Observations:

* The three Spring skeleton starters (`flow-spring`, `hilla-react`, `kotlin-spring`) all inherit `spring-boot-starter-parent` and declare `spring-boot-starter-validation`, `spring-boot-devtools` and `spring-boot-starter-test` themselves. Validation is redundant from 25.4, since the platform starter brings it, but harmless.
* `walking-skeleton`, which is what start.vaadin.com hands a new user, is the exception: on `v25.3-flow` and `v25.4-flow` it inherits the same parent but declares `spring-boot-starter-data-jpa` and `spring-boot-starter-test`, not validation and not devtools. Any claim of the form "every starter declares X" should be checked against it.
* `skeleton-starter-flow` and `skeleton-starter-flow-cdi` appear in the table for completeness but are not Spring applications: on `v25` they have no parent and declare no Spring dependency at all.
* The Quarkus codestart template in flow main (`vaadin-quarkus/runtime/src/main/codestarts/quarkus/flow-codestart/base/pom.xml.tpl.qute`) still excludes `vaadin-dev` from `vaadin`, an exclusion with no effect since 25.0.
* base-starter-flow-quarkus v25 does not declare `vaadin-dev`. How dev mode behaves under `quarkus:dev` without it was not verified.
* v25 starters use three strategies for `vaadin-dev`: optional (Spring, Kotlin, Jetty), a `development` profile (CDI) and `developmentOnly` (Gradle).
* Several demo repositories still declare `vaadin-dev` at compile scope, which ships it in production jars: ce-demo, k8s-demo-app, hilla-crm-tutorial, designer-tutorial and releases-graph. releases-graph also keeps the v24 exclusion from `vaadin-core`, which no longer has any effect.

## 10. Summary

* 24.x: Vaadin brought everything (dev tools and Hilla) and production builds excluded what was not needed.
* 25.0: inverted. Development tools and Hilla are opt in. The application declares `vaadin-dev` as optional and Spring Boot or the war plugin leaves it out of the package.
* 25.2 and 25.3: Spring and Tomcat leave the SBOM, because `vaadin-spring` declares them provided. They have not left `vaadin-bom` yet in any released artifact of those series, which still fixes Tomcat 11.0.25, and 25.3.0 still imports `spring-framework-bom`. Only 25.4 fixes nothing.
* main: `vaadin-spring` stops exporting Spring. The platform starter compensates, but Hilla and SSO Kit still export Spring at compile scope. Aligning them with Flow is the logical next step.
* Spring sources in 25.4, in short: Flow core artifacts bring none, `vaadin-spring` brings none, `vaadin-spring-boot-starter` brings it only through Boot starters, while `hilla-endpoint` (eight Spring libraries), SSO Kit (Spring Security) and the kubernetes and observability kits (Boot auto configuration, micrometer, `spring-web`) still declare Spring libraries at compile scope.

## 11. Measuring a release: what the reference application must look like

The SBOM of section 8 answers "what does Vaadin ship". A customer arrives with a different question, "what is on my classpath", and the two have different answers, so whatever application is built to reproduce a customer's scan has to be shaped like a customer's application.

**It has to inherit `spring-boot-starter-parent`.** Every Spring starter does, from `skeleton-starter-flow-spring` to the `walking-skeleton` that start.vaadin.com emits. An application without it resolves `vaadin-bom`'s entries instead of Boot's, and the result is wrong in both directions. Measured on 25.2.9:

| | logback-core | tomcat-embed-core |
|---|---|---|
| no parent | 1.5.35 | 11.0.25 |
| `spring-boot-starter-parent` 4.1.1 | **1.5.38** | **11.0.24** |

Both are entries the released `vaadin-bom` 25.2.9 fixes directly, so without a parent they win, and with the parent Boot's win instead. Neither pair of numbers is wrong in itself, they answer different questions, but only the second describes what a customer runs.

**Importing `spring-boot-dependencies` gives the same numbers, but it is the weaker choice for a measurement.** It only matches while that import is declared before `vaadin-bom`, which is setup B above. Swap the two entries, which is B', and Tomcat silently goes back to 11.0.25 and slf4j to 2.0.17. The parent has no ordering question, and it is also what the starters do.

**Reading a finding still needs the three groups of section 3.** For a Spring Boot application:

* A Spring, Tomcat, logback, slf4j, Netty, Kotlin or OpenTelemetry finding is owned by the application's Boot version. A Vaadin release cannot move it, and a `vaadin-bom` entry that claims to is inert for anyone using the parent.
* A Jackson 3 finding is owned by Vaadin, and it is reachable in every Flow application, not only in ones with Hilla endpoints.
* A jsoup, asm, guava, commons-io, javaparser, swagger or nimbus finding is owned by Vaadin.

**One honest limitation.** A Spring shaped reference application does not describe a Quarkus, CDI or plain servlet deployment, where no Boot BOM is present and the versions Vaadin declares are the ones that actually run. `skeleton-starter-flow` and `skeleton-starter-flow-cdi` are real applications of that kind. The Spring shape is the right default because it is overwhelmingly the common case, but a finding in the first group above reads differently for those users.

