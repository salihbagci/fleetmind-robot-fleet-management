"""Illustrative k-NN on synthetic observations, never real failure probabilities."""

from random import Random
from math import dist

rng = Random(42)


def sample():
    x = (rng.random(), rng.random(), rng.random())
    return x, int(0.45 * x[0] + 0.35 * x[1] + 0.2 * x[2] + rng.gauss(0, 0.09) > 0.66)


TRAIN = [sample() for _ in range(800)]


def estimate(r):
    x = (min(1, r["wait"] / 15), min(1, r["meters"] / 600), 1 - r["battery"] / 100)
    scores = sorted((dist(x, a), y) for a, y in TRAIN)[:25]
    r["risk"] = 4 * sum(y for _, y in scores)
    r["alert"] = r["wait"] >= 5 or r["state"] == "fault"
    r["forecast"] = round(max(0, r["battery"] - len(r["path"]) * 0.18), 1)
