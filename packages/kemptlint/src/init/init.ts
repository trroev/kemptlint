import type { Toolchain } from "../shape.ts"
import type { JsonEdit } from "./json-file.ts"
import type { Package } from "./repo.ts"
import type { ToolchainSetup } from "./toolchains.ts"
import type { Tool } from "./tools.ts"
import type { TsconfigPlan } from "./tsconfig.ts"

import { spawnSync } from "node:child_process"
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { confirm, isCancel, select } from "@clack/prompts"

import { TOOLCHAINS } from "../shape.ts"
import { appendExtends, editJson, readJsonc } from "./json-file.ts"
import { packageManagerOf } from "./package-manager.ts"
import {
  filesOf,
  notRestorable,
  packagesOf,
  rootAbove,
  versionOf,
} from "./repo.ts"
import { gapLineChanges, standardsFor } from "./standards.ts"
import { installSpec, isSupported, SETUPS } from "./toolchains.ts"
import {
  isPackageOf,
  mentions,
  runsOnly,
  toolOfConfig,
  toolOfManifestKey,
} from "./tools.ts"
import { planTsconfig, SHARED_TSCONFIG } from "./tsconfig.ts"

export type InitFlags = {
  toolchain?: string
  next?: boolean
  tsconfig?: boolean
  standards?: boolean
  install?: boolean
  replace?: boolean
  yes?: boolean
}

/** A reason to stop that the user can act on, shown without a stack trace. */
export class InitError extends Error {}

const STANDARDS = "CODING_STANDARDS.md"

const say = (text = ""): void => {
  process.stdout.write(`${text}\n`)
}

const isInteractive = (): boolean =>
  Boolean(process.stdin.isTTY && process.stdout.isTTY)

const isToolchain = (name: string): name is Toolchain =>
  TOOLCHAINS.some((toolchain) => toolchain === name)

const isAnswer = <TValue>(value: TValue): value is Exclude<TValue, symbol> =>
  !isCancel(value)

const answer = <TValue>(value: TValue): Exclude<TValue, symbol> => {
  if (!isAnswer(value)) {
    throw new InitError("Cancelled. Nothing was changed.")
  }
  return value
}

const chooseToolchain = async (flags: InitFlags): Promise<Toolchain> => {
  const { toolchain } = flags
  if (toolchain !== undefined) {
    if (!isToolchain(toolchain)) {
      throw new InitError(
        `"${toolchain}" isn't a toolchain kemptlint has. Available: ${TOOLCHAINS.join(", ")}.`,
      )
    }
    return toolchain
  }
  if (!isInteractive()) {
    throw new InitError(
      `Choose a toolchain with --toolchain (${TOOLCHAINS.join(", ")}).`,
    )
  }
  return answer(
    await select<Toolchain>({
      message: "Which toolchain?",
      options: TOOLCHAINS.map((value) => ({
        label: SETUPS[value].label,
        value,
      })),
    }),
  )
}

/** A flag skips its prompt. `--yes`, or no terminal, takes the default. */
const choose = async (
  flags: InitFlags,
  flag: "next" | "standards" | "tsconfig",
  { initialValue, message }: { initialValue: boolean; message: string },
): Promise<boolean> => {
  const given = flags[flag]
  if (given !== undefined) {
    return given
  }
  if (flags.yes || !isInteractive()) {
    return initialValue
  }
  return answer(await confirm({ initialValue, message }))
}

type OldSetup = {
  tools: Tool[]
  /** Config files to delete. */
  files: string[]
  /** Config inside a package.json, to remove. */
  keys: { file: string; key: string }[]
}

const manifestPath = ({ dir }: Package): string => join(dir, "package.json")

const findOldSetup = (root: string, packages: Package[]): OldSetup => {
  const files = filesOf(root, packages).filter((path) => toolOfConfig(path))
  const keys = packages.flatMap((member) =>
    Object.keys(member.manifest)
      .filter((key) => toolOfManifestKey(key))
      .map((key) => ({ file: manifestPath(member), key })),
  )
  const tools = [
    ...files.map(toolOfConfig),
    ...keys.map(({ key }) => toolOfManifestKey(key)),
  ].filter((tool) => tool !== undefined)
  return { files, keys, tools: [...new Set(tools)] }
}

type ScriptChange = { name: "format" | "lint"; from?: string; to: string }

type ScriptPlan = {
  /** Scripts to add, or to overwrite when `from` is set. */
  changes: ScriptChange[]
  /** Scripts that stay, and the command they lack. */
  kept: ScriptChange[]
}

const planScripts = (
  { manifest }: Package,
  { scripts, tools }: ToolchainSetup,
  replaced: Tool[],
): ScriptPlan => {
  const plan: ScriptPlan = { changes: [], kept: [] }
  for (const name of ["lint", "format"] as const) {
    const from = manifest.scripts?.[name]
    const to = scripts[name]
    if (from === undefined) {
      plan.changes.push({ name, to })
    } else if (from !== to) {
      if (runsOnly(from, replaced)) {
        plan.changes.push({ from, name, to })
      } else if (replaced.length > 0 || !mentions(from, tools)) {
        plan.kept.push({ from, name, to })
      }
    }
  }
  return plan
}

type Replacement = { root: string; old: OldSetup } & Pick<ScriptPlan, "changes">

/** Asks before deleting anything, and only offers what git can bring back. */
const confirmReplace = async (
  { changes, old, root }: Replacement,
  flags: InitFlags,
): Promise<void> => {
  say("Existing lint and format config to replace:")
  for (const file of old.files) {
    say(`  delete ${file}`)
  }
  for (const { file, key } of old.keys) {
    say(`  remove "${key}" from ${file}`)
  }
  for (const { from, name, to } of changes) {
    if (from !== undefined) {
      say(`  change the ${name} script: ${from} → ${to}`)
    }
  }
  say("Custom rules and ignore lists aren't carried over.")

  const touched = [...old.files, ...new Set(old.keys.map(({ file }) => file))]
  const unsafe = notRestorable(root, touched)
  if (unsafe.length > 0) {
    throw new InitError(
      `Git couldn't restore these, because they have uncommitted changes or aren't tracked:\n${unsafe
        .map((file) => `  ${file}`)
        .join(
          "\n",
        )}\nCommit or remove them, then run init again. Nothing was changed.`,
    )
  }
  if (flags.replace) {
    return
  }
  if (!isInteractive()) {
    throw new InitError(
      "Pass --replace to delete the config above. Nothing was changed.",
    )
  }
  const isConfirmed = answer(
    await confirm({ initialValue: false, message: "Replace it?" }),
  )
  if (!isConfirmed) {
    throw new InitError("Nothing was changed.")
  }
}

/** Packages that aren't in the root package.json, or are on an unsupported version. */
const missingPackages = (
  root: string,
  main: Package,
  { packages }: ToolchainSetup,
): string[] =>
  ["kemptlint", ...packages].filter((name) => {
    const version = versionOf(root, main, name)
    if (version === undefined) {
      return true
    }
    // A spec such as `catalog:` says nothing about the version.
    return /\d+\.\d+/.test(version) && !isSupported(name, version)
  })

const install = (root: string, command: string[]): void => {
  const [file = "", ...args] = command
  say(`\n${command.join(" ")}`)
  const { status } = spawnSync(file, args, { cwd: root, stdio: "inherit" })
  if (status !== 0) {
    throw new InitError(
      "The install failed, so no config or script was changed. The package manager may have changed package.json or the lockfile.",
    )
  }
}

type ExistingConfig = {
  file: string
  extended: string[]
  /** The library rule groups it sets, whether on or off. */
  domains: string[]
}

/** The root config that already points at kemptlint, if there is one. */
const kemptConfig = (
  root: string,
  { config, tools }: ToolchainSetup,
  files: string[],
): ExistingConfig | undefined => {
  for (const file of files) {
    const tool = toolOfConfig(file)
    if (tool && tools.includes(tool) && !file.includes("/")) {
      const parsed:
        | {
            extends?: string | string[]
            linter?: { domains?: Record<string, unknown> }
          }
        | undefined = readJsonc(join(root, file))
      const extended = [parsed?.extends ?? []].flat()
      if (extended.includes(config.base)) {
        const domains = Object.keys(parsed?.linter?.domains ?? {})
        return { domains, extended, file }
      }
    }
  }
  return undefined
}

const configText = (
  root: string,
  { config }: ToolchainSetup,
  { domains, hasNext }: { domains: string[]; hasNext: boolean },
): string =>
  `${JSON.stringify(
    {
      $schema: "./node_modules/@biomejs/biome/configuration_schema.json",
      // Biome fails when it's told to read an ignore file that isn't there.
      ...(existsSync(join(root, ".gitignore")) && {
        vcs: { clientKind: "git", enabled: true, useIgnoreFile: true },
      }),
      extends: "EXTENDS",
      ...(domains.length > 0 && {
        linter: {
          domains: Object.fromEntries(
            domains.map((domain) => [domain, "recommended"]),
          ),
        },
      }),
    },
    null,
    2,
  ).replace(
    '"EXTENDS"',
    `[${(hasNext ? [config.base, config.next] : [config.base])
      .map((name) => JSON.stringify(name))
      .join(", ")}]`,
  )}\n`

/** Everywhere a package.json still mentions a tool that was replaced. */
const leftovers = (
  packages: Package[],
  replaced: Tool[],
  { changes }: ScriptPlan,
): string[] =>
  packages.flatMap((member) => {
    const file = manifestPath(member)
    const isRewritten = (name: string) =>
      member.dir === "" && changes.some((change) => change.name === name)
    const scripts = Object.entries(member.manifest.scripts ?? {})
      .filter(
        ([name, script]) => !isRewritten(name) && mentions(script, replaced),
      )
      .map(([name, script]) => `${file} scripts.${name}: ${script}`)
    const hooks = ["lint-staged", "nano-staged", "simple-git-hooks", "husky"]
      .filter((key) =>
        mentions(JSON.stringify(member.manifest[key] ?? ""), replaced),
      )
      .map((key) => `${file} ${key}`)
    return [...scripts, ...hooks]
  })

const applyTsconfig = (root: string, plan: TsconfigPlan): string[] => {
  switch (plan.kind) {
    case "present":
      return []
    case "edit":
      appendExtends(join(root, plan.file), SHARED_TSCONFIG)
      return [
        `Extended kemptlint/tsconfig in ${plan.file}.`,
        ...(plan.overrides.length > 0
          ? [`  Its own options still turn off: ${plan.overrides.join(", ")}`]
          : []),
      ]
    case "print":
      return [
        `${plan.reason} For stricter type checking, add this to a tsconfig:`,
        '  "extends": "kemptlint/tsconfig"',
      ]
    case "skip":
      return [`Skipped kemptlint/tsconfig. ${plan.reason}`]
    default:
      return plan satisfies never
  }
}

export const init = async (cwd: string, flags: InitFlags): Promise<void> => {
  const root = cwd
  const above = rootAbove(cwd)
  if (above !== undefined) {
    throw new InitError(`Run init from the root of the repo: ${above}`)
  }

  const toolchain = await chooseToolchain(flags)
  const setup = SETUPS[toolchain]
  const packages = packagesOf(root)
  const [main = { dir: "", manifest: {} }] = packages
  const manager = packageManagerOf(root, main.manifest)

  // What's there, and what would change
  const old = findOldSetup(root, packages)
  const existing = kemptConfig(root, setup, old.files)
  const replaced = existing ? [] : old.tools
  const scripts = planScripts(main, setup, replaced)
  const missing = missingPackages(root, main, setup)
  const tsconfig = planTsconfig(root, packages)
  const hasStandards = existsSync(join(root, STANDARDS))
  const domains = setup
    .domainsFor(packages)
    .filter((domain) => !existing?.domains.includes(domain))

  if (replaced.length > 0) {
    await confirmReplace({ changes: scripts.changes, old, root }, flags)
  }

  // Choices
  const isNextRepo = packages.some(
    ({ manifest }) =>
      manifest.dependencies?.next ?? manifest.devDependencies?.next,
  )
  const hasNext = existing
    ? (flags.next ?? isNextRepo)
    : await choose(flags, "next", {
        initialValue: isNextRepo,
        message:
          "Add the Next rules, and allow default exports in the files Next needs them in?",
      })
  // On a re-run, only an edit adds anything. The advice was given the first time.
  const canAddTsconfig = existing
    ? tsconfig.kind === "edit"
    : tsconfig.kind !== "present"
  const addsTsconfig =
    canAddTsconfig &&
    (tsconfig.kind === "edit"
      ? await choose(flags, "tsconfig", {
          initialValue: true,
          message: "Extend kemptlint/tsconfig for stricter type checking?",
        })
      : flags.tsconfig !== false)
  const addsStandards =
    !hasStandards &&
    (await choose(flags, "standards", {
      initialValue: true,
      message: `Copy ${STANDARDS}, for what lint can't check?`,
    }))

  // Install
  const done: string[] = []
  const todo: string[] = []
  if (missing.length > 0) {
    const command = manager.add(
      missing.map((name) => `${name}@${installSpec(name)}`),
    )
    if (flags.install === false) {
      todo.push(`Install: ${command.join(" ")}`)
    } else {
      install(root, command)
      done.push(`Installed ${missing.join(", ")}.`)
    }
  }

  // Delete and write
  if (!existing) {
    for (const file of old.files) {
      rmSync(join(root, file))
      done.push(`Deleted ${file}.`)
    }
    for (const { file, key } of old.keys) {
      editJson(join(root, file), [{ path: [key], value: undefined }])
      done.push(`Removed "${key}" from ${file}.`)
    }
    writeFileSync(
      join(root, setup.config.file),
      configText(root, setup, { domains, hasNext }),
    )
    done.push(`Wrote ${setup.config.file}.`)
    if (domains.length > 0) {
      done.push(
        `  It turns on ${setup.label}'s rules for ${domains.join(", ")}, because a package.json lists them.`,
      )
    }
  } else {
    if (hasNext && !existing.extended.includes(setup.config.next)) {
      todo.push(
        `For the Next rules and exemptions, add "${setup.config.next}" to extends in ${existing.file}, after "${setup.config.base}".`,
      )
    }
    todo.push(
      ...domains.map(
        (domain) =>
          `A package.json lists the library behind ${setup.label}'s ${domain} rules. To turn them on in every package, add this under linter.domains in ${existing.file}: "${domain}": "recommended"`,
      ),
    )
  }

  if (scripts.changes.length > 0) {
    const file = join(root, "package.json")
    if (!existsSync(file)) {
      writeFileSync(file, '{\n  "private": true\n}\n')
    }
    editJson(
      file,
      scripts.changes.map(
        ({ name, to }): JsonEdit => ({ path: ["scripts", name], value: to }),
      ),
    )
    for (const { name, to } of scripts.changes) {
      done.push(`Set the ${name} script: ${to}`)
    }
  }
  for (const { from, name, to } of scripts.kept) {
    todo.push(`The ${name} script stays as "${from}". Add this to it: ${to}`)
  }

  if (addsTsconfig) {
    const lines = applyTsconfig(root, tsconfig)
    ;(tsconfig.kind === "edit" ? done : todo).push(...lines)
  }

  if (addsStandards) {
    writeFileSync(join(root, STANDARDS), standardsFor(toolchain))
    done.push(`Wrote ${STANDARDS}.`)
  } else if (hasStandards && !existing && flags.standards !== false) {
    const { add, remove } = gapLineChanges(
      toolchain,
      readFileSync(join(root, STANDARDS), "utf8"),
    )
    todo.push(
      ...add.map((line) => `Add to ${STANDARDS}: ${line}`),
      ...remove.map((line) => `Remove from ${STANDARDS}: ${line}`),
    )
  }

  // Report
  if (replaced.length > 0) {
    const unused = replaced.filter((tool) => !setup.tools.includes(tool))
    todo.push(
      ...leftovers(packages, unused, scripts).map(
        (line) => `Still uses a replaced tool: ${line}`,
      ),
      ...packages.flatMap(({ dir, manifest }) => {
        const names = Object.keys({
          ...manifest.dependencies,
          ...manifest.devDependencies,
        }).filter((name) => name === "ultracite" || isPackageOf(name, unused))
        return names.length > 0
          ? [`No longer needed: ${manager.remove(names, dir).join(" ")}`]
          : []
      }),
    )
  }

  if (existing && done.length === 0 && todo.length === 0) {
    say(`${existing.file} already uses kemptlint, and nothing is missing.`)
    return
  }
  say()
  for (const line of done) {
    say(line)
  }
  if (todo.length > 0) {
    say("\nLeft for you:")
    for (const line of todo) {
      say(`  ${line}`)
    }
  }
  say(
    `\nNext: ${manager.run("format")}, then ${manager.run("lint")}, then your type check.`,
  )
}
