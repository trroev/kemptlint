import { existsSync } from "node:fs"
import { dirname, join } from "node:path"
import { createNodeResolver } from "eslint-plugin-import-x"

type Resolver = ReturnType<typeof createNodeResolver>

export const EXTENSIONS = [
  ".ts",
  ".tsx",
  ".mts",
  ".cts",
  ".js",
  ".jsx",
  ".mjs",
  ".cjs",
]

const OPTIONS = {
  conditionNames: ["types", "import", "require", "default"],
  // `./a.js` may be `./a.ts`.
  extensionAlias: {
    ".cjs": [".cts", ".cjs"],
    ".js": [".ts", ".tsx", ".js"],
    ".mjs": [".mts", ".mjs"],
  },
  extensions: [...EXTENSIONS, ".d.ts", ".json", ".node"],
}

const plain = createNodeResolver(OPTIONS)
const resolvers = new Map<string, Resolver>()

/** A resolver that knows the `paths` of the tsconfig nearest to a folder. */
const resolverFor = (dir: string): Resolver => {
  const known = resolvers.get(dir)
  if (known) {
    return known
  }
  const configFile = join(dir, "tsconfig.json")
  const parent = dirname(dir)
  let resolver = plain
  if (existsSync(configFile)) {
    resolver = createNodeResolver({
      ...OPTIONS,
      tsconfig: { configFile, references: "auto" },
    })
  } else if (parent !== dir) {
    resolver = resolverFor(parent)
  }
  resolvers.set(dir, resolver)
  return resolver
}

/**
 * Makes an alias such as `@/a` count as local code. `eslint-import-resolver-typescript`
 * does this too, but npm refuses to install it beside ESLint 10.
 */
export const resolver: Resolver = {
  clearCache: () => {
    plain.clearCache()
    resolvers.clear()
  },
  interfaceVersion: 3,
  name: "kemptlint",
  resolve: (specifier, file, ...rest) => {
    const found = resolverFor(dirname(file)).resolve(specifier, file, ...rest)
    // A tsconfig that can't be read shouldn't hide everything else.
    return found.found ? found : plain.resolve(specifier, file, ...rest)
  },
}
