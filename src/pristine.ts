// File hashes: what uninstall compares an installed file by, and what scripts/known-hashes.mjs lists for the skill pack and scorers.
import { createHash } from 'node:crypto';

export const sha = (data: string | Buffer) => createHash('sha256').update(data).digest('hex');
/** The hash of a file with LF line endings: a checkout with core.autocrlf (Windows) holds the same file with CRLF. */
export const lfSha = (data: Buffer) => sha(data.toString('utf8').replaceAll('\r\n', '\n'));

/** Package paths whose released hashes are listed (templates/known-hashes.json). */
export const isInstallable = (path: string) => /^(skills|scorers)\/./.test(path);

/** The hashes a package file can have: as shipped. */
export const shippedHashes = (_path: string, data: Buffer): string[] => [lfSha(data)];
