/**
 * Whole-document copy for the sidebar's file editor.
 *
 * The right sidebar's editor header (`dsh-better-sidebar`) renders the path,
 * Save, Refresh and the file-tree toggle. This plugin adds one more control
 * immediately right of Save: it copies the WHOLE document — not the part on
 * screen — to the clipboard.
 *
 * The content comes from the sidebar's own host route (`/sidebar/api/fs.read`,
 * and `fs.readPage` for files above the editor's 5 MB threshold), so the
 * browser-trust fence, the session scope and the encoding handling stay owned
 * by that plugin; this one only asks for the bytes and writes them.
 *
 * Placement uses the DOM because that header has no extension point: the
 * plugin's public service exposes tabs and file viewers only. The header is
 * recognised by its path input plus the tree-toggle button, and the button is
 * re-attached whenever React re-renders the row.
 */

export const name = 'dsh-copy-document'

/** Marks our button and its injected stylesheet. */
const MARK = 'data-dsh-copy-document'
const STYLE_ID = 'dsh-copy-document-style'
/** How long the "copied" confirmation stays on the button. */
const CONFIRMED_MS = 1200
/** fs.readPage is 128 KiB per page; this bounds a pathological walk. */
const MAX_PAGES = 4096

/** 16px source glyphs shared with the product icon set. */
const COPY_GLYPH = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke-width="1" aria-hidden="true">'
  + '<rect x="1.52075" y="4.07373" width="10.3932" height="10.3932" rx="2" stroke="currentColor"></rect>'
  + '<path d="M11.9792 1.53296C13.36 1.53296 14.4792 2.65225 14.4792 4.03296V9.42847C14.4792 10.3756 13.9521 11.1987 13.1755 11.6228V10.3298C13.3652 10.0787 13.4792 9.7674 13.4792 9.42847V4.03296C13.4792 3.20453 12.8077 2.53296 11.9792 2.53296H6.58374C6.27966 2.53301 5.99684 2.6235 5.7605 2.77905H4.42358C4.85652 2.03463 5.66056 1.53304 6.58374 1.53296H11.9792Z" fill="currentColor"></path>'
  + '</svg>'
const CHECK_GLYPH = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke-width="1" aria-hidden="true">'
  + '<path d="M2.25 8.5L5.49732 11.7473C5.90519 12.1552 6.57263 12.1344 6.95426 11.7018L13.75 4" stroke="currentColor"></path>'
  + '</svg>'
const WARN_GLYPH = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke-width="1" aria-hidden="true">'
  + '<path d="M8 4.2V8.9" stroke="currentColor"></path>'
  + '<path d="M8 11.4V11.8" stroke="currentColor"></path>'
  + '<circle cx="8" cy="8" r="6.4" stroke="currentColor"></circle>'
  + '</svg>'

/** One localized dictionary; keys mirror the English source of truth. */
interface Dictionary {
  /** Idle tooltip and accessible name. */
  copyAll: string
  /** The document's text is on the clipboard. */
  copied: string
  /** The request itself failed. */
  failed: string
  /** The document has no text to copy. */
  unavailable: string
}

const EN: Dictionary = {
  copyAll: 'Copy all',
  copied: 'Copied',
  failed: 'Copy failed',
  unavailable: 'Not a text document',
}

const DICTIONARIES: Record<string, Dictionary> = {
  en: EN,
  ko: { copyAll: '전체 복사', copied: '복사됨', failed: '복사 실패', unavailable: '텍스트 문서가 아님' },
  ja: { copyAll: 'すべてコピー', copied: 'コピーしました', failed: 'コピーに失敗', unavailable: 'テキスト文書ではありません' },
  zh: { copyAll: '全部复制', copied: '已复制', failed: '复制失败', unavailable: '不是文本文档' },
}

/** What one read produced. */
type ReadOutcome = { kind: 'text'; text: string } | { kind: 'unavailable' }

/** A copy control's resting and transient looks. */
type ButtonState = 'idle' | 'copied' | 'failed' | 'unavailable' | 'busy'

/** The browser half of the sidebar service this plugin reads. */
interface SidebarService {
  getSnapshot?: () => { sessionId?: string } | undefined
  hostRouteUrl?: (path: string) => string
}

/** The slice of the Cordis client context this plugin uses. */
interface ClientContext {
  get?: (name: string) => unknown
  effect?: (execute: () => (() => void) | void) => unknown
}

/** The slice of the locale service this plugin uses. */
interface LocaleService {
  register?: (namespace: string, dictionaries: Record<string, Record<string, string>>) => () => void
  bind?: (namespace: string) => (key: string) => string
}

/** The plugin's own copy namespace in the client locale service. */
const LOCALE_NAMESPACE = 'dsh-copy-document'

/**
 * Resolve a translate function: the app's locale service when present (so the
 * button follows the GUI language), else the browser's preferred language.
 * @param ctx - client plugin context.
 * @returns a translate function over {@link EN}'s keys.
 */
function translate(ctx: ClientContext): (key: keyof Dictionary) => string {
  const locale = ctx.get?.('locale') as LocaleService | undefined
  if (locale !== undefined && typeof locale.register === 'function' && typeof locale.bind === 'function') {
    try {
      const dictionaries = Object.fromEntries(
        Object.entries(DICTIONARIES).map(([language, dictionary]) => [language, { ...dictionary }]),
      )
      if (typeof ctx.effect === 'function') ctx.effect(() => locale.register!(LOCALE_NAMESPACE, dictionaries))
      else locale.register(LOCALE_NAMESPACE, dictionaries)
      const bound = locale.bind(LOCALE_NAMESPACE)
      return (key) => bound(key)
    } catch (error) {
      console.error('[dsh-copy-document] locale registration failed', error)
    }
  }
  const language = (typeof navigator === 'undefined' ? '' : navigator.language).slice(0, 2).toLowerCase()
  const dictionary = DICTIONARIES[language] ?? EN
  return (key) => dictionary[key]
}

/**
 * Read a document's whole text through the sidebar's own filesystem routes.
 * @param service - the sidebar service (absent means the sidebar is not mounted).
 * @param path - the document path the editor header is showing.
 * @returns the text, or `unavailable` for a binary document.
 */
async function readDocument(service: SidebarService | undefined, path: string): Promise<ReadOutcome> {
  const sessionId = service?.getSnapshot?.()?.sessionId
  if (typeof sessionId !== 'string' || sessionId === '') throw new Error('no active session')
  const base = typeof service?.hostRouteUrl === 'function'
    ? service.hostRouteUrl('sidebar/api/')
    : new URL('sidebar/api/', document.baseURI).href
  const call = async (method: string, payload: Record<string, unknown>): Promise<Record<string, unknown>> => {
    const response = await fetch(new URL(method, base).href, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
      credentials: 'same-origin',
    })
    const envelope = await response.json().catch(() => null) as
      | { ok?: boolean; value?: unknown; error?: { message?: string } }
      | null
    if (!response.ok || envelope?.ok !== true || envelope.value === undefined) {
      throw new Error(envelope?.error?.message ?? `HTTP ${response.status}`)
    }
    return envelope.value as Record<string, unknown>
  }
  const first = await call('fs.read', { sessionId, path })
  if (first.kind === 'text') return { kind: 'text', text: String(first.content ?? '') }
  if (first.kind !== 'too-large') return { kind: 'unavailable' }
  // Above the editor's 5 MB threshold the host answers with a sniff head only:
  // walk the byte windows. Each page starts at the previous `nextOffset`, so
  // concatenating the page texts reproduces the file.
  const pages: string[] = []
  let offset = 0
  for (let guard = 0; guard < MAX_PAGES; guard += 1) {
    const page = await call('fs.readPage', { sessionId, path, offset })
    pages.push(String(page.text ?? ''))
    const next = Number(page.nextOffset)
    if (page.eof === true || !Number.isFinite(next) || next <= offset) break
    offset = next
  }
  return { kind: 'text', text: pages.join('') }
}

/**
 * Write text to the host clipboard, preferring the async Clipboard API.
 * @param text - the exact text to place on the clipboard.
 * @returns whether the browser accepted it.
 */
async function writeClipboard(text: string): Promise<boolean> {
  if (navigator.clipboard?.writeText !== undefined) {
    try {
      await navigator.clipboard.writeText(text)
      return true
    } catch {
      // Fall through: a denied async write is what the legacy path recovers.
    }
  }
  try {
    const area = document.createElement('textarea')
    area.value = text
    area.setAttribute('readonly', '')
    area.style.position = 'fixed'
    area.style.top = '-1000px'
    area.style.opacity = '0'
    document.body.append(area)
    area.select()
    const copied = document.execCommand('copy')
    area.remove()
    return copied
  } catch (error) {
    console.error('[dsh-copy-document] clipboard write failed', error)
    return false
  }
}

/** Inject the button's stylesheet once. */
function ensureStyles(): void {
  if (document.getElementById(STYLE_ID) !== null) return
  const style = document.createElement('style')
  style.id = STYLE_ID
  // Mirrors the sidebar's own `.iconButton`: 28px circle, semantic tokens only,
  // so the control sits in the row without shifting it.
  style.textContent = `
[${MARK}] {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  cursor: pointer;
  flex: none;
}
[${MARK}]:hover:not(:disabled) {
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
}
[${MARK}]:disabled { opacity: 0.4; cursor: default; }
[${MARK}]:focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary, #4d6bfe);
  outline-offset: 1px;
}
[${MARK}][data-state="copied"] { color: var(--dsw-alias-state-success-primary, #3fb950); }
[${MARK}][data-state="failed"],
[${MARK}][data-state="unavailable"] { color: var(--dsw-alias-state-warn-primary, #d29922); }
`
  document.head.append(style)
}

/** The editor header's path input: the tab's path is the input's `title`. */
function pathOf(header: HTMLElement): string {
  return header.querySelector<HTMLInputElement>('input[title]')?.getAttribute('title') ?? ''
}

/** An editor header: a path input plus the file-tree toggle, in one row. */
function headersIn(root: ParentNode): HTMLElement[] {
  const headers: HTMLElement[] = []
  for (const input of root.querySelectorAll<HTMLInputElement>('input[title]')) {
    if ((input.getAttribute('title') ?? '') === '') continue
    const header = input.parentElement
    if (header === null || !header.querySelector('button[aria-pressed]')) continue
    headers.push(header)
  }
  return headers
}

/**
 * Where the button goes: right of Save, or right of Refresh on a document the
 * editor shows read-only (over the size threshold) and therefore has no Save.
 * @param header - one editor header.
 * @returns the element to insert after, or null while the viewer is loading.
 */
function anchorOf(header: HTMLElement): HTMLButtonElement | null {
  const save = header.querySelector<HTMLButtonElement>('button[title*="(Ctrl/Cmd+S)"]')
  if (save !== null) return save
  const treeToggle = header.querySelector<HTMLButtonElement>('button[aria-pressed]')
  const previous = treeToggle?.previousElementSibling
  return previous instanceof HTMLButtonElement ? previous : null
}

/** Everything one installed controller needs. */
interface ControllerOptions {
  /** Translate one dictionary key. */
  t: (key: keyof Dictionary) => string
  /** Read the document at a path. */
  read: (path: string) => Promise<ReadOutcome>
}

/**
 * Mount the copy controls and keep them attached across re-renders.
 * @param options - translate and read callbacks.
 * @returns the disposer.
 */
function install(options: ControllerOptions): () => void {
  ensureStyles()
  const timers = new Set<number>()

  const later = (run: () => void, delay: number): void => {
    const timer = window.setTimeout(() => {
      timers.delete(timer)
      run()
    }, delay)
    timers.add(timer)
  }

  const paint = (button: HTMLButtonElement, state: ButtonState): void => {
    button.dataset.state = state
    button.disabled = state === 'busy'
    const label = state === 'copied' ? options.t('copied')
      : state === 'failed' ? options.t('failed')
        : state === 'unavailable' ? options.t('unavailable')
          : options.t('copyAll')
    button.setAttribute('aria-label', label)
    button.title = label
    button.innerHTML = state === 'copied' ? CHECK_GLYPH
      : state === 'failed' || state === 'unavailable' ? WARN_GLYPH
        : COPY_GLYPH
  }

  const flash = (button: HTMLButtonElement, state: ButtonState): void => {
    paint(button, state)
    later(() => {
      if (button.isConnected) paint(button, 'idle')
    }, CONFIRMED_MS)
  }

  const create = (header: HTMLElement): HTMLButtonElement => {
    const button = document.createElement('button')
    button.type = 'button'
    button.setAttribute(MARK, '')
    paint(button, 'idle')
    button.addEventListener('click', (event) => {
      event.preventDefault()
      event.stopPropagation()
      if (button.dataset.state === 'busy') return
      const path = pathOf(header)
      if (path === '') {
        flash(button, 'unavailable')
        return
      }
      paint(button, 'busy')
      void options.read(path).then((outcome) => {
        if (outcome.kind !== 'text') {
          flash(button, 'unavailable')
          return
        }
        return writeClipboard(outcome.text).then((ok) => {
          flash(button, ok ? 'copied' : 'failed')
        })
      }).catch((error: unknown) => {
        console.error('[dsh-copy-document] copy failed', error)
        flash(button, 'failed')
      })
    })
    return button
  }

  const reconcile = (): void => {
    const live = new Set<HTMLElement>()
    for (const header of headersIn(document)) {
      const anchor = anchorOf(header)
      if (anchor === null) continue
      live.add(header)
      const existing = header.querySelector<HTMLButtonElement>(`[${MARK}]`)
      const button = existing ?? create(header)
      if (anchor.nextElementSibling !== button) anchor.after(button)
    }
    for (const stale of document.querySelectorAll<HTMLButtonElement>(`[${MARK}]`)) {
      const header = stale.parentElement
      if (header === null || !live.has(header)) stale.remove()
    }
  }

  let scheduled = 0
  const schedule = (): void => {
    if (scheduled !== 0) return
    scheduled = window.setTimeout(() => {
      scheduled = 0
      reconcile()
    }, 80)
  }

  const observer = new MutationObserver(schedule)
  observer.observe(document.documentElement, { childList: true, subtree: true })
  reconcile()

  return () => {
    observer.disconnect()
    if (scheduled !== 0) window.clearTimeout(scheduled)
    for (const timer of timers) window.clearTimeout(timer)
    timers.clear()
    for (const button of document.querySelectorAll(`[${MARK}]`)) button.remove()
    document.getElementById(STYLE_ID)?.remove()
  }
}

/**
 * Mount the plugin: one copy control in every sidebar editor header.
 * @param ctx - client plugin context.
 */
export function apply(ctx: ClientContext): void {
  if (typeof document === 'undefined') return
  const t = translate(ctx)
  const read = (path: string): Promise<ReadOutcome> =>
    readDocument(ctx.get?.('betterSidebar') as SidebarService | undefined, path)
  const dispose = install({ t, read })
  if (typeof ctx.effect === 'function') ctx.effect(() => dispose)
  else dispose()
}
