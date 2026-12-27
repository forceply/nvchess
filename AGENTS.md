# NVChess engineering guidance

Read [ADR 001: broadcast-first product boundary](openspec/adr/001-broadcast-first-product-boundary.md), [the coordinated beta plan](openspec/beta-redesign-plan.md), the applicable OpenSpec change, and [CONTRIBUTING.md](CONTRIBUTING.md) before modifying behavior.

- NVChess serves live and archived chess broadcasts with accessible analysis in context; it is not a general chess workstation. Keep the official main line immutable to users and personal analysis independent of incoming revisions.
- Keep beta and production isolated; do not release, invite testers or change production without explicit owner approval. Use lawful fixtures and keep credentials/private source out of the repository.
- Respect [ForcePly engineering guidance](https://github.com/forceply/.github), GPL license boundaries and documented dependency layering. Verify on real devices before claiming accessibility parity; never mark unverified gates complete.
