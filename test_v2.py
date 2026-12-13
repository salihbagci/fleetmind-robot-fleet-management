from engine import Fleet, route, STATIONS
import unittest


class Operations(unittest.TestCase):
    def setUp(self):
        self.f = Fleet(":memory:")
        self.addCleanup(self.f.db.close)
        self.f.demo = False

    def test_reserved_queue(self):
        self.f.add("B1", 3)
        self.f.tick()
        self.assertEqual(len(self.f.queue), 1)

    def test_priority(self):
        self.f.add("B2", 1)
        self.f.add("B2", 3)
        self.f.tick()
        self.assertEqual(self.f.queue[0]["priority"], 1)

    def test_nearest(self):
        self.f.command(1, "cancel")
        self.f.add("B2", 2)
        self.f.tick()
        self.assertEqual(self.f.bots[2]["dest"], "B2")

    def test_replan(self):
        p = route((2, 8), (12, 8), set())
        q = route((2, 8), (12, 8), {p[3]})
        self.assertNotIn(p[3], q)
        self.assertEqual(len(q), 12)

    def test_auto_charge(self):
        for _ in range(10):
            self.f.tick()
        self.assertEqual(self.f.bots[5]["dest"], "C2")

    def test_editor(self):
        for p in [STATIONS["A1"], (6, 4), self.f.bots[0]["pos"]]:
            with self.assertRaises(ValueError):
                self.f.edit(p)
        self.f.edit((20, 8))
        self.f.edit((20, 8))
        self.assertFalse(self.f.blocks)
