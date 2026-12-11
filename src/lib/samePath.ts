// A path on this app: one "/", then letters, digits and the few marks our own addresses use.
// No backslash ("/\evil.site" is read as "//evil.site" by browsers), no "%" (which could hide
// one), no second "/" at the start and nothing that could start another site's address.
const SAME_APP_PATH = /^\/(?![/\\])[A-Za-z0-9\-._~/?=&]*$/;

/** `back` when it is a path on this app, else "/". For return addresses passed in a link. */
export function samePath(back: string | undefined): string {
  return back && SAME_APP_PATH.test(back) ? back : '/';
}
