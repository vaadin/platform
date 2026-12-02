issue: https://github.com/vaadin/designer-tutorial/issues/394
repo: vaadin/designer-tutorial
title: NoClassDefFoundError: commons-io/IOUtils at startup
labels: bug

---

### Description of the bug

The application fails at startup with `NoClassDefFoundError: org/apache/commons/io/IOUtils` because the `exampledata` dependency has `commons-io` excluded in `pom.xml`, but `exampledata` (via `FileCache`) requires it at runtime.

Same root cause as vaadin/ce-demo#154.
