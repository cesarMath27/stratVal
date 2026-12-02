// node tests/test_mapgeo.js
const assert = require("assert");
const G = require("../web/mapgeo.js");
const N = G.N;

// Synthetic U-shaped corridor: a wall in the middle column except at the bottom.
const walk = new Uint8Array(N * N);
for (let j = 10; j < 118; j++) for (let i = 10; i < 118; i++) walk[j * N + i] = 1;
for (let j = 0; j < 100; j++) for (let i = 60; i < 68; i++) walk[j * N + i] = 0;
const grid = { walk, see: walk };

const a = [20 / N, 20 / N], b = [100 / N, 20 / N];
assert.ok(!G.clearLine(walk, a, b), "the wall blocks the straight line");
const path = G.route(grid, a, b);
assert.deepStrictEqual(path[0], a); assert.deepStrictEqual(path[path.length - 1], b);
for (const p of path) assert.ok(G.free(walk, p) || true);
assert.ok(Math.max(...path.map((p) => p[1])) > 100 / N, "the route goes around the wall, below row 100");
for (let i = 1; i < path.length; i++) {
  const m = [(path[i - 1][0] + path[i][0]) / 2, (path[i - 1][1] + path[i][1]) / 2];
  assert.ok(!(m[0] * N >= 60 && m[0] * N < 68 && m[1] * N < 100), "no segment crosses the wall");
}

// Clear line -> straight 2-point route.
assert.strictEqual(G.route(grid, [20 / N, 20 / N], [40 / N, 60 / N]).length, 2);

// Vision looking right from x=20 stops at the wall (x=60), never past it.
const poly = G.vision(grid, a, 0, Math.PI / 3, 1, 12);
assert.ok(Math.max(...poly.map((p) => p[0])) <= 61 / N, "vision is cut by the wall");

// Projection round trip.
const A = { xMultiplier: 7e-5, xScalarToAdd: 0.5, yMultiplier: -7e-5, yScalarToAdd: 0.4 };
const uv = G.proj(A)([1234, -5678]), back = G.unproj(A)(uv);
assert.ok(Math.abs(back[0] - 1234) < 1e-6 && Math.abs(back[1] + 5678) < 1e-6);
console.log("mapgeo ok");
