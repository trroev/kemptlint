# Coding standards

What lint can't check. Reviewers check it instead.

## TypeScript

- Make invalid states unrepresentable: use discriminated unions over optional fields or several booleans.
- Give `null` and `undefined` one meaning each per concept (`null` = deliberately empty, `undefined` = not provided). At boundaries, follow the external API.
- Declare constants `as const satisfies <Type>` and derive unions from them.
- Fix a loose type at its source instead of asserting. Generate types for external services from their schema.
- Prefer flat object types over deep `&` intersections.
- Take an object for 2+ meaningful params, unless positional reads naturally (`clamp(value, min, max)`).
- Return a value per union case with an exhaustive `switch` or a `satisfies Record<Union, …>` lookup. Use ts-pattern only for nested or structural matching.
- Give generics descriptive names when there are several (`TData`, `TError`).

## Naming and modules

- Acronyms are words (`parseUrl`).
- Module-level constants with fixed values (primitives, `as const` lists and lookup tables) are `CONSTANT_CASE`. Computed values and names a framework requires, such as Next's `contentType`, aren't.
- An `index.ts` exposes one component or module, or a package entry point. It never gathers unrelated modules.

## React

- A hook returns a single value, a `[value, setValue]` pair, or an object for anything more.
- A prop that only seeds state is `initialX` or `defaultX`. Reset state with `key`, not an Effect.
- Feature components keep props required, design-system primitives excepted.
- State goes in its category: server cache, URL, form, shared UI or local.
- Put error boundaries at the framework's route level and around widgets that can fail independently.
- Keep auth tokens in HttpOnly cookies or behind a backend-for-frontend.

## Tests

- Test user-visible behaviour, and query by role or label first.
- Test names state the behaviour and the condition. `should … when …` is optional.
- Keep snapshots small and focused.
