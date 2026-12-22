import { execFile, execFileSync } from "node:child_process"
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { after } from "node:test"

export const packageDir = join(import.meta.dirname, "..")
/** Everything here is deleted after the tests. */
export const root = mkdtempSync(join(tmpdir(), "kemptlint-init-"))
after(() => rmSync(root, { force: true, recursive: true }))

// The tarball is what npm would publish. The build has already run, so skip prepack.
export const tarball = execFileSync(
  "npm",
  ["pack", "--ignore-scripts", "--silent", "--pack-destination", root],
  {
    cwd: packageDir,
    encoding: "utf8",
  },
).trim()

export const { version } = JSON.parse(
  readFileSync(join(packageDir, "package.json"), "utf8"),
)

/** One install of the tarball and these tools, for the repos that don't test installing. */
export const installOnce = (specs: string[]): string => {
  const dir = mkdtempSync(join(root, "installed-"))
  writeFileSync(join(dir, "package.json"), '{ "private": true }\n')
  execFileSync(
    "npm",
    ["install", "-D", "--no-audit", "--no-fund", join(root, tarball), ...specs],
    { cwd: dir, stdio: "ignore" },
  )
  return dir
}

/** The tools this package has, at the same versions. */
export const specsOf = (names: string[]): string[] =>
  names.map((name) => {
    const manifest = JSON.parse(
      readFileSync(
        join(packageDir, "node_modules", name, "package.json"),
        "utf8",
      ),
    )
    return `${name}@${manifest.version}`
  })

export type Files = Record<string, string | object>
export type Result = { code: number; output: string }

type Setup = {
  /** Where `installOnce` installed. The CLI always runs from there. */
  installed: string
  /** Whether the repo gets those packages, or tests installing its own. */
  isInstalled?: boolean
  /** Links to the install instead of copying it, for one too big to copy. */
  isLinked?: boolean
}

let count = 0

export class Repo {
  readonly dir: string
  readonly #cli: string

  /** A git repo with these files committed. */
  constructor(
    files: Files,
    { installed, isInstalled = true, isLinked = false }: Setup,
  ) {
    this.#cli = join(installed, "node_modules/kemptlint/dist/cli.js")
    count += 1
    this.dir = join(root, `repo-${count}`)
    mkdirSync(this.dir)
    this.git("init", "-q")
    this.write({ ".gitignore": "node_modules\n", ...files })
    if (isInstalled) {
      const from = join(installed, "node_modules")
      const to = join(this.dir, "node_modules")
      if (isLinked) {
        symlinkSync(from, to)
      } else {
        cpSync(from, to, { recursive: true, verbatimSymlinks: true })
      }
    }
    this.commit()
  }

  write(files: Files): void {
    for (const [path, content] of Object.entries(files)) {
      mkdirSync(dirname(join(this.dir, path)), { recursive: true })
      writeFileSync(
        join(this.dir, path),
        typeof content === "string"
          ? content
          : `${JSON.stringify(content, null, 2)}\n`,
      )
    }
  }

  git(...args: string[]): string {
    return execFileSync(
      "git",
      [
        "-c",
        "user.name=t",
        "-c",
        "user.email=t@example.com",
        "-c",
        "commit.gpgsign=false",
        ...args,
      ],
      {
        cwd: this.dir,
        encoding: "utf8",
      },
    )
  }

  commit(): void {
    this.git("add", "-A")
    this.git("commit", "-qm", "files", "--allow-empty")
  }

  has(path: string): boolean {
    return existsSync(join(this.dir, path))
  }

  read(path: string): string {
    return readFileSync(join(this.dir, path), "utf8")
  }

  json(path: string) {
    return JSON.parse(this.read(path))
  }

  /** Files that differ from the last commit. */
  changed(): string[] {
    return this.git("status", "--porcelain", "-uall")
      .split("\n")
      .filter(Boolean)
      .map((line) => line.slice(3))
      .sort()
  }

  run(command: string, args: string[], cwd = this.dir): Promise<Result> {
    return new Promise((resolve) => {
      const env = { ...process.env, npm_config_user_agent: "npm/11.0.0" }
      const child = execFile(
        command,
        args,
        { cwd, encoding: "utf8", env },
        (error, stdout, stderr) => {
          resolve({
            code: error ? Number(error.code ?? 1) : 0,
            output: stdout + stderr,
          })
        },
      )
      child.stdin?.end()
    })
  }

  init(...args: string[]): Promise<Result> {
    return this.run(process.execPath, [this.#cli, "init", ...args])
  }
}
