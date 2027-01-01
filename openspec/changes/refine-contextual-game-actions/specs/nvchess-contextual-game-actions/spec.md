## ADDED Requirements

### Requirement: Minimal accessible game controls
The game SHALL provide five replay controls, a standard compact nonmodal header download menu, a shared sound toggle and conditional Return to Live. There SHALL be no redundant move-input dialog and general Settings SHALL retain consistent meaning. Official source SHALL be one descriptive icon link to the original verified URL.

#### Scenario: Use download actions
- **WHEN** the game download trigger is activated
- **THEN** the viewport-contained menu SHALL offer Copy FEN, downloadable FEN, official PGN and official plus personal PGN
- **AND** arrow/Home/End keys navigate, Escape restores focus and outside action dismisses the menu without obscuring the board
- **AND** game Sound SHALL precede the standard theme/contrast/help/Settings order, with conditional Return to Live in its own contextual slot.

### Requirement: Shared sound and safe Settings return
General Settings and game Sound SHALL use the same persisted preference. Settings SHALL provide Back to exact allowlisted internal origin including query or Live fallback, restoring the same-tab game workspace without mutating official data.

#### Scenario: Return from Settings
- **WHEN** a visitor toggles sound, creates a personal branch and opens Settings from the game
- **THEN** Settings reflects the same sound value and Back restores the local workspace and reconciles new official data
- **AND** malicious or external return URLs are rejected.

### Requirement: Evidence-bound clocks
The game SHALL show fixed aligned per-color clock values derived only from explicit PGN clock samples or exact matching qualified Chess.com provider snapshot. Missing, historical, stale, personal and latest report evidence SHALL be conveyed by accessible names/tooltips and on-demand announcements. It SHALL never invent initial time or a running countdown, alter official PGN, or announce on a timer.

#### Scenario: Inspect historical and current clock values
- **WHEN** a visitor watches current official moves or navigates earlier/personal positions
- **THEN** each color clock SHALL show matching observed evidence with provenance or unavailable
- **AND** the orientation SHALL remain aligned and visible clock content SHALL be numeric time or an em dash only
- **AND** stale reports SHALL retain a non-text dashed outline, without repeating provenance text
- **AND** the visitor can announce White with [, Black with ], both with backslash.

### Requirement: Bounded replay and square exploration
Verified adjacent same-context moves SHALL glide briefly; rapid, jump or different-context updates SHALL snap without queueing. System reduced motion SHALL be honored. Cmd/Ctrl+B SHALL enter actual board grid square navigation, while Escape/Backspace SHALL return to normal replay.

#### Scenario: Explore squares and resume move navigation
- **WHEN** the visitor invokes Cmd/Ctrl+B and presses arrows or Home/End
- **THEN** the actual grid focus SHALL move without changing viewed ply
- **AND** Escape or Backspace returns arrow ownership to replay
- **AND** editable fields, IME and context interactions retain their input semantics.


### Requirement: Explicit board exploration and truthful player identity
The visitor SHALL be able to explicitly enter square navigation via Cmd/Ctrl+B or keyboard Tab, with prominent two-tone focus and distinct selected-origin highlight. Mouse or touch interaction SHALL NOT change replay-arrow ownership. Player rows SHALL show actual names and supplied title/rating/team metadata while keeping aligned orientation and clocks.

#### Scenario: Pointer selection followed by replay
- **WHEN** a visitor clicks or taps a square and then presses a replay arrow
- **THEN** the arrow SHALL navigate the game, not the grid
- **AND** the visible selected origin SHALL remain distinct from keyboard focus while selecting a piece
- **AND** explicit square navigation SHALL give grid arrows to GigaBoard without changing ply until Escape or Backspace.

#### Scenario: Flip with player identity
- **WHEN** a visitor flips the board using the curved-arrow control
- **THEN** both actual player names and clocks SHALL follow orientation
- **AND** optional data SHALL be shown only when present, with narrow visual layout and complete accessible identity.

### Requirement: Minimal footer and retained source notices
The footer SHALL retain accessible About, existing ForcePly destination and catalogue Refresh where applicable, without redundant tagline or repeated source notice. The About page SHALL retain application source, GPL-3.0-or-later license, Stockfish corresponding source/build instructions and third-party notices.

#### Scenario: Find legal notices
- **WHEN** a visitor opens About from the footer or existing navigation
- **THEN** all source and license notices SHALL remain directly accessible
- **AND** ForcePly's footer link SHALL use verified first-party mark variants or accessible text fallback.
