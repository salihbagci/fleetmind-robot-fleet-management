from unittest import TestCase
from engine import Fleet

class BatteryTests(TestCase):
    def test_depleted_robot_cannot_move(self):
        fleet = Fleet(":memory:")
        self.addCleanup(fleet.db.close)
        fleet.demo = False
        robot = fleet.bots[0]
        robot["battery"] = 0
        before = robot["pos"]
        fleet.tick()
        self.assertEqual(robot["pos"], before)
        self.assertEqual(robot["state"], "fault")
        self.assertIn(robot["id"], fleet.faults)
