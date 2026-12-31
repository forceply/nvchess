## ADDED Requirements
### Requirement: Bounded protected beta diagnostic
The temporary protected beta diagnostic SHALL admit only the known stored signed public Lichess Large thumbnail for its fixed tournament, and SHALL fail closed without following redirects or persisting content.
#### Scenario: Authorized exact beta probe
- **WHEN** an authorized operator requests the fixed ID on the existing protected beta alias
- **THEN** the server resolves the stored signed URL by parameterized exact ID and performs at most one ordinary credential-free request within the size/time limits.
#### Scenario: Provider declines delivery
- **WHEN** the endpoint returns a challenge, redirect, non-success, explicit restrictive CORP, private response, invalid format or oversized content
- **THEN** no body is relayed or stored and the diagnostic reports a bounded reason.
#### Scenario: Wrong environment or identity
- **WHEN** the route is requested outside a Vercel beta branch or with a different ID, non-GET method, hostname or query
- **THEN** it responds not found without contacting a provider.
