# kemptlint

Installs one person's lint and format conventions into a repo, in whichever toolchain the repo chooses. It can also turn on type-checker strictness.

## Language

**Convention**:
A style decision held independently of any tool, such as "no enums".
_Avoid_: Rule (when meaning the decision), standard

**Rationale**:
Why a Convention is held. It belongs to the Convention, so it's the same for every Toolchain. Why a Toolchain can't enforce a Convention belongs to the Gap instead.
_Avoid_: Justification, reason

**Section**:
The group a Convention is listed under, such as "Types" or "Formatting". Every Convention has exactly one, and the order is fixed. A Gap line's `section` is something else: a heading in `CODING_STANDARDS.md`.
_Avoid_: Category, group

**Rule**:
One toolchain's enforcement of a Convention, such as Biome's `noEnum`. A Convention maps to one Rule or to several Rules in the same Toolchain.
_Avoid_: Lint, check

**Canonical rule list**:
The single list of Conventions, including every curated Rule kept beyond the Baseline, each mapped to a Rule in every Toolchain or marked as a Gap. Every Toolchain's config is generated from it.
_Avoid_: Preset, rule set

**Toolchain**:
A linter and formatter pair a repo can choose: Biome; oxlint + oxfmt; ESLint + Prettier.
_Avoid_: Stack, provider

**Baseline**:
A Toolchain's own recommended Rules, including those it groups by library, at their default severities. kemptlint may choose which groups are on, never which Rules are in them, except to turn off one that conflicts with a Convention. Not part of the Canonical rule list, not fixture-tested, not claimed.
_Avoid_: Defaults, core

**Shared tsconfig**:
The optional set of type-checker strictness settings a repo can extend, the same for every Toolchain. Not part of the Canonical rule list, and never fills a Gap.
_Avoid_: Base tsconfig, TypeScript preset

**Gap**:
A Convention that a Toolchain doesn't enforce by default, including one it could enforce only if the user turned something on.
_Avoid_: Unsupported, missing rule

**Fixture**:
A source file that violates exactly one Convention, shared by every Toolchain's tests. The clean Fixture violates none.
_Avoid_: Sample, test case

**Coverage**:
Which Conventions each Toolchain enforces by default, proven by their Fixtures, and where it has Gaps. A Convention is either covered or a Gap; there is no partial state.

**Judgement call**:
A convention no Toolchain can check mechanically. It lives in the repo's `CODING_STANDARDS.md` for reviewers, not in the Canonical rule list.
_Avoid_: Soft rule, guideline

**Gap line**:
The sentence in a repo's `CODING_STANDARDS.md` that states a Convention its Toolchain has a Gap for, so reviewers check what the tools can't. It differs by Toolchain; Judgement calls don't.
_Avoid_: Fallback rule, manual rule

**Breaking change**:
A change to kemptlint where updating it, and nothing else, could make a passing repo fail its lint run or force an edit there. New findings from updating the linter itself don't count.
_Avoid_: Major change
