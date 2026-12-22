import { readFileSync } from "node:fs"
import { join } from "node:path"

type OwnPackage = {
  version: string
  peerDependencies: Record<string, string>
}

/** The kemptlint package's folder, from both `src` and `dist`. */
export const packageDir: string = join(import.meta.dirname, "..")

export const ownPackage: OwnPackage = JSON.parse(
  readFileSync(join(packageDir, "package.json"), "utf8"),
)
