"""Four-connected unit-cost grid search. All coordinates are (x, y)."""

from heapq import heappop, heappush
from random import Random
from time import perf_counter
from dataclasses import dataclass

W, H = 36, 24
CELLS = tuple((x, y) for y in range(H) for x in range(W))
VALID = frozenset(CELLS)
METHODS = ("A*", "Dijkstra", "BFS", "DFS", "RRT", "D* Lite")


@dataclass
class Result:
    path: list
    visited: list
    ms: float


def distance(a, b):
    return abs(a[0] - b[0]) + abs(a[1] - b[1])


def neighbors(p, walls):
    x, y = p
    return [
        q
        for q in ((x + 1, y), (x, y + 1), (x - 1, y), (x, y - 1))
        if q in VALID and q not in walls
    ]


def search(method, start, goal, walls, seed=42):
    """Return a path including both endpoints, or [] on failure."""
    if method not in METHODS or not {start, goal} <= VALID - walls:
        raise ValueError("Invalid method or endpoints")
    if method == "D* Lite":
        return DStar(start, goal).plan(start, walls)
    t = perf_counter()
    parent = {start: None}
    order = []
    if method == "RRT":
        # Discrete RRT with a frontier index and one-cell steering.
        rng = Random(seed)
        frontier = {start: neighbors(start, walls)}
        order.append(start)
        while frontier and goal not in parent:
            sample = goal if rng.random() < 0.15 else rng.choice(CELLS)
            p = min(frontier, key=lambda v: distance(v, sample))
            choices = [q for q in frontier[p] if q not in parent]
            if not choices:
                del frontier[p]
                continue
            q = min(choices, key=lambda v: distance(v, sample))
            parent[q] = p
            order.append(q)
            frontier[q] = neighbors(q, walls)
    else:
        todo = [(0, 0, 0, start)]
        cost = {start: 0}
        serial = 0
        while todo:
            _, _, g, p = heappop(todo)
            if g != cost[p]:
                continue
            order.append(p)
            if p == goal:
                break
            for q in neighbors(p, walls):
                if q in cost and (method == "DFS" or cost[q] <= g + 1):
                    continue
                parent[q] = p
                cost[q] = g + 1
                serial += 1
                priority = {
                    "A*": g + 1 + distance(q, goal),
                    "Dijkstra": g + 1,
                    "BFS": 0,
                    "DFS": -serial,
                }[method]
                heappush(todo, (priority, -g if method == "A*" else serial, g + 1, q))
    path = []
    if goal in parent:
        p = goal
        while p is not None:
            path.append(p)
            p = parent[p]
    return Result(path[::-1], order, 1000 * (perf_counter() - t))


class DStar:
    """Incremental reverse search. Retain this object while the goal stays fixed."""

    def __init__(self, start, goal):
        self.start = start
        self.goal = goal
        self.km = 0
        self.walls = set()
        self.g = dict.fromkeys(CELLS, float("inf"))
        self.rhs = self.g.copy()
        self.rhs[goal] = 0
        self.heap = []
        self.pending = {}
        self.update(goal)

    def key(self, u):
        v = min(self.g[u], self.rhs[u])
        return v + distance(self.start, u) + self.km, v

    def update(self, u):
        if u != self.goal:
            self.rhs[u] = (
                min(
                    (1 + self.g[v] for v in neighbors(u, self.walls)),
                    default=float("inf"),
                )
                if u not in self.walls
                else float("inf")
            )
        self.pending.pop(u, None)
        if self.g[u] != self.rhs[u]:
            k = self.key(u)
            self.pending[u] = k
            heappush(self.heap, (k, u))

    def plan(self, start, walls):
        t = perf_counter()
        if not {start, self.goal} <= VALID - walls:
            raise ValueError("Blocked endpoint")
        self.km += distance(self.start, start)
        self.start = start
        changed = self.walls ^ walls
        self.walls = set(walls)
        for u in sorted(changed):
            self.update(u)
            for v in neighbors(u, ()):
                self.update(v)
        seen = []
        while self.heap:
            k, u = self.heap[0]
            if k >= self.key(start) and self.rhs[start] == self.g[start]:
                break
            heappop(self.heap)
            if self.pending.get(u) != k:
                continue
            del self.pending[u]
            if k < self.key(u):
                self.update(u)
                continue
            seen.append(u)
            if self.g[u] > self.rhs[u]:
                self.g[u] = self.rhs[u]
            else:
                self.g[u] = float("inf")
                self.update(u)
            for v in neighbors(u, ()):
                self.update(v)
        path = []
        if self.g[start] < float("inf"):
            path = [start]
            while path[-1] != self.goal:
                path.append(min(neighbors(path[-1], walls), key=self.g.get))
        return Result(path, seen, 1000 * (perf_counter() - t))
