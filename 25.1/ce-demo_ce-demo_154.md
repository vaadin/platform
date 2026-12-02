issue: https://github.com/vaadin/ce-demo/issues/154
repo: vaadin/ce-demo
title: PiT 25.1: NoClassDefFoundError commons-io/IOUtils — exampledata exclusion breaks startup
labels: bug

---

### Description of the bug

The application fails to start with `NoClassDefFoundError: org/apache/commons/io/IOUtils` because the `pom.xml` explicitly excludes `commons-io` from the `exampledata` dependency:

```xml
<dependency>
    <groupId>org.vaadin.artur.exampledata</groupId>
    <artifactId>exampledata</artifactId>
    <version>1.0.0</version>
    <exclusions>
        <exclusion>
            <groupId>commons-io</groupId>
            <artifactId>commons-io</artifactId>
        </exclusion>
    </exclusions>
</dependency>
```

Previously `commons-io` was available transitively from other dependencies, but with Spring Boot 4.x it no longer is, causing:

```
java.lang.NoClassDefFoundError: org/apache/commons/io/IOUtils
    at org.vaadin.artur.exampledata.DataTypeWithRandomOptions.<init>(DataTypeWithRandomOptions.java:21)
    at org.vaadin.artur.exampledata.DataType.<clinit>(DataType.java:8)
    at com.jensjansson.ce.data.generator.DataGenerator.generateData(DataGenerator.java:43)
```

### Expected behavior

The application should start successfully and generate demo data without errors.

### Minimal reproducible example

```bash
git clone git@github.com:vaadin/ce-demo.git
cd ce-demo

mvn -ntp -B
# Wait for "Started Application", then open http://localhost:8080
# → Application crashes with NoClassDefFoundError
```

### Fix

Remove the `commons-io` exclusion from the `exampledata` dependency, or add `commons-io` as a direct dependency.

### Versions

- Vaadin / Flow version: 25.0.5, 25.1.0-alpha6 (both affected)
