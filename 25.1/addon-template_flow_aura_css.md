issue: https://github.com/vaadin/flow/issues/23801
repo: vaadin/flow
title: PiT 25.1: MalformedURLException for 'aura/aura.css' when no AppShellConfigurator is present
labels: bug

---

### Description of the bug

In Vaadin 25.1, when an application does not define an `AppShellConfigurator` (and therefore has no `@Theme` annotation), Flow defaults to the Aura theme and tries to check if `aura/aura.css` exists via `VaadinService.isResourceAvailable()`. However, it passes a **relative path** (`aura/aura.css`) to `ServletContext.getResource()`, which requires an absolute path starting with `/`.

This causes a `java.net.MalformedURLException` logged as a WARN on every page request:

```
WARN com.vaadin.flow.server.VaadinServletService - Error finding resource for 'aura/aura.css'
java.net.MalformedURLException: aura/aura.css
    at org.eclipse.jetty.ee11.webapp.WebAppContext.getResource(WebAppContext.java:352)
    at com.vaadin.flow.server.VaadinServletService.getResourceInServletContext(VaadinServletService.java:287)
    at com.vaadin.flow.server.VaadinServletService.getResource(VaadinServletService.java:268)
    at com.vaadin.flow.server.VaadinService.isResourceAvailable(VaadinService.java:2588)
    at com.vaadin.flow.server.AppShellRegistry.createSettings(AppShellRegistry.java:245)
    at com.vaadin.flow.server.AppShellRegistry.modifyIndexHtml(AppShellRegistry.java:330)
    at com.vaadin.flow.server.communication.IndexHtmlRequestHandler.synchronizedHandleRequest(IndexHtmlRequestHandler.java:163)
```

The warning fires on every page load (3 times per request in testing). While it doesn't break the application, it pollutes the logs and suggests a broken resource resolution path.

This does **not** happen in 25.0.x, where the default theme was Lumo.

### Conditions to reproduce

- Vaadin 25.1.0-beta1
- No `AppShellConfigurator` class in the project (no explicit `@Theme`)

### Expected behavior

Flow should either:
1. Pass an absolute path (`/aura/aura.css`) to `ServletContext.getResource()`, or
2. Prefix the path with `/` in `VaadinServletService.getResourceInServletContext()` before delegating to the servlet context

### Minimal reproducible example

```bash
# addon-template has no AppShellConfigurator
git clone https://github.com/vaadin/addon-template.git
cd addon-template
perl -pi -e 's|(<vaadin.version>)[^<]+|${1}25.1.0-beta1|' pom.xml
mvn jetty:run
# Open http://localhost:8080/ and check server logs for the WARN
```

Also reproducible with `archetype-jetty` if the `AppShell` class is deleted:

```bash
mvn -ntp -q -B archetype:generate -DarchetypeGroupId=com.vaadin -DarchetypeArtifactId=vaadin-archetype-application -DarchetypeVersion=LATEST -DgroupId=com.vaadin.starter -DartifactId=archetype-jetty
cd archetype-jetty
# Delete the AppShell class so there's no @Theme annotation
rm src/main/java/com/vaadin/starter/AppShell.java
mvn jetty:run
# Open http://localhost:8080/ and check server logs
```

### Versions

- Vaadin / Flow version: 25.1.0-beta1 (does not happen with 25.0.6)
- Servlet container: Jetty 12.1 (likely all containers)
