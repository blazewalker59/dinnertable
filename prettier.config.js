// @ts-check

/**
 * Matches how this repo was already written (single quotes, no semicolons,
 * trailing commas, 80 columns), so adding Prettier reformats as little as
 * possible. Same tooling as the other repos; only the style differs.
 */
export default {
  semi: false,
  singleQuote: true,
  trailingComma: 'all',
  printWidth: 80,
}
