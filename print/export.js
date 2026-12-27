// Standalone browser exporters. Input positions are already in millimetres.
// No transforms, vertex welding, topology repair or network calls occur here.
const utf8 = new TextEncoder();
const MAX32 = 0xffffffff;
const UTF8_FLAG = 0x0800;
const DOS_DATE = 0x0021; // 1980-01-01, stable across exports and time zones

function checkMesh(positions, indices) {
  if (!(positions instanceof Float64Array || positions instanceof Float32Array) ||
      !(indices instanceof Uint32Array || indices instanceof Uint16Array)) {
    throw new TypeError("顶点应为浮点数组，面索引应为无符号整数数组。");
  }
  if (!positions.length || positions.length % 3 || !indices.length || indices.length % 3) {
    throw new RangeError("顶点或三角面数据不完整。");
  }
  for (let i = 0; i < positions.length; i++) {
    if (!Number.isFinite(positions[i])) throw new RangeError("模型包含非有限坐标。");
  }
  const count = positions.length / 3;
  for (let i = 0; i < indices.length; i++) {
    if (indices[i] >= count) throw new RangeError("三角面索引超出顶点范围。");
  }
}

/** Binary STL, little endian, 80-byte header followed by 50-byte facets. */
export function stl(positions, indices) {
  checkMesh(positions, indices);
  const n = indices.length / 3;
  if (n > MAX32) throw new RangeError("三角面数量超出 STL 格式限制。");
  // Compute normals using exactly the float32 coordinates saved in the file.
  const v = positions instanceof Float32Array ? positions : new Float32Array(positions);
  for (let j = 0; j < v.length; j++) {
    if (!Number.isFinite(v[j])) throw new RangeError("坐标超出 STL 单精度范围。");
  }
  const bytes = new Uint8Array(84 + 50 * n);
  bytes.set(utf8.encode("Splat Atlas | binary STL | units: mm"));
  const view = new DataView(bytes.buffer);
  view.setUint32(80, n, true);
  for (let i = 0, p = 84; i < indices.length; i += 3, p += 50) {
    const a = 3 * indices[i], b = 3 * indices[i + 1], c = 3 * indices[i + 2];
    const ux = v[b] - v[a], uy = v[b + 1] - v[a + 1], uz = v[b + 2] - v[a + 2];
    const vx = v[c] - v[a], vy = v[c + 1] - v[a + 1], vz = v[c + 2] - v[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const length = Math.sqrt(nx * nx + ny * ny + nz * nz);
    const inv = length > 0 ? 1 / length : 0;
    view.setFloat32(p, nx * inv, true);
    view.setFloat32(p + 4, ny * inv, true);
    view.setFloat32(p + 8, nz * inv, true);
    for (let j = 0; j < 3; j++) {
      view.setFloat32(p + 12 + 4 * j, v[a + j], true);
      view.setFloat32(p + 24 + 4 * j, v[b + j], true);
      view.setFloat32(p + 36 + 4 * j, v[c + j], true);
    }
    // The last two bytes are the zero-initialized attribute byte count.
  }
  return new Blob([bytes], {type: "model/stl"});
}

const crcTable = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let v = i;
  for (let bit = 0; bit < 8; bit++) v = (v >>> 1) ^ ((v & 1) ? 0xedb88320 : 0);
  crcTable[i] = v;
}

function checkSize(bytes) {
  if (bytes >= MAX32) throw new RangeError("长度超出普通 ZIP 限制，请分包导出。");
}

function nameBytes(name, seen) {
  if (typeof name !== "string") throw new TypeError("ZIP 文件名必须为字符串。");
  const path = name.replaceAll("\\", "/");
  if (/[\u0000-\u001f:]/u.test(path) || path.split("/").some(x => !x || x === "." || x === "..")) {
    throw new RangeError("ZIP 内路径无效，请使用相对文件名。");
  }
  const key = path.toLowerCase();
  if (seen.has(key)) throw new RangeError("ZIP 内文件名重复。");
  seen.add(key);
  const bytes = utf8.encode(path);
  if (bytes.length > 65535) throw new RangeError("ZIP 内文件名过长。");
  return bytes;
}

// Deflate data in a ZIP entry must not contain zlib headers or trailers.
function compressor() {
  if (typeof CompressionStream !== "function") return null;
  try {
    return {stream: new CompressionStream("deflate-raw"), zlib: false};
  } catch {
    try {
      return {stream: new CompressionStream("deflate"), zlib: true};
    } catch {
      return null;
    }
  }
}

const modelSource = Symbol("modelSource");

async function prepare(data) {
  let raw;
  let source;
  if (data && data[modelSource]) {
    source = data[modelSource]();
  } else {
    if (!(typeof data === "string" || data instanceof Uint8Array || data instanceof Blob)) {
      throw new TypeError("ZIP 数据只支持字符串、Uint8Array 或 Blob。");
    }
    raw = data instanceof Blob ? data : new Blob([data]);
    checkSize(raw.size);
    source = raw.stream();
  }
  let crc = MAX32;
  let size = 0;
  const tracker = new TransformStream({
    transform(chunk, controller) {
      size += chunk.byteLength;
      checkSize(size);
      let c = crc;
      for (let i = 0; i < chunk.length; i++) c = (c >>> 8) ^ crcTable[(c ^ chunk[i]) & 255];
      crc = c;
      controller.enqueue(chunk);
    }
  });
  const comp = compressor();
  let stream = source.pipeThrough(tracker);
  if (comp) stream = stream.pipeThrough(comp.stream);
  let payload = await new Response(stream).blob();
  if (comp?.zlib) payload = payload.slice(2, payload.size - 4);
  let method = comp ? 8 : 0;
  if (raw && payload.size >= raw.size) { payload = raw; method = 0; }
  checkSize(payload.size);
  return {size, payload, method, crc: (crc ^ MAX32) >>> 0};
}

function record(info, central) {
  const start = central ? 46 : 30;
  const bytes = new Uint8Array(start + info.name.length);
  const view = new DataView(bytes.buffer);
  view.setUint32(0, central ? 0x02014b50 : 0x04034b50, true);
  if (central) {
    view.setUint16(4, 20, true);
    view.setUint32(42, info.offset, true);
  }
  const p = central ? 6 : 4;
  view.setUint16(p, 20, true);
  view.setUint16(p + 2, UTF8_FLAG, true);
  view.setUint16(p + 4, info.method, true);
  view.setUint16(p + 8, DOS_DATE, true);
  view.setUint32(p + 10, info.crc, true);
  view.setUint32(p + 14, info.payload.size, true);
  view.setUint32(p + 18, info.size, true);
  view.setUint16(p + 22, info.name.length, true);
  bytes.set(info.name, start);
  return bytes;
}

async function archive(entries, type) {
  if (!Array.isArray(entries)) throw new TypeError("请传入 ZIP 文件列表。");
  if (entries.length >= 65535) throw new RangeError("单个 ZIP 内文件过多，请分包导出。");
  const seen = new Set();
  const files = entries.map(e => ({name: nameBytes(e.name, seen), data: e.data}));
  const parts = [], central = [];
  let offset = 0, directoryBytes = 0;
  for (const {name, data} of files) {
    const info = await prepare(typeof data==='function' ? data() : data);
    info.name = name;
    info.offset = offset;
    const local = record(info, false), dir = record(info, true);
    parts.push(local, info.payload);
    central.push(dir);
    offset += local.length + info.payload.size;
    directoryBytes += dir.length;
    checkSize(offset + directoryBytes + 22);
  }
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, directoryBytes, true);
  end.setUint32(16, offset, true);
  return new Blob(parts.concat(central, end.buffer), {type});
}

/** ZIP32, UTF-8 paths. Entries contain a relative name and Blob, Uint8Array or string data. */
export async function zip(entries) {
  return archive(entries, "application/zip");
}

const entities = {"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;"};
function escapeXML(value) {
  return String(value).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/gu, "\ufffd")
    .replace(/[&<>"']/gu, c => entities[c]);
}

const xml = '<?xml version="1.0" encoding="UTF-8"?>\n';
const types = xml + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
  '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
  '<Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>';
const rels = xml + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
  '<Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>' +
  '</Relationships>';

// Generate a bounded number of XML lines per pull. Backpressure from the compressor
// limits temporary memory, without concatenating the full mesh into a giant string.
function meshStream(positions, indices, head) {
  let step = 0, i = 0, pulls = 0;
  const batch = 3 * 2048;
  return new ReadableStream({
    async pull(controller) {
      if ((++pulls % 24) === 0) await new Promise(resolve => setTimeout(resolve, 0));
      let chunk = "";
      if (step === 0) { chunk = head; step = 1; }
      if (step === 1) {
        const end = Math.min(i + batch, positions.length);
        for (; i < end; i += 3) {
          chunk += '<vertex x="' + positions[i] + '" y="' + positions[i + 1] + '" z="' + positions[i + 2] + '"/>\n';
        }
        if (i === positions.length) { chunk += '</vertices><triangles>\n'; i = 0; step = 2; }
      } else {
        const end = Math.min(i + batch, indices.length);
        for (; i < end; i += 3) {
          chunk += '<triangle v1="' + indices[i] + '" v2="' + indices[i + 1] + '" v3="' + indices[i + 2] + '"/>\n';
        }
        if (i === indices.length) {
          chunk += '</triangles></mesh></object></resources><build><item objectid="1"/></build></model>';
          step = 3;
        }
      }
      controller.enqueue(utf8.encode(chunk));
      if (step === 3) controller.close();
    }
  });
}

/** Core 3MF package. Coordinates are serialized at JS round-trip precision. */
export async function threeMF(positions, indices, title, settings) {
  checkMesh(positions, indices);
  // Snapshot both buffers before yielding to avoid cross-frame edits during export.
  const v = positions.slice(), f = indices.slice();
  const name = escapeXML(title || "Splat Atlas");
  const custom = settings == null ? "" :
    '<metadata name="atlas:Settings">' + escapeXML(JSON.stringify(settings)) + '</metadata>';
  const head = xml + '<model unit="millimeter" xml:lang="zh-CN" ' +
    'xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:atlas="urn:splat-atlas:print:1">' +
    '<metadata name="Title">' + name + '</metadata><metadata name="Application">Splat Atlas</metadata>' +
    custom + '<resources><object id="1" type="model" name="' + name + '"><mesh><vertices>\n';
  return archive([
    {name: "[Content_Types].xml", data: types},
    {name: "_rels/.rels", data: rels},
    {name: "3D/3dmodel.model", data: {[modelSource]: () => meshStream(v, f, head)}}
  ], "model/3mf");
}


