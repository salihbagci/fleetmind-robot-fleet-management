import asyncio
from contextlib import asynccontextmanager, suppress
import os
from fastapi import FastAPI, WebSocket, HTTPException, WebSocketDisconnect
from fastapi.staticfiles import StaticFiles
from engine import Fleet


@asynccontextmanager
async def lifespan(app):
    global fleet
    fleet = Fleet(os.getenv('FLEET_DB', 'history.db'))

    async def clock():
        while True:
            await asyncio.sleep(1 / max(1, fleet.speed))
            if fleet.speed:
                fleet.tick()

    task = asyncio.create_task(clock())
    try:
        yield
    finally:
        task.cancel()
        with suppress(asyncio.CancelledError):
            await task
        fleet.db.close()


app = FastAPI(title="FleetMind", lifespan=lifespan)


@app.get("/health")
async def health():
    return {"status": "ok"}


@app.get("/api/fleet")
async def snapshot():
    return fleet.snapshot()


@app.post("/api/robots/{robot}/{cmd}")
async def command(robot: int, cmd: str):
    try:
        fleet.command(robot, cmd)
    except ValueError as exc:
        raise HTTPException(409, str(exc))
    return fleet.snapshot()


@app.websocket("/ws")
async def stream(ws: WebSocket):
    await ws.accept()
    try:
        while True:
            await ws.send_json(fleet.snapshot())
            await asyncio.sleep(1 / max(1, fleet.speed))
    except (WebSocketDisconnect, OSError):
        pass


@app.post("/api/control/{key}")
async def control(key: str, value: int = 0, dest: str = "", x: int = 0, y: int = 0):
    try:
        if key == "speed" and value in (0, 1, 2, 4):
            fleet.speed = value
        elif key == "demo":
            fleet.demo = not fleet.demo
        elif key == "wall":
            fleet.edit((x, y))
        elif key == "queue":
            fleet.add(dest, value)
        elif key == "delete":
            fleet.queue = [j for j in fleet.queue if j["id"] != value]
        else:
            raise ValueError()
    except ValueError:
        raise HTTPException(409, "Invalid command")
    return fleet.snapshot()


app.mount("/", StaticFiles(directory="dist", html=True, check_dir=False))
