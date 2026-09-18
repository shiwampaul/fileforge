// Minimal ZIP writer with optional legacy ZipCrypto password protection.
// Used to protect non-PDF outputs (Word, Excel, images, text...) with a password.
// Opens in Windows Explorer(7-Zip/WinRAR), macOS (Keka), and most archivers.

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]!) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function crc32Byte(crc: number, byte: number): number {
  return (CRC_TABLE[(crc ^ byte) & 0xff]! ^ (crc >>> 8)) >>> 0;
}

class ZipCryptoKeys {
  private k0 = 305419896;
  private k1 = 591751049;
  private k2 = 878082192;

  constructor(password: string) {
    const pw = new TextEncoder().encode(password);
    for (const b of pw) this.update(b);
  }

  private update(byte: number) {
    this.k0 = crc32Byte(this.k0, byte);
    this.k1 = (Math.imul(this.k1 + (this.k0 & 0xff), 134775813) + 1) >>> 0;
    this.k2 = crc32Byte(this.k2, this.k1 >>> 24);
  }

  private streamByte(): number {
    const temp = (this.k2 | 2) >>> 0;
    return (Math.imul(temp, temp ^ 1) >>> 8) & 0xff;
  }

  encrypt(data: Uint8Array): Uint8Array {
    const out = new Uint8Array(data.length);
    for (let i = 0; i < data.length; i++) {
      out[i] = data[i]! ^ this.streamByte();
      this.update(data[i]!);
    }
    return out;
  }
}

export interface ZipEntry {
  name: string;
  data: Uint8Array;
}

interface Chunk {
  name: Uint8Array;
  crc: number;
  size: number;
  payload: Uint8Array;
  offset: number;
  encrypted: boolean;
}

function dosDateTime(d = new Date()) {
  const time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
  const date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  return { time, date };
}

/** Build a ZIP archive. When `password` is given, entries are ZipCrypto-encrypted. */
export function buildZip(entries: ZipEntry[], password?: string): Blob {
  const encoder = new TextEncoder();
  const { time, date } = dosDateTime();
  const chunks: Chunk[] = [];
  const parts: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const name = encoder.encode(entry.name);
    const crc = crc32(entry.data);
    let payload = entry.data;
    const encrypted = Boolean(password);

    if (password) {
      const keys = new ZipCryptoKeys(password);
      const header = new Uint8Array(12);
      crypto.getRandomValues(header.subarray(0, 11));
      header[11] = (crc >>> 24) & 0xff;
      const encHeader = keys.encrypt(header);
      const encBody = keys.encrypt(entry.data);
      payload = new Uint8Array(encHeader.length + encBody.length);
      payload.set(encHeader, 0);
      payload.set(encBody, encHeader.length);
    }

    const local = new Uint8Array(30 + name.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, encrypted ? 1 : 0, true);
    lv.setUint16(8, 0, true); // stored
    lv.setUint16(10, time, true);
    lv.setUint16(12, date, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, payload.length, true);
    lv.setUint32(22, entry.data.length, true);
    lv.setUint16(26, name.length, true);
    local.set(name, 30);

    parts.push(local, payload);
    chunks.push({ name, crc, size: entry.data.length, payload, offset, encrypted });
    offset += local.length + payload.length;
  }

  const centralStart = offset;
  for (const c of chunks) {
    const central = new Uint8Array(46 + c.name.length);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, c.encrypted ? 1 : 0, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, time, true);
    cv.setUint16(14, date, true);
    cv.setUint32(16, c.crc, true);
    cv.setUint32(20, c.payload.length, true);
    cv.setUint32(24, c.size, true);
    cv.setUint16(28, c.name.length, true);
    cv.setUint32(42, c.offset, true);
    central.set(c.name, 46);
    parts.push(central);
    offset += central.length;
  }

  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, chunks.length, true);
  ev.setUint16(10, chunks.length, true);
  ev.setUint32(12, offset - centralStart, true);
  ev.setUint32(16, centralStart, true);
  parts.push(end);

  return new Blob(parts as BlobPart[], { type: "application/zip" });
}
