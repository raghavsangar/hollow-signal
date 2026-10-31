export class SpatialIndex {
  constructor(obstacles, size = 12) {
    this.size = size;
    this.cells = new Map();
    for (const obstacle of obstacles) {
      const rx = obstacle.type === 'box' ? obstacle.w / 2 : obstacle.radius;
      const rz = obstacle.type === 'box' ? obstacle.d / 2 : obstacle.radius;
      for (let x = Math.floor((obstacle.x - rx) / size); x <= Math.floor((obstacle.x + rx) / size); x++) {
        for (let z = Math.floor((obstacle.z - rz) / size); z <= Math.floor((obstacle.z + rz) / size); z++) {
          const key = `${x},${z}`;
          if (!this.cells.has(key)) this.cells.set(key, []);
          this.cells.get(key).push(obstacle);
        }
      }
    }
  }
  query(x, z, radius) {
    const result = new Set();
    for (let cx = Math.floor((x - radius) / this.size); cx <= Math.floor((x + radius) / this.size); cx++) {
      for (let cz = Math.floor((z - radius) / this.size); cz <= Math.floor((z + radius) / this.size); cz++) {
        for (const obstacle of this.cells.get(`${cx},${cz}`) || []) result.add(obstacle);
      }
    }
    return result;
  }
}

class MinHeap {
  constructor() { this.items = []; }
  push(value) {
    const items = this.items;
    let i = items.length; items.push(value);
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (items[parent].score <= value.score) break;
      items[i] = items[parent]; i = parent;
    }
    items[i] = value;
  }
  pop() {
    const items = this.items, top = items[0], last = items.pop();
    if (items.length) {
      let i = 0;
      while (i * 2 + 1 < items.length) {
        let child = i * 2 + 1;
        if (child + 1 < items.length && items[child + 1].score < items[child].score) child++;
        if (items[child].score >= last.score) break;
        items[i] = items[child]; i = child;
      }
      items[i] = last;
    }
    return top;
  }
}

const DIRECTIONS = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];

export class NavigationGrid {
  constructor(isBlocked, boundary = 248, cell = 1.5) {
    this.isBlocked = isBlocked;
    this.boundary = boundary;
    this.cell = cell;
    this.size = Math.floor(boundary * 2 / cell) + 1;
    this.occupied = new Uint8Array(this.size * this.size);
    this.checkedEdges = new Uint8Array(this.occupied.length);
    this.clearEdges = new Uint8Array(this.occupied.length);
    for (let i = 0; i < this.occupied.length; i++) this.occupied[i] = Number(isBlocked(this.point(i)));
  }
  point(id) {
    return { x: id % this.size * this.cell - this.boundary,
      z: Math.floor(id / this.size) * this.cell - this.boundary };
  }
  closest(point, connect = false) {
    const cx = Math.max(0, Math.min(this.size - 1, Math.round((point.x + this.boundary) / this.cell)));
    const cz = Math.max(0, Math.min(this.size - 1, Math.round((point.z + this.boundary) / this.cell)));
    for (let r = 0; r <= 16; r++) {
      let best = -1, score = Infinity;
      for (let x = Math.max(0, cx - r); x <= Math.min(this.size - 1, cx + r); x++) {
        for (let z = Math.max(0, cz - r); z <= Math.min(this.size - 1, cz + r); z++) {
          if (r && Math.abs(x - cx) !== r && Math.abs(z - cz) !== r) continue;
          const id = z * this.size + x;
          if (this.occupied[id]) continue;
          const p = this.point(id), d = Math.hypot(p.x - point.x, p.z - point.z);
          if (d < score && (!connect || this.clear(point, p))) { best = id; score = d; }
        }
      }
      if (best !== -1) return best;
    }
    return -1;
  }
  clear(a, b) {
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    const steps = Math.max(1, Math.ceil(length / 0.4));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      if (this.isBlocked({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t })) return false;
    }
    return true;
  }
  connected(from, to, direction) {
    const bit = 1 << direction, opposite = 1 << (7 - direction);
    if (!(this.checkedEdges[from] & bit)) {
      this.checkedEdges[from] |= bit; this.checkedEdges[to] |= opposite;
      if (this.clear(this.point(from), this.point(to))) {
        this.clearEdges[from] |= bit; this.clearEdges[to] |= opposite;
      }
    }
    return !!(this.clearEdges[from] & bit);
  }
  find(start, goal) {
    if (!this.isBlocked(goal) && this.clear(start, goal)) return [{ ...goal }];
    const from = this.closest(start, true), to = this.closest(goal, !this.isBlocked(goal));
    if (from < 0 || to < 0) return [];
    const size = this.size, length = this.occupied.length;
    const cost = new Float32Array(length).fill(Infinity);
    const parent = new Int32Array(length).fill(-1), closed = new Uint8Array(length);
    const tx = to % size, tz = Math.floor(to / size);
    const heuristic = (id) => {
      const dx = Math.abs(id % size - tx), dz = Math.abs(Math.floor(id / size) - tz);
      return Math.max(dx, dz) + Math.min(dx, dz) * (Math.SQRT2 - 1);
    };
    const queue = new MinHeap(); cost[from] = 0; queue.push({ id: from, score: heuristic(from) });
    let best = from, bestDistance = Infinity;
    while (queue.items.length) {
      const { id } = queue.pop();
      if (closed[id]) continue;
      const point = this.point(id), d = Math.hypot(point.x - goal.x, point.z - goal.z);
      if (d < bestDistance) { best = id; bestDistance = d; }
      if (id === to) { best = to; break; }
      closed[id] = 1;
      const x = id % size, z = Math.floor(id / size);
      for (let direction = 0; direction < DIRECTIONS.length; direction++) {
        const [dx, dz] = DIRECTIONS[direction];
        if (x + dx < 0 || x + dx >= size || z + dz < 0 || z + dz >= size) continue;
        const next = id + dx + dz * size;
        if (closed[next] || this.occupied[next]) continue;
        if (dx && dz && (this.occupied[id + dx] || this.occupied[id + dz * size])) continue;
        if (!this.connected(id, next, direction)) continue;
        const g = cost[id] + (dx && dz ? Math.SQRT2 : 1);
        if (g >= cost[next]) continue;
        cost[next] = g; parent[next] = id; queue.push({ id: next, score: g + heuristic(next) });
      }
    }
    const raw = [];
    for (let id = best; id !== from; id = parent[id]) raw.push(this.point(id));
    raw.push(this.point(from)); raw.reverse();
    if (!this.isBlocked(goal) && this.clear(raw.at(-1), goal)) raw.push({ ...goal });
    const result = [];
    let anchor = start, i = 0;
    while (i < raw.length) {
      let farthest = i;
      while (farthest + 1 < raw.length && this.clear(anchor, raw[farthest + 1])) farthest++;
      if (!this.clear(anchor, raw[farthest])) return [];
      result.push(raw[farthest]); anchor = raw[farthest]; i = farthest + 1;
    }
    return result;
  }
}
