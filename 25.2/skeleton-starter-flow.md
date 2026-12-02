issue: https://github.com/vaadin/testbench/issues/2219
repo: vaadin/testbench
title: PiT 25.2: JUnit Platform version conflict between testbench-core-junit5 and JUnit 6
labels: bug

---

### Description of the bug

When running integration tests with Vaadin 25.2.0-alpha3, `maven-failsafe-plugin` fails with a JUnit version conflict:

```
NoClassDefFoundError is likely caused by the versions of JUnit jars 
on the classpath/module path not being properly aligned.

- org.junit.jupiter.api: 6.0.3
- org.junit.jupiter.engine: 6.0.3
- org.junit.platform.commons: 6.0.3
- org.junit.platform.engine: 1.14.0
- org.junit.platform.launcher: 6.0.3
```

`vaadin-testbench-core-junit5` (10.2.0-alpha3) declares a dependency on `junit-platform-engine:1.14.0` (JUnit 5). The rest of the project uses JUnit 6.0.3. Maven resolves the conflict in favor of `1.14.0` because it's higher in the dependency tree:

```
vaadin-testbench-junit6:25.2.0-alpha3
  -> vaadin-testbench-core-junit6:10.2.0-alpha3
    -> vaadin-testbench-core-junit5:10.2.0-alpha3
      -> junit-platform-engine:1.14.0    <-- JUnit 5, wins Maven resolution
```

While `junit-jupiter-engine:6.0.3` also brings `junit-platform-engine:6.0.3`, it is "omitted for conflict" by Maven.

### Expected behavior

All JUnit Platform dependencies should be aligned to 6.0.3 when using `vaadin-testbench-junit6`.

### Suggested fix

Either:
- Update `vaadin-testbench-core-junit5` to depend on `junit-platform-engine:6.0.3`
- Or add `junit-platform-engine:6.0.3` to the `vaadin-bom` `<dependencyManagement>` to force the correct version

### Minimal reproducible example

```bash
git clone git@github.com:vaadin/skeleton-starter-flow.git
cd skeleton-starter-flow
git checkout v25
# Upgrade vaadin.version
perl -pi -e 's|(<vaadin.version>)[^<]+(</vaadin.version>)|${1}25.2.0-alpha3${2}|g' pom.xml
# Production build with integration tests
./mvnw -ntp -B clean install -Pproduction -Pit -Dcom.vaadin.testbench.Parameters.headless=true
# Check failsafe report
cat target/failsafe-reports/failsafe-summary.xml
```

Same issue affects `testbench-demo`.

### Versions

- Vaadin / Flow version: 25.2.0-alpha3
- TestBench: 10.2.0-alpha3
- JUnit: 6.0.3 (jupiter) vs 1.14.0 (platform-engine)
