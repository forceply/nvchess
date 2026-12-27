# Security Policy

## Reporting a Vulnerability
If you discover a security issue in NVChess (such as an XSS vector in PGN/broadcast rendering, SSRF in broadcast proxy endpoints, or exposed operational configuration):

- Please use GitHub's private Security Advisory flow ("Report a vulnerability") on this repository once public, or contact the maintainer privately before disclosing publicly.
- Do not include real credentials, tokens, or private user data in public issues.

## Security Scope Notes
- NVChess does not maintain user accounts, passwords, or personal payment data.
- Local PGN files uploaded on `/analyze` are processed entirely in the browser; Stockfish analysis runs client-side in WebAssembly.
- Broadcast refresh cron endpoints are protected via `CRON_SECRET` when configured.
