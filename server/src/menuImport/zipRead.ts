import { inflateRawSync } from 'node:zlib';

const EOCD_SIG = 0x06054b50;
const CENTRAL_SIG = 0x02014b50;
const LOCAL_SIG = 0x04034b50;
const MAX_ENTRIES = 200;
const MAX_ENTRY_BYTES = 10 * 1024 * 1024;

/**
 * Minimal ZIP reader for XLSX and DOCX files using Node's built-in zlib.
 * Caps entry count and uncompressed bytes to guard against ZIP bombs.
 */
export function readZipEntries(bytes: Uint8Array, wantedNames: Set<string>): Map<string, string> {
  const buf = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const out = new Map<string, string>();
  if (buf.length < 22) return out;

  // Locate End of Central Directory record (may have a trailing comment up to 64 KB).
  const minPos = Math.max(0, buf.length - 65_557);
  let eocd = -1;
  for (let i = buf.length - 22; i >= minPos; i -= 1) {
    if (buf.readUInt32LE(i) === EOCD_SIG) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) return out;

  const entryCount = Math.min(buf.readUInt16LE(eocd + 10), MAX_ENTRIES);
  let pos = buf.readUInt32LE(eocd + 16);

  for (let i = 0; i < entryCount && pos + 46 <= buf.length; i += 1) {
    if (buf.readUInt32LE(pos) !== CENTRAL_SIG) break;
    const method = buf.readUInt16LE(pos + 10);
    const compSize = buf.readUInt32LE(pos + 20);
    const uncompSize = buf.readUInt32LE(pos + 24);
    const nameLen = buf.readUInt16LE(pos + 28);
    const extraLen = buf.readUInt16LE(pos + 30);
    const commentLen = buf.readUInt16LE(pos + 32);
    const localOffset = buf.readUInt32LE(pos + 42);
    const name = buf.toString('utf8', pos + 46, pos + 46 + nameLen);
    pos += 46 + nameLen + extraLen + commentLen;

    if (!wantedNames.has(name) || uncompSize > MAX_ENTRY_BYTES) continue;
    if (localOffset + 30 > buf.length || buf.readUInt32LE(localOffset) !== LOCAL_SIG) continue;
    const localNameLen = buf.readUInt16LE(localOffset + 26);
    const localExtraLen = buf.readUInt16LE(localOffset + 28);
    const dataStart = localOffset + 30 + localNameLen + localExtraLen;
    if (dataStart + compSize > buf.length) continue;

    const slice = buf.subarray(dataStart, dataStart + compSize);
    if (method === 0) {
      out.set(name, slice.toString('utf8'));
    } else if (method === 8) {
      const inflated = inflateRawSync(slice, { maxOutputLength: MAX_ENTRY_BYTES });
      out.set(name, inflated.toString('utf8'));
    }
  }

  return out;
}
