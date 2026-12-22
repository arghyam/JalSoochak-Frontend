/** Wrapped so tests can mock it: jsdom's `window.location` is read-only. */
export function reloadPage(): void {
  window.location.reload()
}
