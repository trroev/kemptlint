import kemptlint from "kemptlint/oxlint"
import next from "kemptlint/oxlint/next"

export default {
  extends: [kemptlint, next],
  ignorePatterns: ["**/node_modules"],
  options: { typeAware: true },
}
