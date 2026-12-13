import unittest
from engine import Fleet, WALLS, STATIONS


class FleetTests(unittest.TestCase):
    def setUp(self):
        self.f = Fleet(":memory:")
        self.addCleanup(self.f.db.close)

    def test_clearance(self):
        for _ in range(160):
            self.f.tick()
            pos = {r["pos"] for r in self.f.bots}
            self.assertEqual(len(pos), 6)
            self.assertFalse(pos & WALLS)
        self.assertGreater(self.f.snapshot()["done"], 4)

    def test_reserved(self):
        with self.assertRaises(ValueError):
            self.f.command(3, "B1")

    def test_pause(self):
        r = self.f.bots[0]
        p = r["pos"]
        self.f.command(1, "pause")
        self.f.tick()
        self.assertEqual(r["pos"], p)
        self.f.command(1, "resume")
        self.f.tick()
        self.assertNotEqual(r["pos"], p)

    def test_dock(self):
        self.f.command(6, "C2")
        for _ in range(60):
            self.f.tick()
        b = self.f.bots[-1]
        self.assertEqual(b["pos"], STATIONS["C2"])
        self.assertGreater(b["battery"], 24)

    def test_fault(self):
        self.f.command(3, "fault")
        with self.assertRaises(ValueError):
            self.f.command(3, "C2")
        self.f.command(3, "repair")
        self.assertEqual(self.f.snapshot()["history"][0]["state"], "repair")

    def test_cancel(self):
        self.f.command(1, "cancel")
        self.f.command(3, "B1")
        self.assertEqual(self.f.bots[2]["dest"], "B1")
