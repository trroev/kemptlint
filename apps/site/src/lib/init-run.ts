import type { Output } from "./tools.ts"

import { execFile } from "node:child_process"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { promisify } from "node:util"

import { packageDir } from "./tools.ts"

const ARGS = ["init", "--toolchain", "oxlint", "--replace", "--no-install"]

const FILES = {
  ".prettierrc": "{}\n",
  "eslint.config.js": "export default []\n",
  "package.json": JSON.stringify({
    devDependencies: {
      eslint: "^9.0.0",
      prettier: "^3.0.0",
      typescript: "^5.9.0",
    },
    packageManager: "npm@11.0.0",
    private: true,
    scripts: {
      format: "prettier --write .",
      lint: "eslint . && prettier --check .",
    },
    type: "module",
  }),
  "src/answer.ts": "export const answer = 42\n",
  "tsconfig.json": JSON.stringify({
    compilerOptions: { module: "nodenext", strict: true },
    include: ["src"],
  }),
}

const exec = promisify(execFile)

export const initRun = async (): Promise<Output> => {
  const repo = await mkdtemp(join(tmpdir(), "kemptlint-init-run-"))
  await using cleanup = new AsyncDisposableStack()
  cleanup.defer(() => rm(repo, { force: true, recursive: true }))

  await mkdir(join(repo, "src"))
  await Promise.all(
    Object.entries(FILES).map(([file, content]) =>
      writeFile(join(repo, file), content)
    )
  )

  const run = async (command: string, args: string[]): Promise<string> => {
    const running = exec(command, args, {
      cwd: repo,
      env: {
        GIT_CONFIG_GLOBAL: "/dev/null",
        GIT_CONFIG_NOSYSTEM: "1",
        HOME: process.env.HOME,
        LANG: "en_US.UTF-8",
        PATH: process.env.PATH,
      },
    })
    running.child.stdin?.end()
    const { stdout } = await running
    return stdout
  }

  await run("git", ["init", "--quiet"])
  await run("git", ["add", "--all"])
  await run("git", [
    "-c",
    "user.name=kemptlint",
    "-c",
    "user.email=kemptlint@example.com",
    "commit",
    "--quiet",
    "--message=An app that uses ESLint and Prettier",
  ])

  const cli = join(await packageDir("kemptlint"), "dist/cli.js")
  const text = await run(process.execPath, [cli, ...ARGS])
  return { command: ["npx", "kemptlint", ...ARGS].join(" "), text: text.trim() }
}
