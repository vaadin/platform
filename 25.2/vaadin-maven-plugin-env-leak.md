repo: vaadin/flow
title: vaadin-maven-plugin leaks environment variables (including secrets) in error messages when Vite build fails
labels: bug, security

---

### Description of the bug

When `vaadin-maven-plugin:build-frontend` fails (e.g. Vite exits with non-zero code), the error message includes the full process environment via `ProcessBuilder.environment()`. This dumps all environment variables into the Maven output, including secrets like API keys, private keys, and license tokens.

In CI environments (GitHub Actions), the Maven log output is redirected to artifact files (`.out`) that are uploaded as build artifacts. While GitHub Actions masks secrets in its own log viewer (`***`), the artifact files are not masked. Anyone with read access to the repository can download the artifacts and see the secrets in plain text.

### Environment variables exposed

In a real PiT run (vaadin/platform actions/runs/25096146151), the following secrets were found in the artifact `hilla-quickstart-tutorial-prod-25.2.0-alpha4-Linux.out`:

- `CC_KEY` (private key)
- `CC_CERT` (certificate)
- `CE_LICENSE` (Collaboration Engine license)
- `OPENAI_TOKEN` (OpenAI API key)

### How it happens

The error message from `build-frontend` includes:

```
Unexpected exit value: 2, allowed exit values: [0], executed command [...] 
in directory [...] with environment {ANDROID_HOME=..., CC_KEY=-----BEGIN PRIVATE KEY-----..., 
OPENAI_TOKEN=sk-proj-..., ...}
```

The `with environment {...}` section dumps every environment variable.

### Expected behavior

Error messages should never include the process environment. If debugging info is needed, it should be behind a `-X` (debug) flag and should filter out sensitive variables (anything containing KEY, TOKEN, SECRET, CERT, LICENSE, PASSWORD, etc.).

### Immediate actions needed

1. Rotate the exposed secrets (CC_KEY, OPENAI_TOKEN, CE_LICENSE)
2. Delete the artifact from the affected run
3. Fix the error message in the plugin to not dump the environment

### Versions

- vaadin-maven-plugin: 25.2.0-alpha4
- Reproduced in: vaadin/platform actions/runs/25096146151, artifact hilla-quickstart-tutorial
