#!/usr/bin/env bash
# Writes the full dependency resolution of the reactor, encrypted with scripts/dependencies-public.pem,
# to the given directory as dependencies.tar.gz.enc plus the AES key wrapped in dependencies.key.enc.
# The archive contains:
#   effective-pom.xml    effective POM, each value annotated with the file and line it comes from
#   dependency-tree.txt  verbose tree, with managed versions and conflict resolution
#   bom.json             CycloneDX aggregate SBOM
#   bomber-ossindex.html bomber vulnerability report from OSS Index (needs OSSINDEX_USER and OSSINDEX_TOKEN)
#
# To decrypt:
#   openssl pkeyutl -decrypt -inkey private.pem -pkeyopt rsa_padding_mode:oaep -in dependencies.key.enc -out key
#   openssl enc -d -aes-256-cbc -pbkdf2 -pass file:key -in dependencies.tar.gz.enc | tar xz
set -euo pipefail

# bomber reports nothing and exits 0 when OSS Index rejects the credentials, so check them first
curl -sS --fail -o /dev/null -u "$OSSINDEX_USER:$OSSINDEX_TOKEN" \
  -H 'Content-Type: application/json' -d '{"coordinates":["pkg:maven/org.slf4j/slf4j-api@2.0.17"]}' \
  https://ossindex.sonatype.org/api/v3/authorized/component-report \
  || { echo "OSS Index rejected the credentials in OSSINDEX_USER/OSSINDEX_TOKEN" >&2; exit 1; }

scripts=$(cd "$(dirname "$0")" && pwd)
pubkey=$scripts/dependencies-public.pem

# the boms, bundles and plugin poms are not in git, they are generated from versions.json
"$scripts/generateBoms.sh"

out=${1:-target/dependencies}
mkdir -p "$out"
out=$(cd "$out" && pwd)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

mvn -B -ntp org.apache.maven.plugins:maven-help-plugin:3.5.1:effective-pom \
  -Dverbose -Doutput="$work/effective-pom.xml"

mvn -B -ntp org.apache.maven.plugins:maven-dependency-plugin:3.8.1:tree \
  -Dverbose -DoutputFile="$work/dependency-tree.txt" -DappendOutput=true

mvn -B -ntp org.cyclonedx:cyclonedx-maven-plugin:2.9.1:makeAggregateBom \
  -DoutputFormat=json -DoutputName=bom -DoutputDirectory="$work"

# bomber writes the html report to a timestamped file in the current directory
(
  cd "$work"
  bomber scan bom.json --output html --provider ossindex \
    --username "$OSSINDEX_USER" --token "$OSSINDEX_TOKEN"
  mv ./*-bomber-results.html bomber-ossindex.html
)

# RSA can only encrypt a few bytes, so the archive goes with a random AES key wrapped with the public key
openssl rand -hex 32 > "$work/key"
tar -C "$work" -cz effective-pom.xml dependency-tree.txt bom.json bomber-ossindex.html \
  | openssl enc -aes-256-cbc -pbkdf2 -pass file:"$work/key" -out "$out/dependencies.tar.gz.enc"
openssl pkeyutl -encrypt -pubin -inkey "$pubkey" -pkeyopt rsa_padding_mode:oaep \
  -in "$work/key" -out "$out/dependencies.key.enc"
