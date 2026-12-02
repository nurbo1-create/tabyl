# Trivy: PR #29 follow-up

## Recheck after image changes — 2026-12-03

The image built from commit `d811a48` plus the Dockerfile change in this commit
upgrades available Debian packages and removes pip after installing the app.
Trivy 0.58.2 reported **PASS** with `--ignore-unfixed`: 0 fixable HIGH/CRITICAL
findings. The full scan reported **53 HIGH**, 0 CRITICAL Debian package findings;
the full report remains visible in the workflow. These are scanner findings,
not necessarily distinct CVEs. The remaining unfixed findings retain the
limited educational-demo risk acceptance described in security-check.md and
must be reviewed again as fixes become available. The app started healthy and
the local browser smoke test passed on this image. Removing pip reduces runtime
tools and removes the SBOM that caused the setuptools attribution; it does not
prove that the earlier attribution was a false positive.

GitHub Actions on the current PR head is still unconfirmed. Local scan results
do not guarantee future builds or CI will pass.

## Earlier scan before image changes

On 2026-12-03 (UTC+05), the backend image at commit `642cb6e` was built locally. Trivy 0.58.2 with `--severity HIGH,CRITICAL --ignore-unfixed --exit-code 1` returned **FAIL**: two fixable HIGH findings remained, `CVE-2026-124851` in Debian `libzstd1` and `CVE-2025-47273` attributed to setuptools. A subsequent `docker build --pull` still selected base digest `sha256:5b5fe805d367f8f5a359ded6ab2652b7f9a206453ee6ee789c0045ba6ec15016`; a new scan of that rebuilt image has not been recorded here.

The workflow prints a complete HIGH/CRITICAL report without gating, then gates separately on findings with available fixes. Unfixed issues remain visible in the full report and retain the educational-demo risk described in [security-check.md](../security-check.md). The earlier setuptools attribution to pip's SBOM is discussed there; it has not been established to be a false positive. Track follow-up in [#54](https://github.com/nurbo1-create/tabyl/issues/54).
