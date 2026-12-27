## 1. Implementation and qualification

- [ ] 1.1 Record actual alpha shortcut/DOM/speech regression baseline and distinguish approved new behavior from retained semantics; audit actual package APIs and pin published dependencies.
- [ ] 1.2 Implement stable game tree overlay and correction-safe personal branches, replay controls, notation navigation, variation promote/remove (personal siblings only), official-only and combined exports with fidelity tests; do not build standalone PGN/FEN import.
- [ ] 1.3 Replace legacy aria-hidden visual board/hidden grid with accessible interactive GigaBoard; implement touch/keyboard activation, move entry, sounds, focus/zoom handling and promotion.
- [ ] 1.4 Implement one scoped modern shortcut registry, Backspace rules, optional Esc, preserve ordinary editing, Tab and explicit return; test platform conflicts and no bracket/G bindings.
- [ ] 1.5 Implement lazy worker evaluation/PV preview/explicit insertion, generation cancellation; preserve official source metadata and concise selectable speech.
- [ ] 1.6 Test legal/illegal/check/promotions/Chess960 if supported, nested variations/correction, navigation/focus, mobile drag/touch, real-device acceptance in beta gate.

- [ ] 1.7 Implement and test explicit follow/inspect behavior across live appends, multi-move batches, duplicate and out-of-order events, reconnect, same-move convergence, authoritative shorter correction and completion; prove exact preservation of board, focus, notation, preview, personal tree/annotations and stable identity while inspecting; Return to Live preserves analysis and resumes follow.
- [ ] 1.8 Prove official main-line mutation rejection in reducers/API and UI, including promotion/deletion/reorder attempts at official nodes, completed games and later provider convergence; allow personal-only edits and validate both export profiles. Test shared live/historic game workspace without a separate Analyze route.
