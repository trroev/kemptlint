import { ownPackage } from "../own-package.ts"

type Version = [major: number, minor: number, patch: number]

const versionParts = (version: string): Version => {
  const [, major, minor, patch] = /(\d+)\.(\d+)(?:\.(\d+))?/.exec(version) ?? []
  return [Number(major ?? 0), Number(minor ?? 0), Number(patch ?? 0)]
}

/** Both ends of a peer range such as `>=2.6.10 <2.7.0`. */
const peerRange = (name: string): { lowest: Version; below: Version } => {
  const [lowest = "", below = ""] = (
    ownPackage.peerDependencies[name] ?? ""
  ).split(" ")
  return { below: versionParts(below), lowest: versionParts(lowest) }
}

/** `~2.6.10` or `^10.4.0`: the peer range, in the form package managers save unchanged. */
export const installSpec = (name: string): string => {
  if (name === "kemptlint") {
    return `^${ownPackage.version}`
  }
  const { below, lowest } = peerRange(name)
  return `${below[0] > lowest[0] ? "^" : "~"}${lowest.join(".")}`
}

const isBelow = (a: Version, b: Version): boolean => {
  const index = a.findIndex((part, at) => part !== b[at])
  return index !== -1 && (a[index] ?? 0) < (b[index] ?? 0)
}

/** Whether a version is in the supported range. */
export const isSupported = (name: string, version: string): boolean => {
  if (name === "kemptlint") {
    return true
  }
  const { below, lowest } = peerRange(name)
  const own = versionParts(version)
  return !isBelow(own, lowest) && isBelow(own, below)
}

export const isOlderThan = (
  version: string,
  [major, minor]: readonly [number, number],
): boolean => {
  const [ownMajor, ownMinor] = versionParts(version)
  return ownMajor < major || (ownMajor === major && ownMinor < minor)
}
