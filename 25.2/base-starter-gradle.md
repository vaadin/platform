issue: https://github.com/vaadin/flow/issues/24204
repo: vaadin/flow
title: PiT 25.2: MalformedURLException for CSS resources when running WAR with Jetty 12
labels: bug

---

### Description of the bug

When running the production WAR of `base-starter-gradle` with Jetty 12 (`jetty-ee10-runner`), Vaadin's `VaadinServletService.getStaticResource()` passes relative paths (without leading `/`) to `WebAppContext.getResource()`, which Jetty 12 rejects as `MalformedURLException`.

```
WARN com.vaadin.flow.server.VaadinServletService - Error finding resource for 'lumo/lumo.css'
java.net.MalformedURLException: lumo/lumo.css
    at org.eclipse.jetty.ee10.webapp.WebAppContext.getResource(WebAppContext.java:358)
    ...
    at com.vaadin.flow.server.VaadinServletService.getStaticResource(VaadinServletService.java:338)
```

Same error for `styles.css`. The page returns HTTP 200 and includes Lumo references in HTML, but the stylesheets fail to resolve.

This also affects the README of `base-starter-gradle` which recommends `jetty-runner-11.0.15.jar` (Jetty 11). Jetty 11 uses `javax.servlet` while Vaadin 25 requires `jakarta.servlet` (Jetty 12+). With Jetty 11 the same resource error occurs but is silently handled differently.

### Expected behavior

CSS resources should load correctly when running the production WAR with Jetty 12 runner.

### Minimal reproducible example

```bash
git clone git@github.com:vaadin/base-starter-gradle.git
cd base-starter-gradle
git checkout v25
# Build production WAR
./gradlew clean build
# Download Jetty 12 EE10 runner
cd build/libs/
curl -sO https://repo1.maven.org/maven2/org/eclipse/jetty/ee10/jetty-ee10-runner/12.0.34/jetty-ee10-runner-12.0.34.jar
# Run the WAR
java -jar jetty-ee10-runner-12.0.34.jar base-starter-gradle.war
# Open http://localhost:8080 and check browser console for CSS loading errors
```

Note: the README currently recommends `jetty-runner-11.0.15.jar` which is Jetty 11. That version is incompatible with Vaadin 25 (javax.servlet vs jakarta.servlet) and should be updated to `jetty-ee10-runner` 12.x.

### Versions

- Vaadin / Flow version: 25.1.3 (also reproducible with 25.2.0-alpha2)
- Jetty: 12.0.34 (jetty-ee10-runner)
- Java: 21
