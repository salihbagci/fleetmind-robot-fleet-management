"""Single-site, discrete-time fleet simulator. One grid edge = 1 metre."""

import sqlite3
from collections import Counter
from planner import search, VALID
from health import estimate
from datetime import datetime, timezone

RACKS = [(x, y) for y in (3, 10) for x in (5, 14, 23)]
WALLS = {(x + i, y + j) for x, y in RACKS for i in range(6) for j in range(4)}
STATIONS = {
    "A1": (2, 4),
    "A2": (2, 12),
    "B1": (31, 4),
    "B2": (31, 12),
    "C1": (10, 15),
    "C2": (23, 15),
}
DOCKS = ["C1", "C2"]


BORDER = {p for p in VALID if not (1 <= p[0] <= 32 and 1 <= p[1] <= 15)}


def route(start, end, occupied):
    walls = (occupied | WALLS | BORDER) - {start}
    if end in walls:
        return []
    return search("A*", start, end, walls).path[1:]


class Fleet:
    def __init__(self, file="history.db"):
        self.db = sqlite3.connect(file)
        self.db.row_factory = sqlite3.Row
        self.db.execute(
            "CREATE TABLE IF NOT EXISTS events(id INTEGER PRIMARY KEY, stamp TEXT, robot INTEGER, dest TEXT, state TEXT, auto INTEGER)"
        )
        self.bots = [
            dict(
                id=i,
                pos=p,
                battery=b,
                state="idle",
                dest="",
                path=[],
                auto=False,
                speed=0,
            )
            for i, (p, b) in enumerate(
                [
                    ((6, 8), 85),
                    ((25, 2), 72),
                    ((13, 11), 93),
                    ((10, 15), 46),
                    ((29, 8), 61),
                    ((4, 14), 24),
                ],
                1,
            )
        ]
        self.samples = []
        self.queue = []
        self.seq = 0
        self.speed = 1
        self.demo = True
        self.blocks = set()
        self.heat = Counter()
        for r in self.bots:
            r.update(meters=0, jobs=0, seconds=0, wait=0, since=0, park=None)

        self.t = 0
        self.faults = set()
        for i, d in [(1, "B1"), (2, "A1"), (4, "C1"), (5, "A2")]:
            self.command(i, d, True)
        self.tick()

    def log(self, r, state):
        self.db.execute(
            "INSERT INTO events(stamp,robot,dest,state,auto) VALUES(?,?,?,?,?)",
            (
                datetime.now(timezone.utc).isoformat(),
                r["id"],
                r["dest"],
                state,
                r["auto"],
            ),
        )
        self.db.commit()

    def command(self, i, d, auto=False):
        if not 1 <= i <= len(self.bots):
            raise ValueError("Robot bulunamadı")
        r = self.bots[i - 1]
        if d == "pause" and r["state"] in ("moving", "charging", "waiting"):
            r.update(state="paused", speed=0)
        elif d == "resume" and r["state"] == "paused":
            r.update(state="moving")
        elif d == "cancel" and r["dest"]:
            self.log(r, "cancel")
            r.update(state="idle", dest="", path=[], speed=0, auto=False)
            return
        elif d == "repair" and i in self.faults:
            self.faults.remove(i)
            r.update(state="idle", dest="", path=[], park=None, auto=False, speed=0)
        elif d == "fault" and r["state"] == "idle":
            self.faults.add(i)
            r["auto"] = False
            r["state"] = "fault"
        elif d in STATIONS and r["state"] == "idle":
            if d not in DOCKS and r["battery"] <= 20:
                raise ValueError("Önce şarj edin")
            if any(
                o != r and (o["dest"] == d or o["pos"] == STATIONS[d])
                for o in self.bots
            ):
                raise ValueError("İstasyon dolu")
            if STATIONS[d] == r["pos"] and d not in DOCKS:
                raise ValueError("Robot zaten hedefte")
            r.update(
                dest=d,
                state="moving",
                auto=auto,
                since=self.t,
                park=None,
                path=route(r["pos"], STATIONS[d], self.blocks),
            )
        else:
            raise ValueError("Durum değişti, tekrar deneyin")
        r["wait"] = 0
        self.log(r, d if d not in STATIONS else "start")

    def add(self, d, priority):
        if d not in STATIONS or priority not in [1, 2, 3] or len(self.queue) >= 50:
            raise ValueError("queue")
        self.seq += 1
        self.queue.append(dict(id=self.seq, dest=d, priority=priority))
        self.queue.sort(key=lambda j: (-j["priority"], j["id"]))

    def edit(self, p):
        if p in self.blocks:
            self.blocks.remove(p)
        elif p in VALID - BORDER - WALLS - {(3 + i * 4, 1) for i in range(1, 7)} - set(
            STATIONS.values()
        ) - {r["pos"] for r in self.bots}:
            self.blocks.add(p)
        else:
            raise ValueError("cell")

    def dispatch(self):
        occupied = {r["pos"] for r in self.bots} | self.blocks

        def choices(r, targets):
            for d in targets:
                if any(o != r and o["dest"] == d for o in self.bots):
                    continue
                p = STATIONS[d]
                path = route(r["pos"], p, occupied)
                if path or (p == r["pos"] and d in DOCKS):
                    yield len(path), r["id"], d

        for r in self.bots:
            if r["state"] == "idle" and r["battery"] <= 25 and self.t > 2:
                best = min(choices(r, DOCKS), default=None)
                if best:
                    self.command(best[1], best[2], True)
        for job in self.queue.copy():
            d = job["dest"]
            best = min(
                (
                    x
                    for r in self.bots
                    if r["state"] == "idle" and r["battery"] > 25
                    for x in choices(r, [d])
                ),
                default=None,
            )
            if best:
                self.command(best[1], d, True)
                self.queue.remove(job)
        if self.demo and self.t % 6 == 0:
            for r in self.bots:
                if r["id"] in (1, 2, 5) and r["state"] == "idle" and r["battery"] > 25:
                    targets = ["B1", "B2"] if r["pos"][0] < 16 else ["A1", "A2"]
                    best = min(choices(r, targets), default=None)
                    if best:
                        self.command(r["id"], best[2], True)

    def tick(self):
        self.t += 1
        self.dispatch()
        occupied = {r["pos"] for r in self.bots} | self.blocks
        for r in self.bots:
            r["speed"] = 0
            if r["state"] in ("paused", "fault", "idle"):
                continue
            parking = r["state"] == "parking"
            goal = r["park"] if parking else STATIONS[r["dest"]]
            if r["pos"] != goal:
                r["path"] = route(r["pos"], goal, occupied)
                if not r["path"]:
                    r["state"] = "parking" if parking else "waiting"
                    r["wait"] += 1
                    continue
                if r["battery"] < 0.18:
                    r.update(state="fault", speed=0, path=[])
                    self.faults.add(r["id"])
                    self.log(r, "battery_depleted")
                    continue
                r.update(
                    pos=r["path"].pop(0),
                    state="parking" if parking else "moving",
                    speed=1,
                    wait=0,
                )
                occupied.add(r["pos"])
                self.heat[r["pos"]] += 1
                r["meters"] += 1
                r["battery"] = max(0, round(r["battery"] - 0.18, 2))
            if r["pos"] == goal:
                if parking:
                    r.update(state="idle", speed=0, park=None)
                elif r["dest"] in DOCKS and r["battery"] < 100:
                    r.update(
                        state="charging", speed=0, battery=min(100, r["battery"] + 0.6)
                    )
                else:
                    self.log(r, "done")
                    if r["dest"] not in DOCKS:
                        r["jobs"] += 1
                        r["seconds"] += self.t - r["since"]
                    r.update(
                        state="parking", speed=0, dest="", park=(3 + r["id"] * 4, 1)
                    )
        if self.t % 5 == 1:
            self.samples = (self.samples + [sum(r["speed"] for r in self.bots)])[-24:]

    def snapshot(self):
        for r in self.bots:
            estimate(r)
        return dict(
            bots=self.bots,
            stations=STATIONS,
            racks=RACKS,
            samples=self.samples,
            done=sum(r["jobs"] for r in self.bots),
            speed=self.speed,
            demo=self.demo,
            t=self.t,
            queue=self.queue,
            blocks=sorted(self.blocks),
            heat=[(*p, n) for p, n in self.heat.items()],
            history=[
                dict(row)
                for row in self.db.execute(
                    "SELECT * FROM events ORDER BY id DESC LIMIT 100"
                )
            ],
        )
