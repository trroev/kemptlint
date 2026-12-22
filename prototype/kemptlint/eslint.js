// Generated from conventions.ts
import js from '@eslint/js'
import react from '@eslint-react/eslint-plugin'
import perfectionist from 'eslint-plugin-perfectionist'
import tseslint from 'typescript-eslint'

export default [
  js.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  { languageOptions: { parserOptions: { projectService: true } }, plugins: { perfectionist, '@eslint-react': react } },
  ...[
  {
    "rules": {
      "@typescript-eslint/no-explicit-any": "error",
      "no-restricted-syntax": [
        "error",
        {
          "selector": "TSEnumDeclaration",
          "message": "Use a union."
        }
      ],
      "@typescript-eslint/max-params": [
        "error",
        {
          "max": 3
        }
      ],
      "@typescript-eslint/switch-exhaustiveness-check": "error",
      "@typescript-eslint/naming-convention": [
        "error",
        {
          "selector": "typeParameter",
          "format": [
            "PascalCase"
          ],
          "custom": {
            "regex": "^T([A-Z]|$)",
            "match": true
          }
        },
        {
          "selector": [
            "variable",
            "parameter"
          ],
          "types": [
            "boolean"
          ],
          "format": [
            "PascalCase"
          ],
          "prefix": [
            "is",
            "has",
            "should",
            "can"
          ]
        }
      ],
      "no-restricted-exports": [
        "error",
        {
          "restrictDefaultExports": {
            "direct": true,
            "named": true,
            "defaultFrom": true,
            "namedFrom": true,
            "namespaceFrom": true
          }
        }
      ],
      "@eslint-react/no-nested-component-definitions": "error",
      "perfectionist/sort-imports": [
        "error",
        {
          "type": "natural",
          "newlinesBetween": 1,
          "customGroups": [
            {
              "groupName": "react-next",
              "modifiers": [
                "value"
              ],
              "elementNamePattern": [
                "^react$",
                "^react/",
                "^next$",
                "^next/"
              ]
            }
          ],
          "groups": [
            "type-builtin",
            {
              "newlinesBetween": 0
            },
            "type-external",
            {
              "newlinesBetween": 0
            },
            [
              "type-internal",
              "type-subpath"
            ],
            {
              "newlinesBetween": 0
            },
            "type-parent",
            {
              "newlinesBetween": 0
            },
            [
              "type-sibling",
              "type-index"
            ],
            "react-next",
            "value-builtin",
            {
              "newlinesBetween": 0
            },
            "value-external",
            [
              "value-internal",
              "value-subpath"
            ],
            {
              "newlinesBetween": 0
            },
            "value-parent",
            {
              "newlinesBetween": 0
            },
            [
              "value-sibling",
              "value-index"
            ],
            "unknown"
          ],
          "internalPattern": [
            "^@/",
            "^~/"
          ]
        }
      ],
      "perfectionist/sort-named-imports": [
        "error",
        {
          "type": "natural"
        }
      ]
    }
  },
  {
    "files": [
      "**/*.ts"
    ],
    "rules": {
      "@typescript-eslint/explicit-module-boundary-types": [
        "error",
        {
          "allowArgumentsExplicitlyTypedAsAny": true
        }
      ]
    }
  },
  {
    "files": [
      "**/*.config.*",
      "**/*.stories.*",
      "**/.storybook/**"
    ],
    "rules": {
      "no-restricted-exports": "off"
    }
  }
],
]
