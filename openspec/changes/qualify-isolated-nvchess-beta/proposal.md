## Why

The sole existing user relies on the current production site. A separately deployed beta is needed for development and rigorous acceptance, not a silent production cutover.

## What Changes

Define independent review, performance, accessibility, deployment isolation, source/secret hygiene and explicit owner acceptance before inviting the tester or changing production.

## Capabilities

### New Capabilities

- `nvchess-beta-release`: Define independent review, performance, accessibility, deployment isolation, source/secret hygiene and explicit owner acceptance before inviting the tester or changing production.

### Modified Capabilities

None (initial alpha migration remains separately tracked; see coordinated plan).

## Impact

Implementation is limited to beta; production main, real user, visibility, release tags and credentials remain untouched. See ../../beta-redesign-plan.md for sequencing and owner decisions.
