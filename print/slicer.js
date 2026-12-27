// Horizontal sections in millimetres. No shared mutable state, DOM or external
// libraries in slice()/svg(), so bulk exports can run in a module worker.
const closed = p => p.length > 3 && p[0][0] === p[p.length - 1][0] && p[0][1] === p[p.length - 1][1];

function encloses(path, x, y) {
  let inside = false;
  for (let i = 1; i < path.length; ++i) {
    const [ax, ay] = path[i - 1], [bx, by] = path[i];
    if ((ay > y) !== (by > y) && x < ax + (y - ay) * (bx - ax) / (by - ay)) inside = !inside;
  }
  return inside;
}

// Nets holes and islands by nesting depth, independently of STL face winding.
// This assumes non-intersecting solid boundaries. Open chains contribute length only.
function measure(paths, z) {
  const loops = [];
  let area = 0, perimeter = 0, open = 0;
  for (const p of paths) {
    const [ox, oy] = p[0];
    let xmin = ox, xmax = ox, ymin = oy, ymax = oy, sum = 0, longest = 0, x = ox, y = oy;
    for (let i = 1; i < p.length; ++i) {
      const [ax, ay] = p[i - 1], [bx, by] = p[i];
      const length = Math.sqrt((bx - ax) ** 2 + (by - ay) ** 2);
      perimeter += length;
      sum += (ax - ox) * (by - oy) - (bx - ox) * (ay - oy);
      xmin = Math.min(xmin, bx); xmax = Math.max(xmax, bx);
      ymin = Math.min(ymin, by); ymax = Math.max(ymax, by);
      if (length > longest) {
        longest = length;
        x = (ax + bx) / 2; y = (ay + by) / 2;
      }
    }
    if (!closed(p)) ++open;
    else loops.push({ p, x, y, xmin, xmax, ymin, ymax, a: Math.abs(sum) / 2 });
  }
  for (const inner of loops) {
    let sign = 1;
    for (const outer of loops) {
      if (outer.a <= inner.a || outer.xmin > inner.xmin || outer.ymin > inner.ymin ||
        outer.xmax < inner.xmax || outer.ymax < inner.ymax) continue;
      if (encloses(outer.p, inner.x, inner.y)) sign = -sign;
    }
    area += sign * inner.a;
  }
  return { paths, area, perimeter, open, z };
}

export function slice(positions, indices, z) {
  if (!Number.isFinite(z)) throw new RangeError('Invalid layer height');
  const p = positions, points = [], edges = [], keys = new Map(), paths = [];
  function endpoint(a, b) {
    // Evaluate a shared edge in the same direction even in an unindexed STL.
    if (p[a + 2] > p[b + 2]) { const tmp = a; a = b; b = tmp; }
    const t = (z - p[a + 2]) / (p[b + 2] - p[a + 2]);
    const x = p[a] + t * (p[b] - p[a]), y = p[a + 1] + t * (p[b + 1] - p[a + 1]);
    // 1 nm grid for connectivity only, retaining source precision in each point.
    const key = Math.round(x * 1e6) + ',' + Math.round(y * 1e6);
    let id = keys.get(key);
    if (id === undefined) {
      id = points.length;
      keys.set(key, id); points.push([x, y]); edges.push([]);
    }
    return id;
  }
  // Half-open [minZ,maxZ) ownership: horizontal faces are skipped. Duplicate
  // segments at a tangent ridge cancel in pairs, avoiding a phantom contour.
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i] * 3, b = indices[i + 1] * 3, c = indices[i + 2] * 3;
    const hiA = p[a + 2] > z, hiB = p[b + 2] > z, hiC = p[c + 2] > z;
    if (hiA === hiB && hiB === hiC) continue;
    let u, v;
    if (hiA === hiB) { u = endpoint(c, a); v = endpoint(c, b); }
    else if (hiA === hiC) { u = endpoint(b, a); v = endpoint(b, c); }
    else { u = endpoint(a, b); v = endpoint(a, c); }
    if (u === v) continue;
    const duplicate = edges[u].indexOf(v);
    if (duplicate < 0) { edges[u].push(v); edges[v].push(u); }
    else { edges[u].splice(duplicate, 1); edges[v].splice(edges[v].indexOf(u), 1); }
  }

  // Start at odd-degree endpoints first. Split a closed excursion off the
  // current chain whenever it revisits a node, e.g. two loops touching at a point.
  const at = new Int32Array(points.length).fill(-1);
  function walk(start) {
    const chain = [start];
    at[start] = 0;
    let u = start;
    while (edges[u].length) {
      const v = edges[u].pop();
      edges[v].splice(edges[v].indexOf(u), 1);
      if (at[v] >= 0) {
        const k = at[v], loop = [];
        for (let j = k; j < chain.length; ++j) {
          loop.push(points[chain[j]]);
          if (j !== k) at[chain[j]] = -1;
        }
        loop.push(points[v]);
        paths.push(loop);
        chain.length = k + 1;
      } else {
        at[v] = chain.length;
        chain.push(v);
      }
      u = v;
    }
    if (chain.length > 1) paths.push(chain.map(id => points[id]));
    for (const id of chain) at[id] = -1;
  }
  for (let i = 0; i < edges.length; ++i) if (edges[i].length % 2) walk(i);
  for (let i = 0; i < edges.length; ++i) if (edges[i].length) walk(i);
  return measure(paths, z);
}

function bed(settings) {
  const w = Number(settings.size[0]), d = Number(settings.size[1]);
  if (!(w > 0 && d > 0 && Number.isFinite(w + d))) throw new RangeError('Invalid bed size');
  return [w, d];
}

// A registration-stable image of the closed section. The page is the bed, XY
// origin is the bed centre, +Y points up. Open chains are never closed by fiat.
export function svg(result, settings) {
  const [w, d] = bed(settings);
  const fmt = x => Math.round(x * 1e6) / 1e6;
  let data = '';
  for (const p of result.paths) {
    if (!closed(p)) continue;
    for (let i = 0; i < p.length - 1; ++i) data += (i ? 'L' : 'M') + fmt(p[i][0]) + ' ' + fmt(p[i][1]);
    data += 'Z';
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + 'mm" height="' + d +
    'mm" viewBox="0 0 ' + w + ' ' + d + '"><path fill="#000" fill-rule="evenodd" transform="translate(' +
    (w / 2) + ' ' + (d / 2) + ') scale(1 -1)" d="' + data + '"/></svg>';
}

function bar(ctx, scale, w, h, unit) {
  const target = w * 0.25 / scale;
  const power = Math.pow(10, Math.floor(Math.log10(target)));
  const length = [5, 2, 1].find(m => m * power <= target) * power;
  const x = w * 0.045, y = h - 14 * unit, end = x + length * scale;
  ctx.lineWidth = 1.6 * unit; ctx.strokeStyle = '#224c46'; ctx.fillStyle = '#224c46';
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(end, y);
  for (let i = 0; i <= 4; ++i) {
    const tick = x + (end - x) * i / 4;
    ctx.moveTo(tick, y); ctx.lineTo(tick, y - (i % 4 ? 4 : 8) * unit);
  }
  ctx.stroke();
  ctx.font = '600 ' + (12 * unit) + 'px system-ui,sans-serif';
  ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  ctx.fillText(Number(length.toPrecision(5)) + ' mm', end + 10 * unit, y - 4 * unit);
}

export function draw(canvas, result, settings) {
  const [bw, bd] = bed(settings), w = canvas.width, h = canvas.height;
  if (!w || !h) return;
  const ctx = canvas.getContext('2d');
  const unit = Math.min(w / 420, h / 320);
  const pad = 12 * unit, footer = 33 * unit, scale = Math.min((w - 2 * pad) / bw, (h - footer - 2 * pad) / bd);
  const material = new Path2D(), gaps = new Path2D();
  for (const p of result.paths) {
    if (p.length < 2) continue;
    const path = closed(p) ? material : gaps;
    path.moveTo(p[0][0], p[0][1]);
    for (let i = 1; i < p.length; ++i) path.lineTo(p[i][0], p[i][1]);
    if (path === material) path.closePath();
  }
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.setTransform(scale, 0, 0, -scale, w / 2, (h - footer) / 2);
  ctx.lineWidth = unit / scale; ctx.strokeStyle = '#e2ebe8';
  ctx.strokeRect(-bw / 2, -bd / 2, bw, bd);
  ctx.beginPath(); ctx.rect(-bw / 2, -bd / 2, bw, bd); ctx.clip();
  ctx.lineJoin = 'round';
  if (settings.mode === 'resin') {
    ctx.fillStyle = '#12554b';
    ctx.fill(material, 'evenodd');
  } else {
    const nozzle = Math.max(0.01, Number(settings.nozzle) || 0.4);
    const walls = Math.max(0, Math.round(settings.walls || 0));
    const fraction = Math.min(1, Math.max(0, Number(settings.infill) / 100));
    ctx.save();
    ctx.clip(material, 'evenodd');
    const radius = Math.hypot(bw, bd) / 2;
    ctx.save();
    ctx.rotate((settings.layer % 2 ? 1 : -1) * Math.PI / 4);
    if (fraction >= 1) {
      ctx.fillStyle = '#126456'; ctx.fillRect(-radius, -radius, 2 * radius, 2 * radius);
    } else if (fraction > 0) {
      const gap = nozzle / fraction, n = Math.ceil(radius / gap);
      ctx.strokeStyle = '#126456'; ctx.lineWidth = nozzle;
      ctx.beginPath();
      for (let i = -n; i <= n; ++i) {
        ctx.moveTo(-radius, i * gap); ctx.lineTo(radius, i * gap);
      }
      ctx.stroke();
    }
    ctx.restore();
    // A clipped band per inward nozzle width. These are visual guides, not
    // offset toolpaths, travel moves, thin-wall compensation or machine code.
    for (let i = walls; i > 0; --i) {
      ctx.strokeStyle = i % 2 ? '#e46d56' : '#f89b79';
      ctx.lineWidth = 2 * nozzle * i;
      ctx.stroke(material);
      if (i > 1 && scale * nozzle > 2.5) {
        ctx.strokeStyle = '#fff7f2'; ctx.lineWidth = 2 * nozzle * (i - 0.88);
        ctx.stroke(material);
      }
    }
    ctx.restore();
    if (!walls && !fraction) {
      ctx.lineWidth = unit / scale; ctx.strokeStyle = '#aac7c2'; ctx.stroke(material);
    }
  }
  if (result.open) {
    ctx.strokeStyle = '#b91c43'; ctx.lineWidth = 2 * unit / scale;
    ctx.setLineDash([4 * unit / scale, 3 * unit / scale]); ctx.stroke(gaps);
  }
  ctx.restore();
  bar(ctx, scale, w, h, unit);
  ctx.restore();
}
