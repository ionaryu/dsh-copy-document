# dsh-copy-document

## Summary

The right sidebar's file editor shows a document one screen at a time; getting the whole thing into another tool means selecting past the viewport or scrolling to load every page. This plugin adds one control to that editor's header, immediately right of **Save**: it copies the document's entire text to the clipboard in one click.

It reads through `dsh-better-sidebar`'s own `/sidebar/api/fs.read` route (and pages with `fs.readPage` above the editor's 5 MB threshold), so the session scope, the browser-trust fence, and the encoding detection stay owned by that plugin.

## Requirements

- DeepSeek Harness 0.3.0-rc.1+ or 0.4.0-alpha.1+, below 0.5.0 (`engines.dsh`), verified through 0.4.0-alpha.2.
- DeepSeek Harness with the **`dsh-better-sidebar`** plugin mounted (the editor header this button joins belongs to it). Without that plugin there is no header and the button never appears.
- A **`dsh-better-sidebar`** release compatible with that DSH version: its own `engines.dsh` is checked independently.
- A secure browser context for the async Clipboard API; any modern build of the Web GUI qualifies on `localhost`.

## Install

Install the published package into a profile, then restart the harness:

```sh
dsh plugin --profile web add dsh-copy-document
dsh --profile web --dump-config   # shows a "# == dsh-copy-document" layer
```

The package ships its built `lib/`, so the install needs no build step and no `allowBuilds` entry — pnpm fetches a package that is already runnable. npm publishes it from CI with a provenance attestation.

To follow `main` instead of the published release:

```sh
dsh plugin --profile web add github:ionaryu/dsh-copy-document
```

For development against a checkout, install that directory instead of the package name:

```sh
dsh plugin --profile web add file:<path-to-checkout>
```

Manual install (what the first command does):

1. Add `"dsh-copy-document": "<version>"` to the profile's `package.json` dependencies.
2. Append `"dsh-copy-document"` to `dsh.profile.bundles`.
3. Run `pnpm install` in the profile directory, then restart.

## What the button does

| State | Icon | Meaning |
| --- | --- | --- |
| Idle | copy glyph | Copies the whole document on click |
| Working | — | The button is disabled while the read and clipboard write are in flight |
| Copied | check | The document's text is on the clipboard (1.2 s) |
| Unavailable | warning | The document is binary — there is no text to copy |
| Failed | warning | The read or the clipboard write failed; the console carries the reason |

The button is placed right of **Save**. Documents the editor shows read-only (above the 5 MB editable threshold) have no Save control; there it sits right of **Refresh**, in the same group.

## Known limitations

- **The clipboard gets the file on disk, not the editor buffer.** An unsaved draft is not copied; save first (`Ctrl/Cmd+S`) and copy afterwards.
- **Binary documents have nothing to copy.** Images, PDFs, and office documents report *Not a text document*.
- **Placement is DOM-based.** This plugin attaches to `dsh-better-sidebar`'s rendered editor header (recognised by its path input and file-tree toggle) and re-attaches after every re-render. Newer sidebar releases also offer a tab-action registration point, which this version does not use. A sidebar release that changes the header's structure can drop the button; nothing else in the editor is touched.
- **One active session.** The read is scoped to the sidebar's active session, which is the session whose file the visible editor belongs to.

## Development

```sh
pnpm install
pnpm run build     # writes lib/index.js and lib/client.js
```

pnpm 11 prints `ERR_PNPM_IGNORED_BUILDS` for esbuild's install script. It is advisory: esbuild's platform binary arrives as a regular optional dependency, and `pnpm run build` works without the script. Run `pnpm approve-builds` and pick esbuild to clear it.

A `file:` install is a **copy** in the profile's `node_modules`, not a link: after rebuilding, run `pnpm install` in the profile directory again (or `dsh plugin --profile web add file:<path-to-checkout>`), then restart the GUI. A running GUI keeps the bundles it booted with. A `github:` install pins a commit, so rebuilding locally and pushing needs a fresh `add` to update the profile copy.

`lib/client.js` is wrapped in the client module system's registration protocol (`window.__ModuleLoader__.load({ id, factory })`) and imports nothing, so no module-table dependency is declared.
