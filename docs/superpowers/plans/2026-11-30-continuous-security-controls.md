# Security handoff: continuous security checks

## Status
Planning-only handoff for the OpenCode agent. This branch does not claim that the repository currently has a known vulnerable dependency or leaked secret.

## Baseline observed
- `.github/workflows/ci.yml` currently installs with pnpm 9.15.0, runs `pnpm test` and `pnpm build`.
- `package.json` does not currently define a lint script.
- The project is TypeScript/Next.js 15 with pnpm and Vitest.
- Existing CI does not visibly run dependency auditing, secret scanning or SAST.

## OpenCode agent mission
Inspect the full repository and CI behavior, then implement a proportionate, low-noise security baseline. Do not add tools merely to inflate the checklist.

### 1. Dependency and supply-chain security
- Review direct and transitive dependencies, lockfile integrity, package lifecycle scripts and known advisories.
- Choose the least disruptive supported dependency audit mechanism. Account for pnpm 9 and the current Node version.
- Decide whether Dependabot or Renovate is already configured before adding another updater.
- Do not auto-upgrade major versions or blindly apply `pnpm audit --fix`.
- Separate production-impacting advisories from development-only findings and document exceptions with expiry/review criteria.

### 2. Secret scanning
- Add a maintained secret scanner appropriate for GitHub Actions (for example, Gitleaks) only after reviewing its current official action/version and permissions.
- Scan the working tree and, where supported, relevant history without exposing discovered secret values in logs.
- Ensure test fixtures and example placeholders do not trigger broad suppressions.
- Do not rotate/revoke credentials or rewrite Git history. Escalate confirmed exposure to the owner with a sanitized report.

### 3. Static analysis
- Evaluate CodeQL for the actual TypeScript/JavaScript codebase and the repository's available GitHub permissions.
- Add SAST only if the resulting signal is actionable and compatible with the current workflow.
- Avoid duplicate scanners with overlapping coverage unless the second tool provides distinct value.
- Ensure actions use maintained versions and least-privilege workflow permissions. Pin actions to immutable SHAs where practical and document update ownership.

### 4. CI quality gates
- Keep the existing test and build commands intact.
- Do not invent a lint command: add one only if a real lint configuration and script are introduced and verified.
- Make security jobs fail on confirmed high-confidence findings, with a documented process for triage and temporary exceptions.
- Consider concurrency, forked PR behavior, permissions, caching integrity and untrusted PR code execution.
- Never expose deployment secrets to untrusted pull-request workflows.
- Keep checks useful on both pushes and pull requests without running duplicate expensive jobs unnecessarily.

## Required evidence
- Document the exact workflows and configuration files changed.
- Include scanner versions/action SHAs, permissions, triggers and failure conditions.
- Add a small safe fixture/test for configuration parsing only if it materially verifies the setup.
- Run CI-equivalent commands locally where possible and record actual results. If execution is unavailable, mark NOT RUN.
- Confirm no secret values appear in logs or artifacts.
- Provide a short operator guide for triaging findings and updating tools.

## Compliance gate (AGENTS.md)
Changes to security controls, data flows, credentials, incident response or retention must be checked against the permanent AGENTS.md checklist. Update legal/compliance documents and vigência in the same change when required. Run `pnpm test` and `pnpm build`; do not claim completion if they were not executed.

## Safety constraints
- Never work on `main`; do not merge.
- No automated mass dependency upgrades.
- No secret rotation, revocation, history rewrite or production setting changes without explicit owner authorization.
- Do not suppress a real finding merely to get a green check.
- Keep this PR limited to automated security checks; database and secrets remediation belongs in the dedicated database/secrets PR.
