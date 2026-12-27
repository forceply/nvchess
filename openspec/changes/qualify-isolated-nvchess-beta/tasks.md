## 0. Early GPL public-repository admission (before public CI and Git-linked beta)

- [ ] 0.1 Independently audit full reachable history, all branches/tags/refs, current main and alpha/beta source/working tree for secrets, proprietary material, private data and licensing; preserve sanitized evidence, do not disclose real secrets or private source. Rotate credentials and obtain explicit approval before irreversible remediation if findings occur.
- [ ] 0.2 Prepare separately reviewed docs/license/notices-only GPL-3.0-or-later admission on main (review historical Lichess-derived material, Stockfish corresponding source, third-party attribution, compatible packages/assets); verify exact production runtime/manifests/lock/deployed artifact and existing alpha branch unchanged. No production deployment or tag.
- [ ] 0.3 Obtain explicit owner acceptance of audit and visibility change; only then enable public secret-free GitHub Actions and connect Vercel beta project to beta branch. Verify beta isolation/access protection and existing production unchanged. No announcements/marketing or user contact.

## 1. Implementation and qualification

- [ ] 1.1 Record immutable alpha baseline and coordinated changes; verify Vercel beta project/branch/domain isolation, DNS and noindex, separate Neon branch and beta environment, cron and release workflows; verify production unchanged. Record the direct deployment gate and owner decision (Vercel Hobby/private org restriction; no public flip, private transfer/mirror or plan purchase without explicit consent); provision beta-only Neon compute/runtime credentials only after approved deployment path. Check project access protection before and after deploying.
- [ ] 1.2 Run full offline typegen/typecheck/tests/build, strict validation, lock and security/provenance checks; add actual fixtures and browser mobile/layout regression tests; no hosted Actions while private.
- [ ] 1.3 Benchmark paired cold/warm/slow-network/outage scenarios and report p95/cache/CPU/RSS/request counts, bundle and LCP/CLS; enforce correctness/focus/latency thresholds or report owner decision.
- [ ] 1.4 Run real Mac Safari fullscreen/VoiceOver, iPhone VoiceOver, Windows JAWS/NVDA, low-vision zoom/contrast and keyboard tests; record exact spoken results and missing cells.
- [ ] 1.5 Complete GPL and full history/refs credential/publication review; do not disclose private evidence or remediate irreversibly without owner approval; prepare accessible migration/shortcuts guide.
- [ ] 1.6 Produce independent beta release receipt and rollback, owner acceptance then optional existing user invitation separately; never promote production, publish repository or tag without authorization.

- [ ] 1.7 Include independent combined data/workspace and mobile/desktop tests of explicit follow-live versus inspection, official main-line mutation rejection, correction-safe personal analysis, archived game analysis and accessible legacy `/analyze` retirement. Do not mark the beta ready before these pass.
