import assert from "node:assert/strict"
import { execFile } from "node:child_process"
import { once } from "node:events"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { createServer } from "node:http"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { promisify } from "node:util"

const SCRIPT = join(
  import.meta.dirname,
  "../../../.github/scripts/move-production.sh"
)
const MANIFEST = "packages/kemptlint/package.json"

type NpmState =
  "failing" | "unreachable" | { latest: string; versions?: string[] }

const exec = promisify(execFile)

// The machine's own git settings, such as signing, must not reach the scratch repo.
const ENV = {
  ...process.env,
  GIT_AUTHOR_EMAIL: "test@example.com",
  GIT_AUTHOR_NAME: "Test",
  GIT_COMMITTER_EMAIL: "test@example.com",
  GIT_COMMITTER_NAME: "Test",
  GIT_CONFIG_GLOBAL: "/dev/null",
  GIT_CONFIG_NOSYSTEM: "1",
}

/** A scratch repo with its own remote, and a fake npm registry. 1.0.0 is released. */
export const releaseRepo = async () => {
  await using setup = new AsyncDisposableStack()
  const root = await mkdtemp(join(tmpdir(), "kemptlint-production-"))
  setup.defer(() => rm(root, { force: true, recursive: true }))

  let npmStates: NpmState[] = [{ latest: "1.0.0" }]
  const npm = createServer((request, response) => {
    const npmState = npmStates.length > 1 ? npmStates.shift() : npmStates[0]
    assert.ok(npmState)
    if (npmState === "unreachable") {
      request.socket.destroy()
    } else if (npmState === "failing" || request.url !== "/kemptlint") {
      response.writeHead(503).end("{}")
    } else {
      const { latest, versions = ["1.0.0", latest] } = npmState
      response.end(
        JSON.stringify({
          "dist-tags": { latest },
          versions: Object.fromEntries(
            versions.map((version) => [version, {}])
          ),
        })
      )
    }
  })
  // A test that fails must not hang on this.
  npm.unref()
  npm.listen(0, "127.0.0.1")
  await once(npm, "listening")
  setup.defer(async () => {
    npm.close()
    await once(npm, "close")
  })
  const address = npm.address()
  assert.ok(address !== null && typeof address === "object")

  const remote = join(root, "remote.git")
  const repo = join(root, "repo")
  const git = async (...args: string[]) => {
    const { stdout } = await exec("git", args, { cwd: repo, env: ENV })
    return stdout.trim()
  }
  await mkdir(join(repo, ".changeset"), { recursive: true })
  await mkdir(join(repo, "packages/kemptlint"), { recursive: true })
  await exec("git", ["init", "--bare", "-b", "main", remote], { env: ENV })
  await git("init", "-b", "main")
  await git("remote", "add", "origin", remote)
  // Not a changeset, though it sits with them.
  await writeFile(join(repo, ".changeset/README.md"), "")

  const commit = async (subject: string) => {
    await git("add", "--all")
    await git("commit", "--allow-empty", "-m", subject)
  }

  const release = async (version: string) => {
    await git(
      "rm",
      "-q",
      "--ignore-unmatch",
      ".changeset/*.md",
      ":!.changeset/README.md"
    )
    await writeFile(join(repo, MANIFEST), JSON.stringify({ version }))
    await commit(version)
  }
  /** Tags the current commit, as the tag workflow does for a release. */
  const tag = (version: string) => git("tag", `v${version}`)
  await release("1.0.0")
  await tag("1.0.0")

  // From here on, the caller cleans up.
  const dispose = setup.move()
  return {
    [Symbol.asyncDispose]: () => dispose.disposeAsync(),
    /** Merges a change that brings a changeset for a package. */
    changeset: async (subject: string, name = "kemptlint") => {
      await writeFile(
        join(repo, `.changeset/${subject}.md`),
        `---\n"${name}": minor\n---\n\n${subject}\n`
      )
      await commit(subject)
    },
    commit,
    /** Runs the script on a fresh clone of `main`, as the workflow does. */
    moveProduction: async (): Promise<"failed" | "passed"> => {
      await git("push", "--tags", "origin", "main")
      const checkout = await mkdtemp(join(root, "checkout-"))
      await exec("git", ["clone", remote, checkout], { env: ENV })
      return exec(SCRIPT, [], {
        cwd: checkout,
        env: {
          ...ENV,
          REGISTRY: `http://127.0.0.1:${address.port}`,
          RETRY_SECONDS: "0",
        },
      }).then(
        () => "passed",
        () => "failed"
      )
    },
    /** What npm answers, one state per request. The last one repeats. */
    npmIs: (...states: NpmState[]) => {
      npmStates = states
    },
    /** The subject of the commit that `production` is at. */
    production: async () => {
      await git("fetch", "origin", "production")
      return git("log", "-1", "--format=%s", "FETCH_HEAD")
    },
    /** Puts a commit on `production` that `main` doesn't have. */
    pushStray: async (subject: string) => {
      await commit(subject)
      await git("push", "origin", "HEAD:refs/heads/production")
      await git("reset", "--hard", "HEAD~1")
    },
    /** Merges the release PR, which uses up the changesets. */
    release,
    tag,
  }
}
