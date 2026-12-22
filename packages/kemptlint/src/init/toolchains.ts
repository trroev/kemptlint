import type { Toolchain } from "../shape.ts"
import type { ConfigFile } from "./configs.ts"
import type { Package } from "./repo.ts"
import type { Tool } from "./tools.ts"

import { ownPackage } from "../own-package.ts"
import { listedDomains } from "./biome-domains.ts"
import { biomeConfig, oxfmtConfig, oxlintConfig } from "./configs.ts"

export type ToolchainSetup = {
  label: string
  /** The tools it runs, so their configs are its own and not another setup's. */
  tools: Tool[]
  /** Peer dependencies `init` installs. */
  packages: string[]
  scripts: { lint: string; format: string }
  /** The configs that point at kemptlint. The linter's comes first. */
  configs: [linter: ConfigFile, ...others: ConfigFile[]]
  /** Library rule groups to turn on, given what the packages list. */
  domainsFor: (packages: Package[]) => string[]
  /** Whether lint fails on tsconfig options that TypeScript 7 removed. */
  needsTypeScript7Config: boolean
}

export const SETUPS: Record<Toolchain, ToolchainSetup> = {
  biome: {
    configs: [biomeConfig],
    domainsFor: listedDomains,
    label: "Biome",
    needsTypeScript7Config: false,
    packages: ["@biomejs/biome"],
    scripts: {
      // `biome lint` would skip formatting and import order.
      format: "biome check --write --linter-enabled=false",
      lint: "biome check --error-on-warnings",
    },
    tools: ["biome"],
  },
  oxlint: {
    configs: [oxlintConfig, oxfmtConfig],
    domainsFor: () => [],
    label: "oxlint + oxfmt",
    needsTypeScript7Config: true,
    packages: ["oxlint", "oxlint-tsgolint", "oxfmt"],
    scripts: {
      format: "oxfmt",
      lint: "oxlint --deny-warnings && oxfmt --check",
    },
    tools: ["oxlint", "oxfmt"],
  },
}

const versionParts = (version: string): [number, number, number] => {
  const [, major, minor, patch] = /(\d+)\.(\d+)(?:\.(\d+))?/.exec(version) ?? []
  return [Number(major ?? 0), Number(minor ?? 0), Number(patch ?? 0)]
}

/** The lowest version of a peer range such as `>=2.6.10 <2.7.0`. */
const lowestPeer = (name: string): [number, number, number] =>
  versionParts(ownPackage.peerDependencies[name] ?? "")

/** `~2.6.10`: the peer range, in the form package managers save unchanged. */
export const installSpec = (name: string): string =>
  name === "kemptlint"
    ? `^${ownPackage.version}`
    : `~${lowestPeer(name).join(".")}`

/** Whether a version is on the supported minor, at or above its lowest patch. */
export const isSupported = (name: string, version: string): boolean => {
  if (name === "kemptlint") {
    return true
  }
  const [major, minor, patch] = versionParts(version)
  const [peerMajor, peerMinor, peerPatch] = lowestPeer(name)
  return major === peerMajor && minor === peerMinor && patch >= peerPatch
}

export const isOlderThan = (
  version: string,
  [major, minor]: readonly [number, number],
): boolean => {
  const [ownMajor, ownMinor] = versionParts(version)
  return ownMajor < major || (ownMajor === major && ownMinor < minor)
}
