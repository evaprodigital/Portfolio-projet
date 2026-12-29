/** Téléchargement : API du visualiseur si l'application est publiée sur claude.ai, lien classique ailleurs. */
type Saver = { save: (r: { filename: string; data: Blob }) => Promise<unknown> };
const host = (window as unknown as { claude?: { use?: (n: string) => Promise<Saver | null> } }).claude;
const saver: Promise<Saver | null> = host?.use ? host.use('downloads').catch(() => null) : Promise.resolve(null);
export const hosted = !!host?.use;

/** Archive ZIP sans compression. */
export function zip(files: { name: string; data: Uint8Array }[]): Blob {
  const out: BlobPart[] = [], dir: BlobPart[] = []; let off = 0, size = 0;
  for (const { name, data } of files) {
    let crc = ~0; for (let i = 0; i < data.length; i++) crc = CRC[(crc ^ data[i]) & 255] ^ (crc >>> 8); crc = ~crc >>> 0;
    const n = new TextEncoder().encode(name);
    const head = (central: boolean) => {
      const v = new DataView(new ArrayBuffer(central ? 46 : 30)); let o = 0;
      const u32 = (x: number) => { v.setUint32(o, x, true); o += 4; }, u16 = (x: number) => { v.setUint16(o, x, true); o += 2; };
      u32(central ? 0x02014b50 : 0x04034b50); if (central) u16(20); u16(20); u16(0x0800); u16(0); u16(0); u16(0x21); u32(crc); u32(data.length); u32(data.length); u16(n.length); u16(0);
      if (central) v.setUint32(42, off, true);
      return new Uint8Array(v.buffer);
    };
    dir.push(head(true), n); size += 46 + n.length;
    out.push(head(false), n, data as BlobPart); off += 30 + n.length + data.length;
  }
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, size, true); end.setUint32(16, off, true);
  return new Blob([...out, ...dir, end], { type: 'application/zip' });
}
const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = (n >>> 1) ^ (0xedb88320 & -(n & 1)); return n >>> 0; });

export async function download(filename: string, blob: Blob): Promise<void> {
  if (hosted) {
    const s = await saver;
    if (!s) throw new Error('Le téléchargement n’est pas disponible dans cette vue.');
    if (filename.endsWith('.glb')) { blob = zip([{ name: filename, data: new Uint8Array(await blob.arrayBuffer()) }]); filename = filename.replace(/\.glb$/, '.zip'); }
    try { await s.save({ filename, data: blob }); } catch (e) {
      const c = (e as { code?: string }).code;
      throw new Error(c === 'declined' ? 'Téléchargement annulé.' : c === 'rate_limited' ? 'Un téléchargement est déjà en attente. Réessayez dans un instant.' : 'Le fichier n’a pas pu être enregistré.');
    }
    return;
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 20000);
}
export const fileName = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w -]+/g, '').trim().replace(/\s+/g, '-').toLowerCase() || 'guitare';
