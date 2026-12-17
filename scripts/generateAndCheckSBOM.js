#!/usr/bin/env node

// brew tap devops-kung-fu/homebrew-tap
// brew install devops-kung-fu/homebrew-tap/bomber
// brew install osv-scanner
// sudo go install github.com/google/osv-scanner/cmd/osv-scanner@v1

const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const VAADIN_LICENSE = 'https://vaadin.com/commercial-license-and-service-terms';
const SBOM_URL = 'https://github.com/vaadin/platform/releases/download/%%VERSION%%/Software.Bill.Of.Materials.json'
const testProject = path.resolve('vaadin-platform-sbom');
const coreProject = path.resolve('vaadin-core-sbom');
const licenseWhiteList = [
  'ISC',
  'MIT',
  'MIT-0',
  '0BSD',
  'Apache-2.0',
  'Apache 2.0',
  'CDDL',
  'CDDL-1.0',
  'GPL-2.0-with-classpath-exception',
  'LGPL-2.1-or-later',
  'LGPL-2.1-only',
  'BSD-4-Clause',
  'BSD-3-Clause',
  'BSD-2-Clause',
  'EPL-1.0',
  'EPL-2.0',
  'AFL-2.1',
  'MPL-1.1',
  'MPL-2.0',
  'CC0-1.0',
  'CC-BY-4.0',
  'Zlib',
  'WTFPL',
  'Python-2.0',
  'http://www.gnu.org/licenses/old-licenses/lgpl-2.1.html',
  'https://www.gnu.org/software/classpath/license.html',
  VAADIN_LICENSE,
  'https://www.highcharts.com/license',
  'http://www.gnu.org/licenses/lgpl-3.0.html',
  'CC-BY-3.0',
  'http://oss.sgi.com/projects/FreeB',
  'Apache-1.1',
  'http://font.ubuntu.com/ufl/ubuntu-font-licence-1.0.txt',
  'http://www.spdx.org/licenses/BSD-4-Clause',
  'BlueOak-1.0.0',
  'https://www.bouncycastle.org/licence.html',
  'https://opensource.org/licenses/MIT',
  'OFL-1.1',
  'https://www.gnu.org/licenses/old-licenses/lgpl-2.1.html'
];

const coreLicensesWhiteList = licenseWhiteList.toSpliced(licenseWhiteList.indexOf(VAADIN_LICENSE),1);

const cveWhiteList = {
  'pkg:maven/io.opentelemetry/opentelemetry-api@1.65.0' : {
    cves: ['CVE-2026-54285'],
    description: 'False positive: the advisory is for opentelemetry-js and the CPE that matched targets node.js (cpe:2.3:a:opentelemetry:opentelemetry:*:*:*:*:*:node.js:*:*), not the Java artifact. osv.dev reports opentelemetry-api 1.65.0 as not affected. It reaches the sbom transitively through selenium-remote-driver under vaadin-testbench, a test only dependency. Same case as the 1.64.0 entry below.'
  },
  'pkg:maven/org.jetbrains.kotlin/kotlin-stdlib@2.4.10' : {
    cves: ['CVE-2026-53914'],
    description: 'False positive: the advisory only affects org.jetbrains.kotlin:kotlin-gradle-plugin, and the cpe:2.3:a:jetbrains:kotlin CPE matches any kotlin artifact. osv.dev reports kotlin-stdlib 2.4.10 as not affected. kotlin-stdlib comes from flow-webpush, not the gradle plugin.'
  },
  'pkg:maven/org.jetbrains.kotlin/kotlin-reflect@2.1.21' : {
    cves: ['CVE-2026-53914'],
    description: 'False positive: the advisory only affects org.jetbrains.kotlin:kotlin-gradle-plugin, and the cpe:2.3:a:jetbrains:kotlin CPE matches any kotlin artifact. osv.dev reports kotlin-reflect 2.1.21 as not affected. We ship kotlin-reflect as a transitive dependency of hilla-typescript-generator, not the gradle plugin.'
  },
  'pkg:maven/io.opentelemetry/opentelemetry-api@1.64.0' : {
    cves: ['CVE-2026-54285'],
    description: 'False positive: the advisory is for opentelemetry-js and the CPE that matched targets node.js, not the Java artifact. It reaches the sbom transitively through selenium-remote-driver under vaadin-testbench, a test only dependency.'
  },
  'pkg:npm/%40apidevtools/json-schema-ref-parser@11.7.2' : {
    cves: ['CVE-2026-15195'],
    description: 'The cve carries a git only range with no version mapping. The affected releases are 15.3.0 to 15.3.5, fixed in 15.3.6, while 11.7.2 predates that line by 17 months. It arrives through swagger-parser 10.1.1, which pins it exactly.'
  },
  'pkg:maven/com.fasterxml.jackson.core/jackson-databind@2.15.4' : {
    cves: ['CVE-2023-35116'],
    description: 'Not a valid CVE report based on the vendor analysis and [research](https://github.com/FasterXML/jackson-databind/issues/3972)'
  },
  'pkg:maven/com.fasterxml.jackson.core/jackson-databind@2.15.3' : {
    cves: ['CVE-2023-35116'],
    description: 'Not a valid CVE report based on the vendor analysis and [research](https://github.com/FasterXML/jackson-databind/issues/3972)'
  },
  'pkg:maven/me.friwi/jcef-api@jcef-ca49ada%2Bcef-135.0.20%2Bge7de5c3%2Bchromium-135.0.7049.85' : {
    cves: ['CVE-2024-21639', 'CVE-2024-21640', 'CVE-2024-9410'],
    description: 'Wait for the update from the jcefmaven community. Meanwhile the swing-kit is supposed to be used with fixed websites and not to browse the internet, we have a check for that, so the only possible attacker would be the same person that created the swing application, aka our customer devs. so this vulnerability is not classified by us as critical issue'
  },
  'pkg:npm/railroad-diagrams@1.0.0' : {
    cves: ['CVE-2024-26467'],
    description: 'This is coming from the tools, @cyclonedx/cyclonedx-npm, we have used for sbom module, FP for us. '
  },
  'pkg:npm/libxmljs2@0.35.0' : {
    cves: ['CVE-2024-34394', 'CVE-2024-34393'],
    description: 'This is coming from the tools, @cyclonedx/cyclonedx, we have used for sbom module, FP for us. '
  },
  'pkg:npm/micromatch@4.0.7' : {
      cves: ['CVE-2024-4067'],
      description: 'Based on the assumption that the code is only run as part of a build, we take this as a false positive. Also we are tracking the development process to upgrade the vulnerable dependencies.'
  },
  'pkg:maven/io.netty/netty-common@4.1.118.Final' : {
    cves: ['CVE-2025-25193'],
    description: 'the cve has wrong version range, the related commit has been merged and released with 118.Final. referred in netty/issues/14795'
  },
  'pkg:maven/com.google.code.gson/gson@2.10' : {
    cves: ['CVE-2025-53864'],
    description: 'False positive: gson is used transitively via vaadin-swing-kit-client, but this CVE targets Connect2id Nimbus JOSE + JWT, which is not used in our context.'
  },
  'pkg:maven/io.projectreactor.netty/reactor-netty-quic@1.0.0-RC1' : {
    cves: ['CVE-2023-34054', 'CVE-2023-34062'],
    description: 'False report: the linked CVE is for netty with http protocol and from 2023, which the netty-quic artifact was released 2025 with the netty suite 1.3.x'
  },
  'pkg:maven/org.cyclonedx/cyclonedx-core-java@11.0.0' : {
    cves: ['CVE-2025-64518'],
    description: 'This is from a tool we use to generate the sbom. '
  },
  'pkg:npm/serialize-javascript@6.0.2' : {
    cves: ['GHSA-5c6j-r48x-rmvq'],
    description: 'This is a transitive dependency from workbox:7.4.0. We keep on tracking this issue https://github.com/GoogleChrome/workbox/issues/3470'
  },
  'pkg:npm/glob@11.1.0' : {
    cves: ['CVE-2025-64756'],
    description: 'False positive: based on the CVE statement, version 11.1.0 is out of the affected version range.'
  },
  'pkg:maven/org.codehaus.plexus/plexus-utils@3.6.1' : {
    cves: ['CVE-2025-67030'],
    description: 'FP: version 3.6.1 includes the fix per GHSA-6fmv-xxpf-w3cw (patched in 3.6.1+).'
  },
  'pkg:maven/org.apache.tomcat.embed/tomcat-embed-core@11.0.20' : {
    cves: ['CVE-2026-34500', 'CVE-2026-34483', 'CVE-2026-34487', 'BIT-tomcat-2026-34500', 'BIT-tomcat-2026-34483', 'BIT-tomcat-2026-34487', 'CVE-2026-34486'],
    description: 'This dependency is coming from springframework as transitive dependency, Vaadin does not use or depend on Tomcat. Tomcat is a runtime deployment choice made by application developers, which can be upgraded on the application side to Tomcat 9.0.117+, 10.1.54+, or 11.0.21+. The corresponding springboot updates will come in their next releases (4.0.6).'
  },
  'pkg:maven/org.apache.tomcat/tomcat-catalina@11.0.20' : {
    cves: ['BIT-tomcat-2026-34500', 'CVE-2026-34500', 'BIT-tomcat-2026-34483', 'CVE-2026-34483', 'BIT-tomcat-2026-34487', 'CVE-2026-34487'],
    description: 'This dependency is coming from springframework as transitive dependency, Vaadin does not use or depend on Tomcat. Tomcat is a runtime deployment choice made by application developers, which can be upgraded on the application side to Tomcat 9.0.117+, 10.1.54+, or 11.0.21+. The corresponding springboot updates will come in their next releases (4.0.6).'
  },
  'pkg:maven/org.apache.tomcat/tomcat@11.0.20' : {
    cves: ['BIT-tomcat-2026-34500', 'CVE-2026-34500', 'BIT-tomcat-2026-34483', 'CVE-2026-34483', 'BIT-tomcat-2026-34487', 'CVE-2026-34487'],
    description: 'This dependency is coming from springframework as transitive dependency, Vaadin does not use or depend on Tomcat. Tomcat is a runtime deployment choice made by application developers, which can be upgraded on the application side to Tomcat 9.0.117+, 10.1.54+, or 11.0.21+. The corresponding springboot updates will come in their next releases (4.0.6).'
  },
  'pkg:maven/com.vaadin/vaadin-swing-kit-flow@3.0.1' : {
    cves: ['CVE-2021-33604'],
    description: 'false report: this CVE is targeting Vaadin version prior 20, swing-kit-flow is using vaadin 24+ version, the related issue has been fixed.'
  },
  'pkg:maven/com.networknt/json-schema-validator@1.5.9' : {
    cves: ['CVE-2025-15104'],
    description: 'FP: The CVE belongs to Nu Html Checker which produce a false positive on Networknt JSON Schema Validator due to the overlapping keyword or an overly broad CPE mapping rule.'
  },
  'pkg:npm/%40opentelemetry%2Fcore@1.9.0' : {
    cves: ['CVE-2026-54285'],
    description: 'Not affected: @opentelemetry/core is a transitive dep of the browser Web SDK and is used only to ORIGINATE spans. The vulnerable W3CBaggagePropagator.extract() (inbound untrusted baggage parsing) is never on the execution path. vulnerable_code_not_in_execute_path.'
  },
  'pkg:npm/%40opentelemetry%2Fcore@1.8.0' : {
    cves: ['CVE-2026-54285'],
    description: 'Not affected: @opentelemetry/core is a transitive dep of the browser Web SDK and is used only to ORIGINATE spans. The vulnerable W3CBaggagePropagator.extract() (inbound untrusted baggage parsing) is never on the execution path. vulnerable_code_not_in_execute_path.'
  },
  'pkg:npm/%40opentelemetry/core@1.9.0' : {
    cves: ['CVE-2026-54285'],
    description: 'Not affected: @opentelemetry/core is a transitive dep of the browser Web SDK and is used only to ORIGINATE spans. The vulnerable W3CBaggagePropagator.extract() (inbound untrusted baggage parsing) is never on the execution path. vulnerable_code_not_in_execute_path.'
  },
  'pkg:npm/esbuild@0.27.7' : {
    cves: ['GHSA-g7r4-m6w7-qqqr'],
    description: "In flow, esbuild 0.27.7 is pulled in only as a transitive dependency of Vite (vite@7.3.5), declared in:flow-server/src/main/resources/com/vaadin/flow/server/frontend/dependencies/vite/package.json & vaadin-dev-server/package.json (vite@7.3.2)Vite uses esbuild purely as a library — for dependency pre-bundling and TS/JSX transforms. Vite's dev server is its own Node/connect-based HTTP server; it never starts esbuild's serve feature, which is the only code path the advisory touches. Vaadin in turn runs Vite as the dev server (ViteHandler $\rightarrow$ vite executable, vite build for production), so esbuild's vulnerable serve path is never exercised.So even on Windows dev machines, the attack surface (esbuild's own --servedir server) is simply not in use."
  },
}

// Verdicts published by https://github.com/vaadin/cve-status on its site branch, read at build time
// with CVE_STATUS_TOKEN, a token that can read that repository. A finding either list covers is
// known; the local list above stays as the fallback when there is no token or the fetch fails.
const CVE_STATUS_URL = 'https://api.github.com/repos/vaadin/cve-status/contents/assessments.json?ref=site';
const CVE_STATUS_SCHEMA = 1;
let cveStatus;

// ---- copied unchanged from vaadin/cve-status scripts/platform/known-vulnerabilities.js, which is
// ---- tested against the verdicts there. Fix it there and copy it back, do not edit it here.
// `pkg:npm/%40scope%2Fname@1.2.3?type=jar` -> `pkg:npm/@scope/name`. A scoped npm name keeps its @.
function basePurl(purl) {
  let p = purl.split('#')[0].split('?')[0];
  try { p = decodeURIComponent(p); } catch (e) { /* a malformed escape is compared as written */ }
  const at = p.lastIndexOf('@');
  return at > p.lastIndexOf('/') ? p.slice(0, at) : p;
}

// 25.3.0-beta2 is 25.3, not something before it; 25.4-SNAPSHOT is 25.4.
function versionTuple(version) {
  return version.split(/[-+]/)[0].split('.').filter(p => /^\d+$/.test(p)).map(Number);
}

// alpha, beta, rc, then GA. Throws on anything else, which the caller reads as "does not match".
function prereleaseTuple(version) {
  const m = /^(\d+)\.(\d+)\.(\d+)(?:-(alpha|beta|rc)(\d+))?$/.exec(version.trim());
  if (!m) {
    throw new Error(`not a release or a prerelease of one: ${version}`);
  }
  const rank = m[4] ? ['alpha', 'beta', 'rc'].indexOf(m[4]) : 3;
  return [+m[1], +m[2], +m[3], rank, +(m[5] || 0)];
}

// Lexicographic, a shorter prefix sorting first, as python compares tuples.
function compareTuples(a, b) {
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    if (a[i] !== b[i]) {
      return a[i] < b[i] ? -1 : 1;
    }
  }
  return a.length - b.length;
}

// Whether a verdict's `affects`, a platform version range like `>=24.9,<25.3`, covers a platform
// version. A bound is compared on the precision it was written with, so `>=24.9` is about the line.
function matchesVersion(affects, version) {
  if (!affects || affects.trim() === '*') {
    return true;
  }
  const target = versionTuple(version);
  for (const raw of affects.split(',')) {
    const clause = raw.trim();
    const m = /^(>=|<=|>|<|==)?\s*([0-9][0-9.]*(?:-[a-z]+[0-9]+)?)$/.exec(clause);
    if (!m) {
      throw new Error(`unsupported affects clause: ${clause}`);
    }
    const op = m[1] || '==';
    let left, right;
    if (m[2].includes('-')) {
      left = prereleaseTuple(version);
      right = prereleaseTuple(m[2]);
    } else {
      right = versionTuple(m[2]);
      left = target.slice(0, right.length);
    }
    const c = compareTuples(left, right);
    if ((op === '>=' && c < 0) || (op === '>' && c <= 0) || (op === '<=' && c > 0)
        || (op === '<' && c >= 0) || (op === '==' && c !== 0)) {
      return false;
    }
  }
  return true;
}

// Whether every advisory id reported on `purl` is covered by some verdict that names this package
// and whose range covers `platformVersion`. An id is covered when the verdict names it or one of
// its aliases, since osv-scanner prints `BIT-tomcat-2026-43515` beside `CVE-2026-43515`. Several
// verdicts may share the package, one per batch of advisories, so the ids are covered by their
// union; one id no verdict names keeps it unknown. A range that cannot be read covers nothing,
// which fails towards red.
function lookupVerdicts(entries, purl, ids, platformVersion) {
  const base = basePurl(purl);
  const matching = entries.filter(e => {
    const pattern = basePurl(e.purl);
    if (e.match === 'prefix' ? !base.startsWith(pattern.replace(/\*$/, '')) : base !== pattern) {
      return false;
    }
    try {
      return matchesVersion(e.affects, platformVersion);
    } catch (err) {
      return false;
    }
  });
  const names = e => e.cves.concat(e.aliases || []);
  const missing = ids.filter(id => !matching.some(e => names(e).includes(id)));
  const listed = ids.length > 0 && missing.length === 0;
  return { listed, missing, entries: matching.filter(e => names(e).some(id => ids.includes(id))) };
}

// Whether a finding is known, asked of the whole document: the verdicts that silence it, `entries`,
// and the `risk` verdicts on packages that come with Spring Boot, `upstream`, which count only on
// the lines their `owned_lines` names. `owner` is 'spring-boot' when one of those took part, so the
// build can say the version comes from the reader's Spring Boot and not fail over it. The line is
// read from the version the build is judged as, `24.10.16` -> `24.10`.
function lookupKnown(doc, purl, ids, platformVersion) {
  const line = String(platformVersion).split('-')[0].split('.').slice(0, 2).join('.');
  const upstream = (doc.upstream || []).filter(e => (e.owned_lines || []).includes(line));
  const found = lookupVerdicts((doc.entries || []).concat(upstream), purl, ids, platformVersion);
  const owned = found.entries.filter(e => e.owner);
  return { listed: found.listed, missing: found.missing, entries: found.entries,
           owner: found.listed && owned.length ? owned[0].owner : null };
}
// ---- end of the copy

async function loadCveStatus(version) {
  const token = process.env.CVE_STATUS_TOKEN;
  if (!token) {
    log(`CVE_STATUS_TOKEN is not set, only the local list is used`);
    return;
  }
  let doc;
  try {
    const response = await fetch(CVE_STATUS_URL, { headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github.raw+json',
      'X-GitHub-Api-Version': '2022-11-28',
    } });
    if (!response.ok) {
      log(`cannot read ${CVE_STATUS_URL}, HTTP ${response.status}, only the local list is used`);
      return;
    }
    doc = await response.json();
  } catch (error) {
    log(`cannot read ${CVE_STATUS_URL} as json (${error.message}), only the local list is used`);
    return;
  }
  if (doc.schema !== CVE_STATUS_SCHEMA || !Array.isArray(doc.entries)) {
    log(`${CVE_STATUS_URL} has schema ${doc.schema}, expected ${CVE_STATUS_SCHEMA}, only the local list is used`);
    return;
  }
  cveStatus = { doc, version };
  log(`Known vulnerabilities: ${doc.entries.length} verdicts and ${(doc.upstream || []).length} Spring Boot risks from cve-status (generated ${doc.generated_at}) for ${version}, ${Object.keys(cveWhiteList).length} in the local list`);
}

function knownVulnerability(v, ids) {
  const asset = cveWhiteList[v];
  if (asset && [...ids].sort().join(', ') === [...asset.cves].sort().join(', ')) {
    return { listed: true, description: asset.description, status: 'known' };
  }
  const found = cveStatus && lookupKnown(cveStatus.doc, v, ids, cveStatus.version);
  if (found && found.listed && found.owner === 'spring-boot') {
    // a real risk, but its version comes from the Spring Boot the application uses, not from Vaadin
    const advice = [...new Set(found.entries.filter(e => e.owner).map(e => e.workaround || e.fix_expected).filter(Boolean))];
    return { listed: true, description: `[cve-status] Not a Vaadin issue: this version comes with Spring Boot, and the Spring Boot your application uses decides it. ${advice.join(' ')}`, status: 'from Spring Boot, not Vaadin' };
  }
  if (found && found.listed) {
    const status = [...new Set(found.entries.map(e => (e.applicability || 'known').replace(/_/g, ' ')))].join(', ');
    return { listed: true, description: `[cve-status] ${found.entries.map(e => e.description).join(' ')}`, status };
  }
  return { listed: false, description: asset && asset.description, status: 'blocking' };
}

const STYLE = `<style>
body {max-width: 800px; margin: auto; font-family: arial;padding-top: 2em;padding-bottom: 4em}
table {width: 100%; border-collapse: collapse; font-size: 14px; border 1em 0 1em}
table, th, td {border: solid 1px grey; vertical-align: top; padding: 5px 1px 5px 8px}
summary > h3 {display: inline-block}
body > div > h4 {padding-left: 2em; margin: 4px 0px 4px}
body > div > details > summary {padding-left: 4em}
h1,h2,h3 {color: dodgerblue}
pre[b] {border: solid 1px darkgrey}
</style>`;

const cmd = {
  useBomber: true, useOSV: true, useOWASP: true, checkCoreLicenses : fs.existsSync(coreProject),
  hasOssToken: !!(process.env.OSSINDEX_USER && process.env.OSSINDEX_TOKEN)
};
for (let i = 2, l = process.argv.length; i < l; i++) {
  switch (process.argv[i]) {
    case '--useSnapshots': cmd.useSnapshots = true; break;
    case '--disable-bomber': cmd.useBomber = false; break;
    case '--disable-osv-scan': cmd.useOSV = false; break;
    case '--disable-owasp': cmd.useOWASP = false; break;
    case '--enable-full-owasp': cmd.useFullOWASP = true; break;
    case '--version': cmd.version = process.argv[++i]; break;
    case '--compare': cmd.org = process.argv[++i]; break;
    case '--quick': cmd.quick = true; break;
    case '--skip-check-core-licenses' : cmd.checkCoreLicenses = false; break;
    case '--nvd-cache-dir': cmd.nvdCacheDir = process.argv[++i]; break;
    case '--skip-nvd-update': cmd.skipNvdUpdate = true; break;
    default:
      console.log(`Usage: ${path.relative('.', process.argv[1])}
       [--useSnapshots] [--disable-bomber] [--disable-osv-scan] [--disable-owasp] [--enable-full-owasp] [--version x.x.x] [--quick] [--skip-check-core-licenses] [--nvd-cache-dir <path>] [--skip-nvd-update]`);
      process.exit(1);
  }
}

function log(...args) {
  process.stderr.write(`\x1b[0m> \x1b[0;32m${args}\x1b[0m\n`);
}
function out(...args) {
  process.stderr.write(`\x1b[2m\x1b[196m${args}\x1b[0m`);
}
function err(...args) {
  process.stderr.write(`\x1b[0;31m${args}\x1b[0m\n`);
}

function ghaStepReport(msg) {
  const f = process.env.GITHUB_STEP_SUMMARY;
  if (f && msg) {
    try {
      fs.accessSync(path.dirname(f), fs.constants.W_OK);
      fs.appendFileSync(f, msg);
    } catch (error) {
      err(error)
    }
  }
}

function ghaSetEnv(name, msg) {
  const f = process.env.GITHUB_ENV;
  if (f && msg) {
    try {
      fs.accessSync(path.dirname(f), fs.constants.W_OK);
      fs.appendFileSync(f, `${name}<<EOF\n${msg}\nEOF\n`);
    } catch (error) {
      err(error);
    }
  }
}

async function exec(order, ops) {
  ops = { ...{ throw: true, debug: true }, ...ops };
  log(`${order}${ops.output ? ` > ${ops.output}` : ''}`);
  return new Promise((resolve, reject) => {
    const cmd = order.split(/ +/)[0];
    const arg = order.split(/ +/).splice(1);
    let stdout = "", stderr = "";
    const ls = spawn(cmd, arg);
    ls.stdout.on('data', (data) => {
      stdout += data;
      (!ops.output && ops.debug) && out(data);
    });
    ls.stderr.on('data', (data) => {
      (ops.throw) && out(data);
      stderr += data;
    });
    ls.on('close', (code) => {
      ops.output && fs.writeFileSync(ops.output, stdout);
      if (ops.throw && code !== 0) {
        reject({ stdout, stderr, code });
      } else {
        resolve({ stdout, stderr, code });
      }
    });
  });
}
let onExit = () => { };
async function run(order, ops) {
  try {
    return await exec(order, ops);
  } catch (ret) {
    if (!ops || ops.throw !== false) {
      ret.stderr && out(ret.stderr);
      err(`!! ERROR ${ret.code} !! running: ${order}!!\n${!ops || ops.output || !ops.debug ? ret.stdout : ''}`)
      await onExit();
      process.exit(1);
    } else {
      ret.stderr && out(ret.stderr);
      return ret;
    }
  }
}

async function isInstalled(command) {
  if ((await exec(`which ${command}`, { debug: false, throw: false })).code) {
    err(`You need to install '${command}' command in your PATH to continue\n`);
    process.exit(1);
  }
}

async function consolidateSBoms(...boms) {
  let ret;
  boms.forEach(f => {
    const sbom = JSON.parse(fs.readFileSync(f));
    if (!ret) {
      ret = sbom;
    } else {
      ret.components = ret.components.concat(sbom.components);
      ret.dependencies = ret.dependencies.concat(sbom.dependencies);
    }
  });
  ret.components.forEach(c => {
    c.licenses && c.licenses.forEach(l => {
      if (/vaadin/.test(c.purl)) {
        if (l.expression) {
          l.expression = l.expression.replace(/SEE LICENSE IN [^\)]+/, VAADIN_LICENSE);
        }
        if (l.license && /SEE LICENSE IN/.test(l.license.name)) {
          l.license.name = l.license.name.replace(/SEE LICENSE IN [^\)]+/, VAADIN_LICENSE);
        }
      }
      l.expression && (l.license = { id: l.expression });
    });
    // See https://github.com/mapbox/jsonlint README
    if (/jsonlint-lines-primitives/.test(c.purl) && !c.licenses) {
      c.licenses = [{ license: { id: 'MIT' } }];
    }
  });
  return ret;
}

function sumarizeLicenses(f) {
  const sbom = JSON.parse(fs.readFileSync(f));
  const summary = {};
  sbom.components.forEach((e) => {
    let comp = decodeURIComponent(e.purl).replace(/[?#].*$/g, '');
    let lic = e.licenses && [...(e.licenses.reduce((p, l) => {
      return p.add((l.expression ? l.expression :
        (l.license.id || (!l.license.name || / /.test(l.license.name)) && l.license.url || l.license.name))
        // remove parenthesis
        .replace(/[\(\)]/g, ''));
    }, new Set()))].join(' OR ');
    const addLic = (idx, l) => (summary[idx] = summary[idx] || []).push(l);
    if (!lic) {
      addLic(null, comp);
    } else {
      lic.split(/ +(?:OR|AND) +/).forEach(l => addLic(l, comp));
    }
  });
  return summary;
}

function highlight(s1, s2) {
  if (!s1 || !s2) {
    return s2;
  }
  let ret = "";
  for (let i = 0; i < s2.length; i++) {
    ret += (s1[i] === s2[i]) ? s2[i] : `<span style="color:blue">${s2[i]}</span>`;
  }
  return ret.replace(/<\/span><span [^>]+>/g, '');
}
function sortReleases(releases) {
  return [...new Set(releases)]
    .map(r => r
      .replace(/\.0$/, '.0.z')          // fix: 23.0.0  lesser than 23.0.0.alpha1
      .replace(/-/, '.z-')              // fix: 23.0-   lesser than 23.0.
      .replace(/\d+/g, n => +n+900000)) // fix: 23.0.10 lesser than 23.0.9
    .sort().reverse()
    .map(r => r
      .replace(/\d+/g, n => +n-900000).replace(/\.z/, '')
    );
}

async function getReleases() {
  return (await run(`git ls-remote --tags origin`, { debug: false }))
    .stdout.split('\n').map(l => l.replace(/.*refs\/tags\//, ''))
    // only version tags: 24.4.x.branch sorted as the newest 24.4 and was taken as the last patch
    .filter(l => /^[2-9][3-9]\.\d+\.\d+(-(alpha|beta|rc)\d+)?$/.test(l));
}

async function getBranches() {
  return (await run(`git branch -r`, { debug: false }))
    .stdout.split('\n').map(b => b.replace(/ *origin\//, '')).filter(l => /^[2-9][3-9]\.\d/.test(l));
}

async function computeLastVersions(release) {
  const releases = await getReleases()
  const minor = release.replace(/^(\d+\.\d+).*$/, '$1');
  let sorted = sortReleases([release, ...releases]);
  const lastPatch = sorted[sorted.indexOf(release) + 1];
  const branch = (await getBranches()).filter(b => b === minor)[0];
  sorted = sortReleases([minor, ...(releases.filter(v => !v.startsWith(minor)))]);
  const prevMinor = sorted[sorted.indexOf(minor) + 1];
  return ({ release, minor, lastPatch, prevMinor, branch });
}

async function downloadSbom(release) {
  const url = SBOM_URL.replace('%%VERSION%%', release);
  const fileName = `target/bom-vaadin-${release}.json`;
  if ((await run(`curl -s -L --fail ${url} -o ${fileName}`, { throw: false })).code) {
    log(`cannot compare versions since there is no 'Software.Bill.Of.Materials.json' in ${release} release`)
    return;
  }
  return fileName;
}

async function sumarizeDiffs(newSbomFile, oldSbomFile, currVersion, prevVersion) {
  log(`Comparing ${currVersion} against ${prevVersion}`)
  const oldJson = JSON.parse(fs.readFileSync(oldSbomFile));
  const newJson = JSON.parse(fs.readFileSync(newSbomFile));
  const sameMinor = currVersion.replace(/^(\d+\.\d+).*$/, '$1') === prevVersion.replace(/^(\d+\.\d+).*$/, '$1');
  const components = {};
  const summary = {components, currVersion, prevVersion}
  const vaadinRegx = /^pkg:(maven|npm)\/(@vaadin|com.vaadin)/;
  oldJson.components.forEach((e) => {
    let comp = decodeURIComponent(e.purl).replace(/[?#].*$/g, '').replace(/@[^@]+$/, '');
    const r = (components[comp] = components[comp] || {});
    r.oldVersion = e.version;
    r.vaadin = vaadinRegx.test(comp);
    r.status = 'removed';
  });
  newJson.components.forEach((e) => {
    let comp = decodeURIComponent(e.purl).replace(/[?#].*$/g, '').replace(/@[^@]+$/, '');
    const r = (components[comp] = components[comp] || {});
    r.newVersion = e.version;
    r.vaadin = vaadinRegx.test(comp);
    r.status = !r.oldVersion ? 'added' : (r.oldVersion === r.newVersion || (sameMinor && r.vaadin && e.version === currVersion)) ? 'same' : 'modified';
  });
  return summary;
}

function sumarizeOSV(f, summary) {
  const res = JSON.parse(fs.readFileSync(f));
  res.results && res.results.forEach(r => {
    r.packages.forEach(p => {
      p.vulnerabilities.forEach(v => {
        // an advisory lists every package it covers, report only the one scanned
        const own = v.affected.filter(a => a.package && a.package.name === p.package.name
          && a.package.ecosystem === p.package.ecosystem);
        const purls = [...new Set((own.length ? own : v.affected).map(a => a.package.purl))];
        // advisories with no CVE alias are reported by their own id, as bomber does
        const ids = v.aliases && v.aliases.length ? v.aliases : [v.id];
        purls.forEach(purl => {
          const pkg = purl + "@" + p.package.version;
          summary[pkg] = summary[pkg] || {};
          ids.forEach(id => {
            summary[pkg][id] = summary[pkg][id] || {};
            summary[pkg][id].title = v.summary;
            summary[pkg][id].details = v.details;
            (summary[pkg][id].scanner = summary[pkg][id].scanner || []).push('osv-scan');
          });
        });
      });
    });
  });
  return summary;
}

function sumarizeBomber(f, summary) {
  let res;
  try {
    if (!fs.existsSync(f) || fs.statSync(f).size === 0) {
      return summary;
    }
    res = JSON.parse(fs.readFileSync(f));
  } catch (error) {
    err(`Error parsing JSON file '${f}'`, error);
    return summary;
  }
  (res.packages || []).forEach(p => {
    (p.vulnerabilities || []).forEach(v => {
      const pkg = p.coordinates.replace(/\?.+/, '');
      const id = v.id;
      summary[pkg] = summary[pkg] || {};
      summary[pkg][id] = summary[pkg][id] || {};
      summary[pkg][id].title = v.title;
      summary[pkg][id].details = v.description;
      (summary[pkg][id].scanner = summary[pkg][id].scanner || []).push(`${f.includes('oss') ? 'oss' : 'osv'}-bomber`);
    });
  });
  return summary;
}

function sumarizeOWASP(f, summary) {
  const res = JSON.parse(fs.readFileSync(f));
  res.dependencies.forEach(d => {
    (d.vulnerabilities || []).forEach(v => {
      const id = v.name;
      (d.packages || []).map(p => p.id).forEach(pkg => {
        summary[pkg] = summary[pkg] || {};
        summary[pkg][id] = summary[pkg][id] || {};
        summary[pkg][id].title = summary[pkg][id].title || `${v.description.substring(0, 120)}…`;
        summary[pkg][id].details = v.description;
        summary[pkg][id].cpes = v.vulnerableSoftware.map(o => o.software.id);
        (summary[pkg][id].scanner = summary[pkg][id].scanner || []).push('owasp');
      });
    })
  });
  return summary;
}

function checkLicenses(licenses, whiteList) {
  let ret = "";
  Object.keys(licenses).forEach(lic => {
    if (whiteList.indexOf(lic) < 0) {
      ret += `  - Invalid license '${lic}' in: ${licenses[lic].join(' and ')}\n`;
    }
  });
  return ret;
}

function checkVunerabilities(vuls) {
  let err = "", msg = "";
  Object.keys(vuls).forEach(v => {
    const { listed, description } = knownVulnerability(v, Object.keys(vuls[v]));
    const line = `  - Vulnerabilities in: ${v} [${Object.keys(vuls[v]).join(', ')}] (${[...new Set(Object.values(vuls[v]).flatMap(o => o.scanner))].join(',')})
    ${description ? '👌 ' + description + '\n' : ''}      · ${[...new Set(Object.values(vuls[v]).flatMap(o => o.cpes))].join('\n          · ')}\n`;
    listed ? msg += line: err += line;
  });
  return { err, msg };
}

// One line per package for the pull request comment, which the whole report used to fill: the
// CPEs, every id and every verdict text are in the run, which the comment links.
function packageName(purl) {
  const [, type, path] = purl.match(/^pkg:([^/]+)\/(.*)$/) || [, '', purl];
  const name = decodeURIComponent(path);
  return type === 'maven' ? name.replace(/^[^/]+\//, '') : name;
}

function compactVulnerabilities(vuls) {
  const blocking = [], known = [];
  Object.keys(vuls).forEach(v => {
    const ids = Object.keys(vuls[v]).filter(id => !/^BIT-/.test(id));
    const { listed, status } = knownVulnerability(v, Object.keys(vuls[v]));
    const first = ids.find(id => /^CVE-/.test(id)) || ids[0];
    const line = `- ${listed ? '🟠' : '🚫'} \`${packageName(v)}\` ${first}${ids.length > 1 ? ` +${ids.length - 1}` : ''}: ${status}`;
    (listed ? known : blocking).push(line);
  });
  return { blocking, known };
}

function checkDifferencess(summary) {
  const comps = summary.components;
  let ret = "";
  const count = status => {return {
    total: Object.keys(comps).reduce((i, k) => comps[k].status === status ? ++i: i, 0),
    vaadin: Object.keys(comps).reduce((i, k) => comps[k].vaadin && comps[k].status === status ? ++i: i, 0)
  }};
  ['removed', 'added', 'modified', 'same'].forEach(s => {
    const r = count(s);
    r.total && (ret += `   - ${r.total} packages ${s} (${r.total - r.vaadin} external, ${r.vaadin} vaadin)\n`)
  });
  return ret;
}

function reportLicenses(licenses) {
  let md = "", html = "";
  Object.keys(licenses).sort((a, b) => licenseWhiteList.indexOf(a) - licenseWhiteList.indexOf(b)).forEach(lic => {
    const status = licenseWhiteList.indexOf(lic) < 0 ? '🚫' : '✅';
    const license = `${lic}`;
    const sumMd = `<details><summary>${licenses[lic].length}</summary><code>${licenses[lic].join('</code><br/><code>')}</code></details>`;
    const sumHt = `<details><summary>${licenses[lic].length}</summary><pre>${licenses[lic].join('\n')}</pre></details>`;
    html += `<tr><td>${status}</td><td>${license}</td><td>${sumHt}</td></tr>\n`;
    md += `|${status}|\`${license}\`|${sumMd}|\n`;
  });
  html && (html = `<table><tr><th></th><th>License</th><th>Packages</th></tr>\n${html}</table>\n`);
  md && (md = "|  | License | Packages |\n|-------|--------|-------|\n" + md);
  return { md, html };
}

function reportVulnerabilities(vuls, known) {
  let md = "", html = "";
  Object.keys(vuls).forEach(v => {
    const { listed, description, status } = knownVulnerability(v, Object.keys(vuls[v]));
    if (known != listed) {
      return;
    }
    const title = o => o.title.replace(/&[a-z]+;|[<>\s\`"']/g, ' ').trim();
    const ids = Object.keys(vuls[v]);
    // folded, so a package with fifty advisories or a long verdict takes one line until opened
    const text = (description || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\|/g, '&#124;');
    const statusMd = text ? `<details><summary>${listed ? '👌' : '🚫'} ${status}</summary>${text}</details>` : `🚫 ${status}`;
    const idsMd = `<details><summary>${ids.length} ${ids.length > 1 ? 'ids' : 'id'}</summary><ul><li>${ids.map(o =>
      `[${o}](https://nvd.nist.gov/vuln/detail/${o}) _${title(vuls[v][o])}_ (${[...new Set(vuls[v][o].scanner)].join(',')})`).join('<li>')}</ul></details>`;
    html += `<tr><td><code>${v}</code>${listed ? '<br>👌 ' + description :''}</td><td><ul><li>${Object.keys(vuls[v]).map(o =>
      `<a href="https://nvd.nist.gov/vuln/detail/${o}">${o}</a> <i>${title(vuls[v][o])}</i> (${[...new Set(vuls[v][o].scanner)].join(',')})`).join('<li>')}</ul></td></tr>\n`;
    md += `|\`${v}\`<br>${statusMd}|${idsMd}|\n`;
  });
  html && (html = `<table><tr><th>Package</th><th>CVEs</th>\n${html}</table>\n`)
  md && (md = "| Package | CVEs |\n|-------|--------|\n" + md);
  return { md, html };
}

function reportDiffs(summary) {
  const comps = summary.components;
  let html = `<h3>✍ Dependencies Comparison since V${summary.prevVersion}</h3><div>\n`;
  const colors = ['style="color:red"', 'style="color:orange"', 'style="color:blue"', 'style="color:green"'];
  const icons = {removed:'🔴', added:'🟠', modified:'🔵', same:'🟢'};
  const packages = Object.keys(comps).sort((a, b) => comps[a].vaadin && !comps[b].vaadin ? 1 : !comps[a].vaadin && comps[b].vaadin ? -1 : a.localeCompare(b));
  ['removed', 'added', 'modified', 'same'].forEach(status => {
    const color = colors.shift();
    let pkgs = packages.filter(pkg => comps[pkg].status === status);
    if (!pkgs.length) {
      log(status, "ret")
      return;
    }
    const table = (title, type) => {
      const list = pkgs.filter(p => p.startsWith(type));
      if (!list.length) {
        return;
      }
      const vaadin = list.filter(p => comps[p].vaadin);
      const other = list.filter(p => !comps[p].vaadin);
      html += `<details><summary>&nbsp;&nbsp;&nbsp;&nbsp;${title}: ${other.length} external, ${vaadin.length} vaadin, ${list.length} total</summary><table><tr><th>Component</th><th>Old Version</th><th>Version</th><th>Status</th></tr>`;
      list.forEach(pkg => {
        const r = comps[pkg];
        html += `<tr><td>${r.vaadin ? `<span style="color:dodgerblue">${pkg}</span>` : pkg}</td><td>${r.oldVersion || ''}</td><td>${highlight(r.oldVersion, r.newVersion) || ''}</td><td ${color}>${r.status}</td></tr>\n`;
      });
      html += `</table></details>`;
    }
    html += `<h4>&nbsp;&nbsp;&nbsp;${icons[status]} ${pkgs.length} ${status} dependencies</h4>`;
    table('Maven', 'pkg:maven/');
    table('Npm', 'pkg:npm/');
  });
  html += '</div>'
  return html;
}

function reportFileContent(title, file, filter = c => c) {
  const content = filter(fs.readFileSync(file).toString());
  return `\n<details><summary><h3>${title}</h3></summary><pre b>\n${content}\n</pre></details>\n`;
}

async function main() {
  log(`Running: ${process.argv[1]}\nParameters: ${JSON.stringify(cmd)}`);

  await isInstalled('bomber');
  await isInstalled('osv-scanner');
  await isInstalled('dependency-check');
  await isInstalled('mvn');
  await isInstalled('curl');

  const currVersion = cmd.version || (await run('mvn help:evaluate -N -q -DforceStdout -Dexpression=project.version', { debug: false })).stdout;
  const currBranch = (await run('git branch --show-current', { debug: false })).stdout.trim()
    || (await run('git rev-parse --short HEAD', { debug: false })).stdout.trim()  || '-';
  const prev = await computeLastVersions(currVersion);
  log(`Building SBOM for version ${currVersion}, current: ${currBranch}${prev.branch ? ', needed: ' + prev.branch : ''}`);
  if (prev.branch && prev.branch !== currBranch && (prev.branch + '-SNAPSHOT') !== currVersion) {
    log(`Changing branch to ${prev.branch}`)
    await run(`git checkout ${prev.branch}`, { debug: false });
    const tag = (await run(`git tag`, { debug: false, throw: false })).stdout.split('\n').filter(l => l == currVersion)[0];
    if (tag) {
      log(`Checking out tag ${tag}`)
      await run(`git checkout ${tag}`, { debug: false });
      // Tags are immutable, so a released tag keeps whatever build scripts it shipped with,
      // including their bugs. Take the scripts from the branch and the versions.json from the
      // tag, so that regenerating the SBOM of an old release uses the fixed tooling while the
      // reported dependencies remain the ones that release actually shipped.
      log(`Restoring scripts from ${prev.branch}`)
      await run(`git checkout ${prev.branch} -- scripts/`, { debug: false });
    }
    onExit = async () => {
      await run(`git stash`, { debug: false, throw: false });
      await run(`git checkout ${currBranch}`, { debug: false, throw: false });
    }
  }

  if (!cmd.quick && cmd.version) {
    await run(`mvn -ntp -N -B -DnewVersion=${cmd.version} -Psbom versions:set -q -DgenerateBackupPoms=false`);
  }

  if (!cmd.quick) {
    await run(`./scripts/generateBoms.sh${cmd.useSnapshots ? ' --useSnapshots' :''}`, { debug: false });
    await run('mvn -ntp -B clean install -T 1C -q -DskipTests -Dvaadin.npm.minimumFrontendPackageAgeDays=0');
  }

  log(`cd ${testProject}`);
  process.chdir(testProject);

  if (!fs.existsSync(coreProject)) {
    cmd.checkCoreLicenses = false;
  }
  let coreLicensesResult=undefined;
  let coreLicenses=undefined;
  if(cmd.checkCoreLicenses){
    log(`generating Core SBOM`);
    await run('mvn -ntp -B org.cyclonedx:cyclonedx-maven-plugin:makeAggregateBom -q -f ' + coreProject);
    coreLicenses = sumarizeLicenses(coreProject+'/target/bom.json');
    coreLicensesResult = checkLicenses(coreLicenses, coreLicensesWhiteList);
  }

  if (!cmd.quick) {
    // Ensure package.json and node_modules are empty
    await run('rm -rf package.json node_modules frontend src');
    fs.mkdirSync('node_modules');
    fs.writeFileSync("package.json","{}");
    await run('mvn clean package -ntp -B -Pproduction -DskipTests -q -Dvaadin.npm.minimumFrontendPackageAgeDays=0');
    await run('mvn dependency:tree -ntp -B', { output: 'target/tree-maven.txt' });
    await run('mvn -ntp -B org.cyclonedx:cyclonedx-maven-plugin:makeAggregateBom -q');
    await run('npm ls --depth 6', { output: 'target/tree-npm.txt' , throw: false});
    await run('npm install --ignore-scripts --silent');
    await run('npx --yes @cyclonedx/cyclonedx-npm --ignore-npm-errors --output-file target/bom-npm.json --output-format JSON');
  }

  log(`generating 'bom-vaadin.js'`);
  const sbom = await consolidateSBoms('target/bom.json', 'target/bom-npm.json');
  fs.writeFileSync('target/bom-vaadin.json', JSON.stringify(sbom, null, 2));

  const licenses = sumarizeLicenses('target/bom-vaadin.json');

  const vulnerabilities = {}
  if (cmd.useBomber) {
    if (!cmd.quick) {
      const cmdBomber = `bomber scan target/bom-vaadin.json --output json`;
      await run(cmdBomber, { output: 'target/bomber-osv-report.json' });
      cmd.hasOssToken && await run(
        `${cmdBomber} --provider ossindex --username ${process.env.OSSINDEX_USER} --token ${process.env.OSSINDEX_TOKEN}`,
        { output: 'target/bomber-oss-report.json' });
    }
    sumarizeBomber('target/bomber-osv-report.json', vulnerabilities);
    fs.existsSync('target/bomber-oss-report.json') && sumarizeBomber('target/bomber-oss-report.json', vulnerabilities);
  }

  if (cmd.useOSV) {
    !cmd.quick && await run('osv-scanner --sbom=target/bom-vaadin.json --json', { output: 'target/osv-scanner-report.json', throw: false });
    sumarizeOSV('target/osv-scanner-report.json', vulnerabilities);
  }

  if (cmd.useOWASP) {
    // https://github.com/jeremylong/DependencyCheck/issues/4293
    // https://github.com/jeremylong/DependencyCheck/issues/1947
    fs.existsSync('package-lock.json') && fs.unlinkSync('package-lock.json')
    let owaspArgs = `-DnvdApiKey=${process.env.NVD_API_KEY} -DnvdApiDelay=6000 -Dformat=JSON -q`;
    if (cmd.nvdCacheDir) owaspArgs += ` -DdataDirectory=${cmd.nvdCacheDir}`;
    if (cmd.skipNvdUpdate) owaspArgs += ` -DautoUpdate=false`;
    log(cmd.skipNvdUpdate ? `OWASP: using cached NVD database from ${cmd.nvdCacheDir}` : 'OWASP: downloading NVD database (no cache or update forced)');
    // Keep version in sync with .github/workflows/sbom.yml and .github/workflows/update-nvd-db.yml — NVD cache schema must match.
    !cmd.quick && await run(`mvn org.owasp:dependency-check-maven:12.2.2:check ${owaspArgs}`, { throw: false });
    sumarizeOWASP('target/dependency-check-report.json', vulnerabilities);
  }

  if (cmd.useFullOWASP) {
    let fullOwaspArgs = '-f JSON -f HTML --prettyPrint --out target --scan .';
    if (cmd.nvdCacheDir) fullOwaspArgs += ` --data ${cmd.nvdCacheDir}`;
    if (cmd.skipNvdUpdate) fullOwaspArgs += ` --noupdate`;
    log(cmd.skipNvdUpdate ? `Full OWASP: using cached NVD database from ${cmd.nvdCacheDir}` : 'Full OWASP: downloading NVD database (no cache or update forced)');
    !cmd.quick && await run(`dependency-check ${fullOwaspArgs}`);
    sumarizeOWASP('target/dependency-check-report.json', vulnerabilities);
  }



  // A snapshot has no version a verdict can name: `25.3-SNAPSHOT` would compare as the start of
  // the line, before any fix that shipped in a patch. Judge it as the newest release of its line,
  // which is the last thing cve-status measured and what the snapshot is built on.
  await loadCveStatus(currVersion.endsWith('-SNAPSHOT') && prev.lastPatch || currVersion);

  const errLic = checkLicenses(licenses, licenseWhiteList);
  const errVul = checkVunerabilities(vulnerabilities).err;
  const msgVul = checkVunerabilities(vulnerabilities).msg;
  let md = "";
  let html = `${STYLE}<h2>V${currVersion} Dependencies Report</h2>\n`;
  let errMsg = "#### Dependencies Report\n\n";
  let changed = 0;
  if (errVul) {
    errMsg += `- 🚫 Vulnerabilities:\n\n${errVul}\n`;
    md += `\n### 🚫 Found Vulnerabilities\n`;
    html += `\n<h3>🚫 Found Vulnerabilities</h3>\n`
    const errVuls = reportVulnerabilities(vulnerabilities, false);
    md += errVuls.md;
    html += errVuls.html;
  }
  if (msgVul) {
    errMsg += `- 🟠 Known Vulnerabilities:\n\n${msgVul}\n`;
    md += `\n### 🟠 Known Vulnerabilities\n`;
    html += `\n<h3>🟠 Known Vulnerabilities</h3>\n`;
    const knownVuls = reportVulnerabilities(vulnerabilities, true);
    md += knownVuls.md;
    html += knownVuls.html;
  }
  if(!errVul && !msgVul) {
    errMsg += `- 🔒 No Vulnerabilities\n`;
    md += `\n### 🔒 No Vulnerabilities\n`;
    html += `\n<h3>🔒 No Vulnerabilities</h3>\n`;
  }

  if (cmd.checkCoreLicenses) {
    if (coreLicensesResult) {
      md += `\n### 🚫 Found Core License Issues\n`;
      html += `\n<h3>>🚫 Found Core License Issues</h3>\n`;
      errMsg += `- 📔 Found Core License Issues:\n` + coreLicensesResult+`\n`;
      md += reportLicenses(coreLicenses).md;
      html += reportLicenses(coreLicenses).html;
    } else {
      errMsg += `- 📔 No Core License Issues\n`;
      md += `\n### 📔 CoreLicenses\n`;
      html += `\n<h3>📔 Core Licenses</h3>\n`;
    }
  }

  if (errLic) {
    md += `\n### 🚫 Found License Issues\n`;
    html += `\n<h3>>🚫 Found License Issues</h3>\n`;
    md += reportLicenses(licenses).md;
    html += reportLicenses(licenses).html;
  } else {
    errMsg += `- 📔 No License Issues\n`;
    md += `\n### 📔 Licenses\n`;
    html += `\n<h3>📔 Licenses</h3>\n`;
  }


  let cnt = reportFileContent("🌳 Maven Dependencies", 'target/tree-maven.txt', c => {
    return c.split('\n').map(l => l.replace(/^\[INFO\] +/, ''))
      .filter(l => l.length && !/^(Scanning|Building|---|Build|Total|Finished|BUILD)/.test(l)).join('\n');
  });
  md += cnt;
  html += cnt;

  cnt = reportFileContent("🌳 Npm Dependencies", 'target/tree-npm.txt', c => {
    return c.split('\n').map(l => l.replace(/ overridden$/, '')).filter(l => l.length && !/ deduped|UNMET OPTIONAL|no-name/.test(l)).join('\n');
  });
  md += cnt;
  html += cnt;

  for await (const v of [...new Set([prev.lastPatch, prev.prevMinor])]) {
    if (v !== currVersion) {
      const file = await downloadSbom(v);
      if (file) {
        const sum = await sumarizeDiffs('target/bom-vaadin.json', file, currVersion, v);
        cnt = reportDiffs(sum) || '';
        md += cnt;
        html += cnt;
        if (v === prev.lastPatch) {
          changed = Object.values(sum.components).filter(c => c.status !== 'same').length;
          const errDiff = checkDifferencess(sum);
          if (errDiff) {
            errMsg += `- 🟠 Changes in ${currVersion} since V${v}\n${errDiff}`;
          } else {
            errMsg += `- 🟢 No dependencies changes in ${currVersion} since V${v}\n`
          }
        }
      }
    }
  }

  ghaStepReport(md);
  fs.writeFileSync('target/dependencies.html', html);

  const { blocking, known } = compactVulnerabilities(vulnerabilities);
  const title = blocking.length
    ? `#### 🚫 SBOM: ${blocking.length} blocking, ${known.length} known`
    : `#### ✅ SBOM: nothing blocks, ${known.length} known`;
  const footer = [errLic ? `🚫 ${errLic.trim().split('\n').length} license issues` : '📔 Licenses ok'];
  changed && footer.push(`${changed} packages changed since ${prev.lastPatch}`);
  ghaSetEnv('DEPENDENCIES_REPORT', [title, '', ...blocking, ...known, '', footer.join(' · ')].join('\n'));

  err(errMsg);
  await onExit()

  if (errLic || errVul) {
    process.exit(1);
  }
}

main();
