issue: https://github.com/vaadin/flow/issues/25269
repo: vaadin/flow
title: "PiT 25.3: Production jar fails to start, UnsupportedOperationException in I18NUtil.getJarFile"
labels: bug

---

### Description of the bug

A Spring Boot application built for production starts failing at servlet init when the version is bumped to 25.3-SNAPSHOT. The production build itself completes, the failure happens when running the executable jar:

```
java.lang.UnsupportedOperationException: Path not associated with default file system.
	at java.base/java.nio.file.Path.toFile(Path.java:772)
	at com.vaadin.flow.i18n.I18NUtil.getJarFile(I18NUtil.java:222)
	at com.vaadin.flow.i18n.I18NUtil.getTranslationFiles(I18NUtil.java:153)
	at com.vaadin.flow.i18n.I18NUtil.getDefaultTranslationLocales(I18NUtil.java:99)
	at com.vaadin.flow.di.DefaultInstantiator.getI18NProviderInstance(DefaultInstantiator.java:121)
	at com.vaadin.flow.di.DefaultInstantiator.getI18NProvider(DefaultInstantiator.java:97)
	at com.vaadin.flow.spring.SpringInstantiator.getI18NProvider(SpringInstantiator.java:111)
	at com.vaadin.flow.server.VaadinService.createRequestHandlers(VaadinService.java:503)
	at com.vaadin.flow.server.VaadinService.init(VaadinService.java:247)
	at com.vaadin.flow.server.VaadinServlet.init(VaadinServlet.java:134)
```

The servlet never initializes, so Tomcat does not start and the application exits:

```
org.springframework.context.ApplicationContextException: Failed to start bean 'webServerStartStop'
Caused by: org.springframework.boot.web.server.WebServerException: Unable to start embedded Tomcat server
```

`I18NUtil.getJarFile` resolves the jar of a `jar:` resource with:

```java
return Paths.get(URI.create(jarUrl)).toFile();
} catch (IllegalArgumentException | FileSystemNotFoundException e) {
```

In a Spring Boot executable jar the resource URL uses Spring's `nested:` scheme, so `Paths.get` returns a `Path` that does not belong to the default file system and `Path.toFile()` throws `UnsupportedOperationException`. That exception is not in the catch list, so it propagates out of servlet init.

Development mode is unaffected: classpath resources are plain directories there, so this branch is not taken.

### Expected behavior

The application starts in production mode. Translation lookup either resolves the nested jar or skips it and falls back, as it does for the other unresolvable cases already handled in `getJarFile`.

### Minimal reproducible example

```bash
curl -s -f 'https://start.vaadin.com/dl?&preset=default&projectName=default' -o default.zip
unzip -q default.zip
cd default
perl -pi -e 's|(\s*<vaadin.version>)[^\s]+(</vaadin.version>)|${1}25.3-SNAPSHOT${2}|g' pom.xml
mvn -ntp -B clean install -Pproduction
java -Dserver.port=8080 -Dvaadin.productionMode -jar target/*.jar
```

The build succeeds, the last command fails with the stack trace above.

Replacing `25.3-SNAPSHOT` with `25.3.0-alpha8` in the same steps starts normally, verified locally.

### Versions

- Vaadin / Flow version: 25.3-SNAPSHOT and Flow 25.3.0-alpha8
- Last working version: Flow 25.3.0-alpha7, shipped in platform 25.3.0-alpha8
- Introduced by: #25157, commit cad481fa, 2026-08-10, "decode percent-encoded paths when looking up translation files"
- Not affected: the 25.2 and 25.1 branches, the commit was not cherry-picked there, so 25.2.x applications keep working
- Affects any Spring Boot application running from an executable jar. Quarkus, Gradle `run` and the Jetty archetype are unaffected. 33 of the 67 starters in PiT run 32359136420 fail with this single error
- Reproduced on both Linux (CI) and macOS
