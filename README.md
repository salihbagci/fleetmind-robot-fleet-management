# FleetMind 2.0 · Warehouse fleet control
A bilingual dashboard for six simulated autonomous mobile robots. React + TypeScript render the floor plan. FastAPI streams telemetry over WebSockets. SQLite stores the latest and past sessions' robot events.

![Live run](preview.png)

## Run locally
Python 3.12. The ZIP bundles the compiled frontend. For a Git clone or UI changes, first use Node 22 and run `npm ci && npm run build`.
~~~sh
python -m pip install -r requirements.txt
python -m uvicorn server:app --port 8000
~~~
Open http://127.0.0.1:8000 or http://127.0.0.1:8000/docs for the REST schema. Use one worker. No authentication. Keep local. Optional Docker build: docker build -t fleetmind . then docker run --rm -p 127.0.0.1:8000:8000 fleetmind.

## Demo
Pause time. Queue a normal B2 job, then an urgent B2 job. Resume and watch the urgent job receive the closest eligible robot. Click a robot for its manual controls and remaining path estimate. Toggle Edit walls to add or remove temporary barriers. The heatmap counts visits, including parking. Use Analytics to download CSV or save a PDF from the print dialog. See sample.pdf for an example. Demo off stops new background shuttles only.

## Design and limitations
- engine.py calls the bundled [PathForge planner](https://github.com/salihbagci/pathforge-robot-navigation/blob/993e8fa91c0bbcf54498c8a4392193fda17eab7e/planner.py) with the warehouse border, racks, temporary obstacles and robot reservations. No second server or PathForge installation is required.
- Each tick is one simulated second. Four-way A* uses unit edges and Manhattan distance. Old and newly occupied cells remain reserved for the tick. The fixed ordering prevents swaps but cannot eliminate deadlocks. Blocked tasks wait until a path opens. This is a grid simulator without vehicle dynamics.
- At 25% or below, idle carriers seek a free charger after startup. Remaining tasks are considered by priority then FIFO, skipping unavailable destinations. Ties on path length use robot ID. A job is a single destination visit. Estimated arrival excludes future waits. Battery consumption is 0.18 percentage points per metre.
- health.py is an educational 25-neighbor score on 800 synthetic samples, generated from wait time, distance and battery. This is not validated predictive maintenance. A fault or five consecutive blocked ticks triggers a rule-based anomaly flag.
- Queue, robot states, walls and metrics reset on restart. The UI lists the latest 100 persisted robot events. Container removal deletes the database unless backed up.
- Tests: python -m unittest -v. Frontend: npm run build. See RAPOR.md for Turkish presentation notes.

## Reliability additions
`/health` reports process liveness. Set `FLEET_DB` to a writable path to preserve the event database across container restarts using a mounted volume. Simulation state itself still resets. A robot without sufficient energy for a grid edge enters the simulated fault state. Repair clears the task; the demo does not simulate physical recovery or towing. Keep the service local; authentication and multi-agent deadlock resolution are not implemented.
