# Security scan notes

Local scan on 2026-12-01 of the `python:3.12-slim` based backend image built
from this branch: Trivy 0.58.2 reported 54 HIGH findings in Debian packages
and one HIGH finding attributed to setuptools. The image scan failed; these
are scanner findings, not a demonstrated exploit. Several Debian findings
were reported without a fixed package version. Investigate the base image and
the setuptools finding before treating the image as cleared for release.

Triage on the SQLite-enabled Docker image: `python -m pip show setuptools`
reported that setuptools was not installed, and no setuptools-named path was
found inside `pip`. Pip's `pip/_vendor/bom.cdx.json` does reference setuptools
70.3.0. This is evidence for investigating the source of Trivy's finding; it
does not by itself establish that the advisory is inapplicable.

Separately, `pip-audit` against the rebuilt image's installed Python packages
reported no known vulnerabilities, while noting that the local `tabyl-backend`
project itself could not be checked against PyPI. `npm audit --audit-level=high`
on the frontend lockfile reported no vulnerabilities. Results reflect package
versions and advisory data at the time of the scan and can change on rebuild.

The Actions workflow runs dependency checks and scans the backend image. It
fails on HIGH or CRITICAL image findings rather than hiding them. This is a
baseline scan, not a complete security review. The project remains intended
for local, limited demonstration, as documented in `docs/demo.md`.
