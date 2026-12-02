/* Map geometry shared by the replay and the tactics board (also loadable from Node for tests).
   Everything works in minimap UV space (0..1), the same space the canvas draws in. */
(function (root) {
  const N = 128; // walk grid resolution in UV space (~1 m per cell)

  // GRID game coords -> minimap UV (valorant-api transform; note the x/y swap), and back.
  function proj(A, b) {
    return A ? (p) => [p[1] * A.xMultiplier + A.xScalarToAdd, p[0] * A.yMultiplier + A.yScalarToAdd]
             : (p) => [(p[0] - b.min.x) / (b.max.x - b.min.x), (b.max.y - p[1]) / (b.max.y - b.min.y)];
  }
  function unproj(A, b) {
    return A ? (uv) => [(uv[1] - A.yScalarToAdd) / A.yMultiplier, (uv[0] - A.xScalarToAdd) / A.xMultiplier]
             : (uv) => [b.min.x + uv[0] * (b.max.x - b.min.x), b.max.y - uv[1] * (b.max.y - b.min.y)];
  }
  // Aim/view vector (game) -> UV direction angle.
  function viewAngle(A, v) {
    const vx = A ? v[1] * A.xMultiplier : v[0], vy = A ? v[0] * A.yMultiplier : -v[1];
    return Math.atan2(vy, vx);
  }
  // Game centimetres -> UV length (uniform scale of the transform).
  const cmToUv = (A, b) => (A ? Math.abs(A.xMultiplier) : 1 / (b.max.x - b.min.x));

  function dilate(g) {
    const o = g.slice();
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (g[j * N + i])
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const x = i + di, y = j + dj;
        if (x >= 0 && y >= 0 && x < N && y < N) o[y * N + x] = 1;
      }
    return o;
  }

  /* Walkable cells = where any player was ever observed (built by build_data.py from every series).
     walk: used for routing; see: a bit more generous, used to stop vision rays at walls. */
  function grid(info, A) {
    if (!info?.walk) return null;
    const b = info.bounds, rows = info.walk, n = rows.length, inv = unproj(A, b);
    let g = new Uint8Array(N * N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const [x, y] = inv([(i + 0.5) / N, (j + 0.5) / N]);
      const si = Math.floor(((x - b.min.x) / (b.max.x - b.min.x)) * n), sj = Math.floor(((y - b.min.y) / (b.max.y - b.min.y)) * n);
      g[j * N + i] = rows[sj]?.[si] === "1" ? 1 : 0;
    }
    const walk = dilate(g);
    return { walk, see: dilate(walk) };
  }

  const cellOf = (uv) => [Math.min(N - 1, Math.max(0, Math.floor(uv[0] * N))), Math.min(N - 1, Math.max(0, Math.floor(uv[1] * N)))];
  const free = (g, uv) => { const [i, j] = cellOf(uv); return g[j * N + i] === 1; };

  function clearLine(g, a, b) {
    const steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * N * 2);
    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      if (!free(g, [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])) return false;
    }
    return true;
  }

  // A* over the walk grid. Unwalkable cells are very expensive, not forbidden, so a route always exists.
  function astar(g, a, b) {
    const [ai, aj] = cellOf(a), [bi, bj] = cellOf(b), start = aj * N + ai, goal = bj * N + bi;
    const gs = new Float32Array(N * N).fill(Infinity), from = new Int32Array(N * N).fill(-1), done = new Uint8Array(N * N);
    const heap = [], h = (k) => Math.hypot((k % N) - bi, ((k / N) | 0) - bj);
    const push = (k, f) => { heap.push([f, k]); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top[1]; };
    gs[start] = 0; push(start, h(start));
    while (heap.length) {
      const k = pop(); if (k === goal) break; if (done[k]) continue; done[k] = 1;
      const i = k % N, j = (k / N) | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const x = i + di, y = j + dj; if (x < 0 || y < 0 || x >= N || y >= N) continue;
        const n = y * N + x, c = gs[k] + (di && dj ? 1.414 : 1) * (g[n] ? 1 : 30);
        if (c < gs[n]) { gs[n] = c; from[n] = k; push(n, c + h(n)); }
      }
    }
    const cells = []; for (let k = goal; k !== -1; k = from[k]) cells.push([((k % N) + 0.5) / N, (((k / N) | 0) + 0.5) / N]);
    cells.reverse();
    return cells;
  }

  // Route a -> b: straight if nothing is in the way, else A* + string pulling + Chaikin smoothing.
  function route(G, a, b) {
    if (!G || Math.hypot(b[0] - a[0], b[1] - a[1]) < 2 / N || clearLine(G.walk, a, b)) return [a, b];
    const pts = astar(G.walk, a, b); pts[0] = a; pts[pts.length - 1] = b;
    const pulled = [a];
    for (let i = 1; i < pts.length; i++) if (!clearLine(G.walk, pulled[pulled.length - 1], pts[i])) pulled.push(pts[i - 1]);
    pulled.push(b);
    let p = pulled;
    for (let it = 0; it < 2 && p.length > 2; it++) {
      const q = [p[0]];
      for (let i = 0; i < p.length - 1; i++) {
        const [x0, y0] = p[i], [x1, y1] = p[i + 1];
        q.push([x0 * 0.75 + x1 * 0.25, y0 * 0.75 + y1 * 0.25], [x0 * 0.25 + x1 * 0.75, y0 * 0.25 + y1 * 0.75]);
      }
      q.push(p[p.length - 1]); p = q;
    }
    return p;
  }

  // Vision polygon: rays across the field of view, stopped by cells nobody ever stood in (walls).
  function vision(G, o, ang, fov, range, rays = 36) {
    const poly = [o];
    for (let r = 0; r <= rays; r++) {
      const a = ang - fov / 2 + (fov * r) / rays, dx = Math.cos(a), dy = Math.sin(a);
      let d = 0; const step = 0.5 / N;
      while (d < range) {
        const p = [o[0] + dx * (d + step), o[1] + dy * (d + step)];
        if (G && d > 1.5 / N && !free(G.see, p)) break;
        if (p[0] < 0 || p[1] < 0 || p[0] > 1 || p[1] > 1) break;
        d += step;
      }
      poly.push([o[0] + dx * d, o[1] + dy * d]);
    }
    return poly;
  }

  const api = { N, proj, unproj, viewAngle, cmToUv, grid, route, clearLine, vision, free };
  if (typeof module !== "undefined") module.exports = api; else root.MapGeo = api;
})(typeof window !== "undefined" ? window : globalThis);
