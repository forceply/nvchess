## ADDED Requirements

### Requirement: Production isolation
The system SHALL use a separate beta project/domain and database credentials/branch with automatic beta-only deployment after a supported, owner-approved Git integration path is established while leaving existing production untouched.

#### Scenario: Verified production isolation
- **WHEN** an implementing agent pushes to beta after the integration is qualified
- **THEN** the beta updates independently and production domain, DB and Git refs stay unchanged

### Requirement: Real-device accessibility and measured performance
The system SHALL record reproducible correctness, automated and physical AT evidence and actual latency targets before recommending a beta to the existing user.

#### Scenario: Verified real-device accessibility and measured performance
- **WHEN** only emulation succeeds but actual iPhone VoiceOver or Windows screen-reader evidence is missing
- **THEN** the receipt states that acceptance remains open and does not invite the tester or promise accessibility parity

### Requirement: Explicit release and public visibility gates
The system SHALL obtain owner consent after source/provenance/security and real acceptance review before any repository visibility change, tester invitation or stable deployment.

#### Scenario: Verified explicit release and public visibility gates
- **WHEN** beta qualification passes and a new release is proposed
- **THEN** existing production remains accessible; the owner receives exact receipts and separate choices before any cutover

### Requirement: Protected beta deployment preconditions
The system SHALL keep all beta deployments owner-protected until internal qualification and separate owner approval; SHALL report blocked Git integration honestly and SHALL NOT expose source or incur costs to work around private organization repository restrictions without approval.

#### Scenario: Direct Git integration unavailable
- **WHEN** the host plan cannot deploy the private organization repository
- **THEN** the beta branch, prepared project, domain and isolated DB remain separate from production; the owner receives supported options and no publication, purchase, transfer or live deployment claim is made.

### Requirement: Early GPL repository admission
The system SHALL require sanitized complete secret and provenance review of current main, alpha/beta and all public refs/history, correct GPL-3.0-or-later source availability and notices, independently reviewed docs-only licensing admission on main without altering production runtime or deployment, and explicit owner visibility approval before enabling public CI and Git-linked beta. No private reference implementation source or credentials, no promotion as part of the gate.

#### Scenario: Repository is prepared for public admission
- **WHEN** the review detects a private credential, unadmitted copyrighted component or incomplete history coverage
- **THEN** public visibility and Git integration remain blocked until safe remediation, credential rotation where needed, complete evidence and owner approval; existing main runtime and alpha branch remain intact.

### Requirement: Broadcast workspace end-to-end acceptance
The release review SHALL independently verify live and historical broadcast analysis, immutable official main line, explicit following and correction-safe inspection, including actual browser and assistive-technology outcomes. Standalone Analyze retirement in beta SHALL be an explicit scope decision, not a silently omitted legacy parity gate.

#### Scenario: Final beta acceptance evaluates overlapping updates
- **WHEN** qualification runs with appends, reconnects, correction, historical inspection, personal variations, engine preview and attempted official mutations
- **THEN** acceptance requires the official line to reflect verified provider data exactly, personal work and focus to persist, Return to Live to work, and the broadcast-first navigation and historic workspace to pass; any missing evidence is reported rather than waived.
