| Convention | Biome | oxlint + oxfmt | ESLint + Prettier |
| --- | --- | --- | --- |
| No `any` | ✓ | ✓ | ✓ |
| No `enum` | ✓ | Gap: no native rule | ✓ |
| At most 3 parameters | ✓ | ✓ | ✓ |
| Switches over a union handle every case | ✓ [1] | ✓ [2] | ✓ [2] [3] |
| Exported functions declare their return type | Gap: only a rule for all functions | ✓ | ✓ |
| Generics are `T` or `TName` | ✓ | Gap: no native rule | ✓ |
| Booleans read as questions | Gap: needs type information | Gap: no native rule | ✓ [2] [3] |
| No default exports | ✓ | ✓ | ✓ |
| No components defined inside components | ✓ | ✓ | ✓ |
| Imports are grouped and sorted | ✓ | ✓ | ✓ |
| Named imports are sorted | ✓ | Gap: oxfmt has no option | ✓ |
| No semicolons | ✓ | ✓ | ✓ |

1. nursery
2. type-aware
3. needs TypeScript below 6.1
