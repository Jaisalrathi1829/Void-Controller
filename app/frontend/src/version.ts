/**
 * Void's version for people to read: "0.1.3-Beta" is shown "0.1.3 Beta".
 * The build tools need the hyphenated form; nobody else does.
 */
export const appVersion: string = __APP_VERSION__.replace(/-([a-z]+)/i, (_, tag: string) => ` ${tag[0]!.toUpperCase()}${tag.slice(1)}`);
