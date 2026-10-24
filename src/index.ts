/**
 * Host half of `dsh-copy-document`.
 *
 * The plugin is entirely a browser concern: the copy control renders in the
 * sidebar's editor header and reads documents through `dsh-better-sidebar`'s
 * own host routes. The row still needs a Host entry so the profile can mount
 * the package and the client module graph can serve its bundle.
 */

/** No host-side behavior. @param _ctx - Host plugin context (unused). */
export function apply(_ctx?: unknown): void {}
