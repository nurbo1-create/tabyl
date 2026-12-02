# Security scan notes

For the current PR workflow and the 2026-12-03 local recheck, see
[Trivy follow-up](security/trivy-follow-up.md). The results below are historical;
the workflow now prints all HIGH/CRITICAL findings and gates on fixable ones.

## Recheck and educational-demo risk — 2026-12-01

For PR #29 commit `df939a9`, the official `python:3.12-slim` image was pulled
again. The latest available digest was
`sha256:5b5fe805d367f8f5a359ded6ab2652b7f9a206453ee6ee789c0045ba6ec15016`.
Building with `--pull` and scanning the resulting image in
[GitHub Actions](https://github.com/nurbo1-create/tabyl/actions/runs/46655266026)
still produced 54 HIGH Debian package findings and 1 HIGH setuptools finding;
the image security check is **FAIL**, not a pass. These are package findings,
not necessarily 55 distinct CVEs. The frontend and Python dependency audit jobs
passed in that run. The findings include packages with no fixed Debian version
reported by Trivy; the setuptools metadata caveat is described below.

**Educational-demo risk accepted by Amir for this limited purpose:** the
remaining HIGH findings may be present in the local, isolated course demo.
This does not establish acceptance by the whole team or approval for public or
production deployment. Keep access limited, use synthetic data, run the backend
as its existing unprivileged user, and do not suppress the scan. Rebuild and
rescan with current upstream images before the demo and when fixes are available;
resolve or explicitly reassess each remaining finding with the team before any
broader deployment. The CI image check remains failing while findings persist.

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
