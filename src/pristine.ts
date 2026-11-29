// File hashes: what uninstall compares an installed file by.
import { createHash } from 'node:crypto';

export const sha = (data: string | Buffer) => createHash('sha256').update(data).digest('hex');
/** The hash of a file with LF line endings: a checkout with core.autocrlf (Windows) holds the same file with CRLF. */
export const lfSha = (data: Buffer) => sha(data.toString('utf8').replaceAll('\r\n', '\n'));
