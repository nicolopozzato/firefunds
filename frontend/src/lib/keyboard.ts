/** True while the user is writing in a field: single-key shortcuts stay out of the way then. */
export function isTyping(target: EventTarget | null): boolean {
  return target instanceof HTMLElement
    && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
}

/** Lower case, no accents: "Caffè" is found by "caffe". */
export function foldText(text: string): string {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
}

/** Every word typed appears somewhere in the text. */
export function matchesWords(text: string, query: string): boolean {
  const haystack = foldText(text)
  return foldText(query).split(/\s+/).filter(Boolean).every((word) => haystack.includes(word))
}

/** The "go to" shortcuts: g, then one of these keys. */
export const GO_KEYS: Record<string, string> = {
  h: '/dashboard',
  t: '/transactions',
  p: '/wealth',
  i: '/investments/overview',
  r: '/reports/income-expenses',
  c: '/categories',
  s: '/preferences',
}

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
/** What the command key is called on this computer. */
export const MOD_KEY = isMac ? '⌘' : 'Ctrl'
