const maxBytes = 64 * 1024 * 1024;

export async function readLocalGlb(file) {
  if (file.size < 20 || file.size > maxBytes) {
    throw new Error('Gebruik een GLB-bestand van maximaal 64 MiB.');
  }
  const data = await file.arrayBuffer();
  const header = new DataView(data);
  if (data.byteLength < 20 || header.getUint32(0, true) !== 0x46546c67 ||
      header.getUint32(4, true) !== 2 || header.getUint32(8, true) !== data.byteLength) {
    throw new Error('Ongeldige GLB 2.0-container.');
  }
  const length = header.getUint32(12, true);
  if (header.getUint32(16, true) !== 0x4e4f534a || length % 4 || length > data.byteLength - 20) {
    throw new Error('Ongeldige GLB JSON-sectie.');
  }
  const asset = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 20, length)));
  for (const resource of [...(asset.buffers ?? []), ...(asset.images ?? [])]) {
    if (resource.uri !== undefined && !/^data:/i.test(resource.uri)) {
      throw new Error('Gebruik een GLB met alle benodigde bestanden ingebed.');
    }
  }
  return data;
}
