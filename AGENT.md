# AGENT.md

This repository uses Svelte with TypeScript. Frontend work must follow these rules strictly.

## Core Rules

- Keep components small, focused, and named after a single responsibility.
- Split large Svelte files early. Do not leave layout, state transitions, persistence, and repeated markup in one file.
- Keep `App.svelte` as a composition layer. It may coordinate state, but it must not become the main place for repeated UI markup.
- Prefer explicit one-way data flow with typed props and clear callbacks or events.
- Preserve existing behavior unless the task explicitly asks for product changes.
- Use TypeScript for all shared state, component props, and helper functions.

## Svelte Structure

- Organize each component in this order:
  - imports
  - type imports
  - props
  - derived values
  - handlers
- Avoid long inline expressions and anonymous event handlers in markup.
- Move repeated or non-trivial logic into named functions.
- Keep conditional blocks shallow and easy to scan.
- If a component exceeds roughly 150 lines, evaluate whether it should be split again.

## Separation Of Concerns

- Put reusable domain logic, parsing, persistence, and browser-independent state transitions in `.ts` modules.
- Put presentational UI in `src/lib/components`.
- Keep browser API integration isolated and easy to identify.
- Do not duplicate derived state when it can be computed from source state.

## Styling

- Keep app-wide tokens, resets, and layout primitives in global CSS.
- Keep component-specific styles inside the component that owns the markup.
- Reuse spacing, radius, and color patterns instead of introducing arbitrary new values.
- Ensure every frontend change works on both small and large screens.

## Quality Gate

Before finishing frontend work:

- Run `npm run check`.
- Remove dead code and unused imports.
- Confirm component APIs are small and understandable.
- Confirm the final structure is easier to read than the starting point.
