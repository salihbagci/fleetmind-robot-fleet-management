import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Boxes,
  LayoutDashboard,
  ListOrdered,
  ChartNoAxesCombined,
  History,
  TriangleAlert,
  Sun,
  Moon,
  Activity,
  BatteryCharging,
  CheckCheck,
  Plus,
  ChevronRight,
  Layers,
  X,
  Radio,
  MapPin,
} from "lucide-react";
import "./style.css";
type Point = [number, number];
type Bot = {
  id: number;
  pos: Point;
  battery: number;
  state: string;
  dest: string;
  path: Point[];
  speed: number;
  auto: boolean;
  meters: number;
  jobs: number;
  seconds: number;
  wait: number;
  risk: number;
  alert: boolean;
  forecast: number;
};
type Data = {
  bots: Bot[];
  stations: Record<string, Point>;
  racks: Point[];
  done: number;
  samples: number[];
  speed: number;
  t: number;
  demo: boolean;
  blocks: Point[];
  heat: [number, number, number][];
  queue: { id: number; dest: string; priority: number }[];
  history: {
    id: number;
    stamp: string;
    robot: number;
    dest: string;
    state: string;
    auto: boolean;
  }[];
};
const name = (i: number) => "AMR-0" + i;
const colors = [
  "#a9ef74",
  "#61c3ff",
  "#bba4ff",
  "#ffb469",
  "#55dfcd",
  "#ff84ab",
];
const words: Record<string, string[]> = {
  moving: ["Görevde", "Moving"],
  parking: ["Parka dönüş", "Parking"],
  idle: ["Hazır", "Idle"],
  charging: ["Şarjda", "Charging"],
  waiting: ["Bekliyor", "Waiting"],
  paused: ["Durdu", "Paused"],
  fault: ["Arıza", "Fault"],
  start: ["Görev atandı", "Assigned"],
  done: ["Tamamlandı", "Completed"],
  cancel: ["İptal", "Cancelled"],
  pause: ["Duraklatıldı", "Paused"],
  resume: ["Devam ediyor", "Resumed"],
  repair: ["Onarıldı", "Repaired"],
};
function App() {
  const [data, set] = useState<Data>(),
    [live, online] = useState(false),
    [tab, page] = useState(0),
    [selected, select] = useState(0),
    [en, lang] = useState(false),
    [light, theme] = useState(false),
    [err, error] = useState(false),
    [mode, view] = useState(0),
    [dest, target] = useState("B2"),
    [priority, rank] = useState(2),
    [busy, lock] = useState(false);
  const t = (a: string, b: string) => (en ? b : a);
  useEffect(() => {
    let ws: WebSocket;
    let timer: number;
    function connect() {
      ws = new WebSocket(
        (location.protocol === "https:" ? "wss://" : "ws://") +
          location.host +
          "/ws",
      );
      ws.onmessage = (e) => {
        set(JSON.parse(e.data));
        online(true);
      };
      ws.onclose = () => {
        online(false);
        timer = window.setTimeout(connect, 1500);
      };
    }
    connect();
    return () => {
      clearTimeout(timer);
      ws.onclose = null;
      ws.close();
    };
  }, []);
  useEffect(() => {
    document.body.className = light ? "light" : "";
  }, [light]);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") select(0);
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  if (!data) return <main>FleetMind · Connecting…</main>;
  const {
    bots,
    stations,
    racks,
    history,
    samples,
    queue,
    heat,
    blocks,
    speed,
    demo,
  } = data;
  const b = bots[selected - 1],
    alerts = bots.filter(
      (x) => x.alert || (x.battery <= 25 && x.state !== "charging"),
    );
  const status = (s: string) => words[s]?.[+en] || s;
  async function send(k: string, close = false) {
    if (busy) return;
    lock(true);
    try {
      let res = await fetch("/api/" + k, { method: "POST" });
      if (!res.ok) throw Error();
      set(await res.json());
      if (close) select(0);
    } catch {
      error(true);
      setTimeout(() => error(false), 2500);
    } finally {
      lock(false);
    }
  }
  const run = (d: string) => send("robots/" + selected + "/" + d, true);
  const ctl = (k: string) => send("control/" + k);
  const sum = (f: (r: Bot) => number) => bots.reduce((n, r) => n + f(r), 0);
  const tabs = [
    t("Genel bakış", "Overview"),
    t("Görev kuyruğu", "Dispatch"),
    t("Analitik", "Analytics"),
    t("Geçmiş", "History"),
    t("Uyarılar", "Alerts"),
  ];
  const pr = [
    "",
    t("Düşük", "Low"),
    t("Normal", "Normal"),
    t("Acil", "Urgent"),
  ];
  const labels = [
    t("Kabul", "Receiving"),
    t("Sevkiyat", "Shipping"),
    t("Şarj", "Charging"),
  ];
  const place = (d: string) => d + " · " + labels[d.charCodeAt(0) - 65];
  const columns = [
    "AMR",
    t("Görev", "Jobs"),
    t("Mesafe", "Distance") + " (m)",
    t("Tüketim", "Drain") + " (pp)",
    t("Ort. süre", "Avg duration") + " (s)",
    t("Taşıma/saat", "Jobs/hour"),
  ];
  const rows = bots.map((r) => [
    name(r.id),
    r.jobs,
    r.meters,
    (r.meters * 0.18).toFixed(1),
    r.jobs ? (r.seconds / r.jobs).toFixed(1) : "—",
    ((r.jobs * 3600) / data.t).toFixed(1),
  ]);
  function csv() {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob(
        ["\ufeff" + [columns, ...rows].map((r) => r.join(";")).join("\n")],
        { type: "text/csv" },
      ),
    );
    a.download = "FleetMind.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  const maxHeat = Math.max(1, ...heat.map((h) => h[2]));
  return (
    <>
      <aside>
        <strong>
          <Boxes size={30} />
          FleetMind
        </strong>
        <small>AMR / 02</small>
        {tabs.map((s, i) => {
          const Icon = [
            LayoutDashboard,
            ListOrdered,
            ChartNoAxesCombined,
            History,
            TriangleAlert,
          ][i];
          return (
            <button
              key={i}
              className={i === tab ? "on" : ""}
              onClick={() => page(i)}
            >
              <Icon size={18} />
              {s}
              {(i === 1 || i === 4) && (
                <em>{i === 1 ? queue.length : alerts.length}</em>
              )}
            </button>
          );
        })}
        <footer>
          <button onClick={() => theme(!light)}>
            {light ? <Moon /> : <Sun />}
            {t("Tema", "Theme")}
          </button>
          <button onClick={() => lang(!en)}>{en ? "TR" : "EN"}</button>
        </footer>
      </aside>
      <main>
        <div className="row top">
          <span>
            <MapPin size={16} /> Ankara &nbsp; / &nbsp;{" "}
            {t("Depo 01", "Warehouse 01")}
          </span>
          <span className="green">
            <Radio size={16} />
            {live
              ? t("Simülasyon", "Simulation")
              : t("Bağlanıyor", "Connecting")}{" "}
            · {data.t} s
          </span>
        </div>
        <div className="row title">
          <h1>{tabs[tab]}</h1>
          <div className="actions">
            <button className={demo ? "green" : ""} onClick={() => ctl("demo")}>
              Demo {demo ? t("açık", "on") : t("kapalı", "off")}
            </button>
            {[0, 1, 2, 4].map((v) => (
              <button
                key={v}
                className={v === speed ? "on" : ""}
                onClick={() => ctl("speed?value=" + v)}
              >
                {v ? v + "×" : "Ⅱ"}
              </button>
            ))}
            <button className="primary" onClick={() => select(7)}>
              <Plus size={17} />
              {t("Yeni görev", "New task")}
            </button>
          </div>
        </div>
        <div className="cards">
          {[
            t("Hareketli robot", "Moving robots"),
            t("Ortalama pil", "Average battery"),
            t("Tamamlanan görev", "Completed jobs"),
            t("Açık uyarı", "Open alerts"),
          ].map((s, i) => {
            const Icon = [Activity, BatteryCharging, CheckCheck, TriangleAlert][
              i
            ];
            return (
              <div className="panel stat" key={s}>
                <div>
                  {s}
                  <h2>
                    {
                      [
                        sum((r) => r.speed) + " / 6",
                        Math.round(sum((r) => r.battery) / 6) + "%",
                        data.done,
                        alerts.length,
                      ][i]
                    }
                  </h2>
                </div>
                <i style={{ color: colors[i], background: colors[i] + "17" }}>
                  <Icon />
                </i>
              </div>
            );
          })}
        </div>
        {(tab === 0 || tab === 2) && (
          <div className={tab === 0 ? "layout" : ""}>
            <section className="panel">
              <div className="row head">
                <h3>
                  <Layers size={17} />
                  {tab === 2
                    ? t("Trafik yoğunluğu", "Traffic heatmap")
                    : t("Depo haritası", "Warehouse map")}
                </h3>
                {tab === 0 && (
                  <div className="actions">
                    {[
                      t("Rotalar", "Routes"),
                      t("Yoğunluk", "Heatmap"),
                      t("Engel düzenle", "Edit walls"),
                    ].map((s, i) => (
                      <button
                        key={i}
                        className={mode === i ? "on" : ""}
                        onClick={() => view(i)}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <svg
                className="map"
                viewBox="-10 -18 836 412"
                style={{
                  cursor: mode === 2 && tab === 0 ? "crosshair" : "default",
                }}
                onClick={(e) => {
                  if (mode !== 2 || tab !== 0) return;
                  const svg = e.currentTarget;
                  const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(
                    svg.getScreenCTM()!.inverse(),
                  );
                  ctl(
                    "wall?x=" +
                      Math.round(p.x / 24) +
                      "&y=" +
                      Math.round(p.y / 24),
                  );
                }}
              >
                <defs>
                  <pattern
                    id="dot"
                    width="24"
                    height="24"
                    patternUnits="userSpaceOnUse"
                  >
                    <circle cx="0" cy="0" r="2.7" fill="#485965" />
                  </pattern>
                </defs>
                <rect
                  x="-10"
                  y="-18"
                  width="836"
                  height="412"
                  fill="url(#dot)"
                />
                {racks.map(([x, y], i) => (
                  <g
                    key={i}
                    transform={`translate(${x * 24 - 10} ${y * 24 - 10})`}
                  >
                    <rect
                      width="140"
                      height="92"
                      rx="6"
                      fill="#1e2a35"
                      stroke="#405161"
                    />
                    {Array.from({ length: 10 }, (_, k) => (
                      <rect
                        key={k}
                        x={6 + (k % 5) * 26}
                        y={6 + Math.floor(k / 5) * 42}
                        width="23"
                        height="38"
                        rx="3"
                        fill="#303f4d"
                        stroke="#415160"
                      />
                    ))}
                    <rect
                      x="44"
                      y="34"
                      width="52"
                      height="24"
                      fill="#16222e"
                      rx="5"
                    />
                    <text x="70" y="51">
                      R-0{i + 1}
                    </text>
                  </g>
                ))}
                {Object.entries(stations).map(([k, [x, y]]) => (
                  <g key={k} transform={`translate(${x * 24} ${y * 24})`}>
                    <rect
                      x="-21"
                      y="-21"
                      width="42"
                      height="42"
                      rx="8"
                      fill={k[0] === "C" ? "#143548" : "#282944"}
                      stroke={k[0] === "C" ? "#6ed5ff" : "#a699fb"}
                      strokeDasharray="4 3"
                    />
                    <text y="5">{k}</text>
                  </g>
                ))}
                {mode === 1 || tab === 2
                  ? heat.map(([x, y, n]) => (
                      <rect
                        key={x + "-" + y}
                        x={x * 24 - 11}
                        y={y * 24 - 11}
                        width={22}
                        height={22}
                        rx="4"
                        fill={`hsl(${60 - (55 * n) / maxHeat} 90% 57%)`}
                        opacity={0.24 + (0.68 * n) / maxHeat}
                      >
                        <title>{n}</title>
                      </rect>
                    ))
                  : bots.map((r) => (
                      <polyline
                        key={r.id}
                        points={[r.pos, ...r.path]
                          .map(([x, y]) => x * 24 + "," + y * 24)
                          .join(" ")}
                        stroke={colors[r.id - 1]}
                        strokeWidth="2.5"
                        fill="none"
                        strokeDasharray="7 5"
                      />
                    ))}
                {blocks.map(([x, y]) => (
                  <text
                    key={x + "-" + y}
                    x={24 * x}
                    y={24 * y + 7}
                    style={{ fill: "#ff725e", fontSize: 24 }}
                  >
                    ✕
                  </text>
                ))}
                {bots.map((r) => (
                  <g
                    key={r.id}
                    style={{
                      transform: `translate(${r.pos[0] * 24}px,${r.pos[1] * 24}px)`,
                      transition: `transform ${0.88 / (speed || 1)}s linear`,
                      cursor: "pointer",
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      select(r.id);
                    }}
                  >
                    <circle r="19" fill={colors[r.id - 1]} opacity=".18" />
                    <rect
                      x="-13"
                      y="-12"
                      width="26"
                      height="24"
                      rx="7"
                      fill={colors[r.id - 1]}
                      stroke="#10171e"
                      strokeWidth="2"
                    />
                    <text y="5" style={{ fill: "#10171e", fontWeight: 800 }}>
                      {r.id}
                    </text>
                  </g>
                ))}
              </svg>
              <p className="legend">
                {tab === 2 || mode === 1
                  ? t(
                      "Sarı → kırmızı · Geçiş sayısı",
                      "Yellow → red · Visits",
                    ) +
                    " 1 – " +
                    maxHeat
                  : mode === 2
                    ? t(
                        "Engel eklemek veya kaldırmak için boş bir hücreye tıkla.",
                        "Click a free cell to toggle a wall.",
                      )
                    : "A · " +
                      labels[0] +
                      "　 B · " +
                      labels[1] +
                      "　 C · " +
                      labels[2]}
                　 /　 PathForge A*
              </p>
            </section>
            {tab === 0 && (
              <section className="panel">
                <div className="row head">
                  <h3>{t("Robot filosu", "Robots")}</h3>
                  <span>6 AMR</span>
                </div>
                {bots.map((r) => (
                  <button
                    className="robot"
                    key={r.id}
                    onClick={() => select(r.id)}
                  >
                    <i style={{ color: colors[r.id - 1] }}>0{r.id}</i>
                    <div>
                      <strong>{name(r.id)}</strong>
                      <span>
                        {status(r.state)} {r.dest && "· " + r.dest}
                      </span>
                    </div>
                    <div className="grow" />
                    <div>
                      {Math.round(r.battery)}%
                      <div className="meter">
                        <div
                          style={{
                            width: r.battery + "%",
                            background: r.battery <= 25 ? "#ffae72" : "#bcfa67",
                          }}
                        />
                      </div>
                    </div>
                    <ChevronRight size={15} />
                  </button>
                ))}
              </section>
            )}
          </div>
        )}
        {tab === 2 && (
          <section className="panel scroll">
            <div className="row head">
              <h3>{t("Oturum raporu", "Session report")}</h3>
              <button onClick={csv}>CSV ↓</button>
              <button onClick={() => window.print()}>
                {t("Yazdır / PDF", "Print / PDF")}
              </button>
            </div>
            <table>
              <thead>
                <tr>
                  {columns.map((c) => (
                    <th key={c}>{c}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row, i) => (
                  <tr key={i}>
                    {row.map((v, j) => (
                      <td key={j}>{v}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            <p>
              {t(
                "Tüketim pil yüzdesindeki düşüşü gösterir. Süreye bekleme dahildir.",
                "Drain is in percentage points. Duration includes waits.",
              )}
            </p>
          </section>
        )}
        {[0, 2].includes(tab) && (
          <section className="panel chart">
            <div className="row">
              <h3>{t("Hareketli robot sayısı", "Moving robots")}</h3>
              <span>5 s · 2 min</span>
            </div>
            <div className="bars">
              {Array.from({ length: 24 }, (_, i) => {
                const v = samples[i];
                return (
                  <div
                    key={i}
                    style={{
                      height: v == null ? "2px" : v * 9 + 14 + "px",
                      background: v == null ? "#384556" : "#a9ef74",
                    }}
                  >
                    {v}
                  </div>
                );
              })}
            </div>
          </section>
        )}
        {tab === 1 && (
          <section className="panel head">
            <p>
              {t(
                "Önce yüksek öncelik, eşitlikte ilk kayıt. Uygun robotlar A* yol uzunluğuna göre seçilir.",
                "Priority first, then FIFO. Nearest available robot by A* route.",
              )}
            </p>
            {!queue.length && t("Bekleyen görev yok", "Queue empty")}
            {queue.map((j) => (
              <div key={j.id} className="row">
                <strong>
                  #{j.id}　{place(j.dest)}
                </strong>
                {pr[j.priority]}
                <button onClick={() => ctl("delete?value=" + j.id)}>
                  {t("Sil", "Remove")}
                </button>
              </div>
            ))}
          </section>
        )}
        {tab === 4 && (
          <section className="panel head">
            {!alerts.length && t("Açık uyarı yok", "No alerts")}
            {alerts.map((r) => (
              <button className="robot" key={r.id} onClick={() => select(r.id)}>
                {name(r.id)} ·{" "}
                {r.state === "fault"
                  ? status("fault")
                  : r.wait >= 5
                    ? t("Rota kapalı", "Blocked")
                    : t("Düşük pil", "Low battery")}{" "}
                · {Math.round(r.battery)}% <ChevronRight />
              </button>
            ))}
          </section>
        )}
        {[0, 3].includes(tab) && (
          <section className="panel events">
            <div className="row head">
              <h3>{t("Son hareketler", "Recent events")}</h3>
              <span>SQLite</span>
            </div>
            {history.slice(0, tab ? 100 : 5).map((e) => (
              <div className="event" key={e.id}>
                <span>
                  {new Date(e.stamp).toLocaleString(en ? "en-GB" : "tr-TR")}
                </span>
                <strong>{name(e.robot)}</strong>
                <span>{e.dest || "—"}</span>
                <span>{status(e.state)}</span>
                <span>{e.auto ? "Auto" : t("Manuel", "Manual")}</span>
              </div>
            ))}
          </section>
        )}
      </main>
      {selected > 0 && (
        <div className="overlay" onClick={() => select(0)}>
          <section
            className="panel dialog"
            role="dialog"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="row">
              <h3>
                {b ? name(selected) : t("Otomatik atama", "Auto dispatch")}
              </h3>
              <button onClick={() => select(0)}>
                <X />
              </button>
            </div>
            <fieldset disabled={!live || busy}>
              {!b ? (
                <>
                  <p>{t("Hedef istasyon", "Destination")}</p>
                  <select value={dest} onChange={(e) => target(e.target.value)}>
                    {Object.keys(stations).map((d) => (
                      <option value={d} key={d}>
                        {place(d)}
                      </option>
                    ))}
                  </select>
                  <p>{t("Öncelik", "Priority")}</p>
                  <select
                    value={priority}
                    onChange={(e) => rank(+e.target.value)}
                  >
                    {[1, 2, 3].map((i) => (
                      <option value={i} key={i}>
                        {pr[i]}
                      </option>
                    ))}
                  </select>
                  <p>
                    {t(
                      "Robot veya istasyon müsait değilse görev kuyrukta bekler.",
                      "Waits for a free robot and station.",
                    )}
                  </p>
                  <button
                    className="primary"
                    onClick={() => {
                      send(
                        "control/queue?value=" + priority + "&dest=" + dest,
                        true,
                      );
                      page(1);
                    }}
                  >
                    {t("Kuyruğa ekle", "Enqueue")}
                  </button>
                </>
              ) : (
                <>
                  <p>
                    {status(b.state)} · {b.dest}　({b.pos.join(", ")})　
                    {b.speed} m/s
                  </p>
                  <p>
                    {t("Kalan yol", "Remaining")} ·{" "}
                    {b.state === "waiting" ? "—" : b.path.length + " m"}　 ETA ·{" "}
                    {b.state === "moving" && speed
                      ? Math.ceil(b.path.length / speed) + " s"
                      : "—"}
                  </p>
                  <p>
                    {t("Pil → varış tahmini", "Battery → arrival")} ·{" "}
                    {Math.round(b.battery)}% → {b.forecast}%
                  </p>
                  <p>
                    {t("Mesafe", "Distance")} · {b.meters} m　
                    {t("Görev", "Jobs")} · {b.jobs}
                  </p>
                  <p>
                    {t("Arıza risk skoru", "Fault risk score")} · {b.risk}/100
                    <br />
                    <small>
                      {t(
                        "Sentetik k-NN demosu · Gerçek arıza olasılığı vermez.",
                        "Synthetic k-NN demo · No real failure probability.",
                      )}
                    </small>
                  </p>
                  {b.state === "idle" ? (
                    <>
                      <div className="targets">
                        {Object.entries(stations).map(([d, p]) => (
                          <button
                            key={d}
                            disabled={
                              bots.some(
                                (o) =>
                                  o.id !== selected &&
                                  (o.dest === d || String(o.pos) === String(p)),
                              ) ||
                              (d[0] !== "C" &&
                                (String(b.pos) === String(p) ||
                                  b.battery <= 20))
                            }
                            onClick={() => run(d)}
                          >
                            {place(d)}
                          </button>
                        ))}
                      </div>
                      <button onClick={() => run("fault")}>
                        {t("Arıza simüle et", "Simulate fault")}
                      </button>
                    </>
                  ) : b.state === "fault" ? (
                    <button onClick={() => run("repair")}>
                      {t("Arızayı gider", "Repair")}
                    </button>
                  ) : b.state === "parking" ? null : (
                    <>
                      <button
                        onClick={() =>
                          run(b.state === "paused" ? "resume" : "pause")
                        }
                      >
                        {b.state === "paused"
                          ? t("Devam et", "Resume")
                          : t("Duraklat", "Pause")}
                      </button>
                      <button onClick={() => run("cancel")}>
                        {t("İptal", "Cancel")}
                      </button>
                    </>
                  )}
                </>
              )}
            </fieldset>
          </section>
        </div>
      )}
      {err && (
        <div className="toast">
          {t(
            "İşlem uygulanamadı. Seçimi veya bağlantıyı kontrol et.",
            "Action unavailable. Check selection or connection.",
          )}
        </div>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
