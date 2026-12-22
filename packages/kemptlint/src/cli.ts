#!/usr/bin/env node
/** Runs before anything else is loaded, so an old Node gets a message and not a crash. */
const MINIMUM_NODE = [22, 18] as const

const [major = 0, minor = 0] = process.versions.node.split(".").map(Number)
const [minimumMajor, minimumMinor] = MINIMUM_NODE

if (major < minimumMajor || (major === minimumMajor && minor < minimumMinor)) {
  process.stderr.write(
    `kemptlint needs Node ${MINIMUM_NODE.join(".")} or newer, and this is ${process.versions.node}.\n`,
  )
  process.exitCode = 1
} else {
  const { main } = await import("./main.ts")
  process.exitCode = await main(process.argv.slice(2))
}
