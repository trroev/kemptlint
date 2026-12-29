import assert from "node:assert/strict"
import { describe, test } from "node:test"

import { releaseRepo } from "../test-support/release.ts"

describe("production", { concurrency: true }, () => {
  test("moves to the head of main when no release is pending", async () => {
    await using repo = await releaseRepo()
    await repo.commit("a docs fix")
    assert.equal(await repo.moveProduction(), "passed")
    assert.equal(await repo.production(), "a docs fix")
    await repo.commit("another docs fix")
    assert.equal(await repo.moveProduction(), "passed")
    assert.equal(await repo.production(), "another docs fix")
  })

  test("is created at the last release when a changeset is pending", async () => {
    await using repo = await releaseRepo()
    await repo.changeset("a feature")
    assert.equal(await repo.moveProduction(), "passed")
    assert.equal(await repo.production(), "1.0.0")
  })

  test("stays when it's already past the last release and a changeset is pending", async () => {
    await using repo = await releaseRepo()
    await repo.commit("a docs fix")
    await repo.moveProduction()
    await repo.changeset("a feature")
    assert.equal(await repo.moveProduction(), "passed")
    assert.equal(await repo.production(), "a docs fix")
  })

  test("stays at the last release while a merged version waits for approval", async () => {
    await using repo = await releaseRepo()
    await repo.moveProduction()
    await repo.changeset("a feature")
    await repo.release("1.1.0")
    assert.equal(await repo.moveProduction(), "passed")
    assert.equal(await repo.production(), "1.0.0")
  })

  test("moves to an approved release, and not to newer changesets on main", async () => {
    await using repo = await releaseRepo()
    await repo.moveProduction()
    await repo.release("1.1.0")
    await repo.tag("1.1.0")
    await repo.changeset("a feature")
    repo.npmIs({ latest: "1.1.0" })
    assert.equal(await repo.moveProduction(), "passed")
    assert.equal(await repo.production(), "1.1.0")
  })

  test("stays when an approved release isn't tagged yet and a changeset is pending", async () => {
    await using repo = await releaseRepo()
    await repo.moveProduction()
    await repo.release("1.1.0")
    await repo.changeset("a feature")
    repo.npmIs({ latest: "1.1.0" })
    assert.equal(await repo.moveProduction(), "passed")
    assert.equal(await repo.production(), "1.0.0")
  })

  test("moves to the head of main when the only changeset is for a private package", async () => {
    await using repo = await releaseRepo()
    await repo.changeset("a site change", "site")
    assert.equal(await repo.moveProduction(), "passed")
    assert.equal(await repo.production(), "a site change")
  })

  test("asks npm again when its answer is older than the newest tag", async () => {
    await using repo = await releaseRepo()
    await repo.moveProduction()
    await repo.release("1.1.0")
    await repo.tag("1.1.0")
    repo.npmIs({ latest: "1.0.0" }, { latest: "1.1.0" })
    assert.equal(await repo.moveProduction(), "passed")
    assert.equal(await repo.production(), "1.1.0")
  })

  test("stays, and the run fails, when npm's answer stays older than the newest tag", async () => {
    await using repo = await releaseRepo()
    await repo.moveProduction()
    await repo.release("1.1.0")
    await repo.tag("1.1.0")
    repo.npmIs({ latest: "1.0.0" })
    assert.equal(await repo.moveProduction(), "failed")
    assert.equal(await repo.production(), "1.0.0")
  })

  test("accepts an older latest version when npm has the newest tag", async () => {
    await using repo = await releaseRepo()
    await repo.release("1.1.0")
    await repo.tag("1.1.0")
    repo.npmIs({ latest: "1.0.0", versions: ["1.0.0", "1.1.0"] })
    assert.equal(await repo.moveProduction(), "passed")
    assert.equal(await repo.production(), "1.0.0")
  })

  for (const state of ["unreachable", "failing"] as const) {
    test(`stays, and the run fails, when npm is ${state}`, async () => {
      await using repo = await releaseRepo()
      await repo.moveProduction()
      await repo.commit("a docs fix")
      repo.npmIs(state)
      assert.equal(await repo.moveProduction(), "failed")
      assert.equal(await repo.production(), "1.0.0")
    })
  }

  for (const pending of [false, true]) {
    test(`stays, and the run fails, when it has a commit that main doesn't and ${pending ? "a" : "no"} changeset is pending`, async () => {
      await using repo = await releaseRepo()
      await repo.pushStray("a stray commit")
      await (pending ? repo.changeset("a feature") : repo.commit("a docs fix"))
      assert.equal(await repo.moveProduction(), "failed")
      assert.equal(await repo.production(), "a stray commit")
    })
  }
})
