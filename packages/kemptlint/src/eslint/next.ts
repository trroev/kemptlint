import type { Linter } from "eslint"

import next from "@next/eslint-plugin-next"

import { conventions } from "../conventions.ts"
import { eslintParts } from "../generate.ts"
import { CODE } from "./files.ts"

/** The published `kemptlint/eslint/next`. */
const config: Linter.Config[] = [
  { ...next.configs.recommended, files: CODE, name: "kemptlint/next" },
  ...eslintParts(conventions).next,
]

export default config
