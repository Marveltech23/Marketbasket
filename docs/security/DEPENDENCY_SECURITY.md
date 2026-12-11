# Dependency & Supply-Chain Security — MarketBasket Abuja

**Package Manager:** npm (lockfile committed: `package-lock.json`)  
**Current Audit Status (2026-12-03):** `0` Critical · `0` High · `0` Moderate · `0` Low (`165` total packages audited)

---

## 1. Automated Monitoring & Gates
- **GitHub Dependabot (`.github/dependabot.yml`):** Scans `npm` and `github-actions` ecosystems every Monday at 06:00 WAT (`Africa/Lagos`) and opens labeled security PRs.
- **GitHub Actions Release Gate (`.github/workflows/security-ci.yml`):**
  - Uses `npm ci` (strict lockfile reproducibility, prevents silent transitive drift).
  - Runs `npm audit --audit-level=high` on every PR, push to `main`/`staging`, and weekly cron schedule — **Critical and High vulnerabilities block merge/deployment**.
  - Pins all third-party GitHub Actions to **immutable 40-character commit SHAs** (mitigates tag-hijacking supply-chain attacks).

## 2. Production Dependency Inventory
- `react` & `react-dom` (`^19.0.0`): Core UI runtime (auto-escapes JSX text nodes against XSS).
- `@supabase/supabase-js` (`^2.119.0`): PostgREST, Auth JWT, Storage, and Realtime client.
- `lucide-react` (`^1.16.0`): Static SVG icon components (zero runtime network calls).
- `canvas-confetti` (`^1.9.4`): Lightweight client celebration effect.
- `@vercel/analytics` (`^1.6.x`): Privacy-friendly cookie-less page telemetry (allowlisted explicitly in `vercel.json` CSP).

## 3. Dependency Approval Policy
Before adding any new package to `package.json`:
1. Confirm it is actively maintained (recent releases, reputable maintainers, clean license).
2. Run `npm audit` immediately after installing and inspect transitive dependency count.
3. Never install browser-side cryptographic libraries when native Web Crypto (`crypto.subtle` / `crypto.getRandomValues`) suffices.
4. Keep Deno Edge Function imports pinned to explicit exact versions (e.g., `@supabase/supabase-js@2.49.1`, `std@0.224.0`).

## 4. Vulnerability Exception Process
If a High vulnerability exists only in a build-time devDependency with no upstream patch yet:
1. Document the CVE, exploitability analysis, and compensating controls in a PR comment.
2. Require explicit Owner sign-off and a maximum 14-day remediation deadline.
3. Critical production vulnerabilities are **never** waived.
