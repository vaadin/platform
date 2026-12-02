repo: vaadin/testbench-demo
title: PiT 25.2: Production build with integration tests fails
labels: bug

---

### Description of the bug

When upgrading `vaadin.version` to `25.2.0-alpha2`, the production build with integration tests fails:

```
mvn clean install -Pproduction -Pit
```

The build fails within seconds (~6s), suggesting a dependency resolution or plugin configuration error. DEV mode with 25.2.0-alpha2 works correctly (the calculator app renders and functions).

### Expected behavior

Production build with integration tests should pass with 25.2.0-alpha2, as it does with 25.1.3.

### Minimal reproducible example

```bash
git clone git@github.com:vaadin/testbench-demo.git
cd testbench-demo
git checkout v25
# Upgrade vaadin.version to 25.2.0-alpha2
perl -pi -e 's|(<vaadin.version>)[^<]+(</vaadin.version>)|${1}25.2.0-alpha2${2}|g' pom.xml
# Add prereleases repo
perl -pi -e 's|(\s*)(<repositories>)|$1$2\n$1$1<repository><id>v</id><url>https://maven.vaadin.com/vaadin-prereleases</url></repository>|' pom.xml
# Production build with integration tests
mvn -ntp -B clean install -Pproduction -Pit -Dcom.vaadin.testbench.Parameters.headless=true
```

### Versions

- Vaadin / Flow version: 25.2.0-alpha2
