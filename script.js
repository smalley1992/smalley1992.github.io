const el = (id) => document.getElementById(id);
const region = el("region"),
  tariff = el("tariff"),
  day = el("day");
const query = new URLSearchParams(location.search);
const names = [
  "Eastern England",
  "East Midlands",
  "London",
  "Merseyside & North Wales",
  "West Midlands",
  "North Eastern England",
  "North Western England",
  "Southern England",
  "South Eastern England",
  "South Wales",
  "South Western England",
  "Yorkshire",
  "Southern Scotland",
  "Northern Scotland",
];
Array.from(regions).forEach((r, i) =>
  region.add(new Option(names[i] + " (" + r + ")", r)),
);
function label(code) {
  return (
    new Date("20" + code.slice(7) + "T12:00Z").toLocaleDateString("en-GB", {
      timeZone: "UTC",
      month: "long",
      year: "numeric",
    }) + (code === "SILVER-25-04-15" ? " v2" : " v1")
  );
}
let current = versions[0],
  generation = 0,
  today = ukDay();
tariff.add(new Option("Latest · " + label(current), "latest"));
versions.forEach((code) => tariff.add(new Option(label(code), code)));
region.value = query.get("region")?.toUpperCase() || "F";
if (!region.value) region.value = "F";
const requested = query.get("tariff")?.toUpperCase();
if (/^SILVER-\d{2}-\d{2}-\d{2}$/.test(requested)) {
  if (!versions.includes(requested))
    tariff.add(new Option(requested, requested));
  tariff.value = requested;
}
day.value = today;
day.min = "2023-12-06";
function dateLabel(d, opts) {
  return new Date(d + "T12:00Z").toLocaleDateString("en-GB", {
    timeZone: "UTC",
    ...opts,
  });
}
async function get(url) {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(12000),
    cache: "no-store",
  });
  if (!res.ok) throw Error(res.status);
  const data = await res.json();
  if (!Array.isArray(data.results)) throw Error("Invalid data");
  return data;
}
let fuel = "electricity",
  snapshots,
  activeIndex;
const chart = el("chart"),
  range = el("range");
const money = (value) => (value === null ? "—" : formatPrice(value) + "p");
function difference(value, base, percent = false) {
  const delta =
    Math.round(Number(formatPrice(value)) * 100) -
    Math.round(Number(formatPrice(base)) * 100);
  if (delta === 0) return "No change";
  const direction = delta > 0 ? "up" : "down";
  const amount =
    percent && Math.abs(base) >= 1
      ? Math.abs(delta / Number(formatPrice(base))).toFixed(1) + "%"
      : formatPrice(Math.abs(delta) / 100) + "p";
  return (
    '<span class="delta ' +
    direction +
    '"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 19 19 5H6m13 0v13"/></svg><span class="sr">' +
    direction +
    " </span>" +
    amount +
    "</span>"
  );
}
function showFuel(id, values, next, failed, date) {
  const a = values.at(-1),
    base = values.at(-2);
  const following =
    date === today
      ? "Tomorrow"
      : dateLabel(shift(date, 1), {
          weekday: "short",
          day: "numeric",
          month: "short",
        });
  const before =
    date === today
      ? "yesterday"
      : dateLabel(shift(date, -1), { day: "numeric", month: "short" });
  const status = failed
    ? "Try Refresh"
    : a === null
      ? "No rate published"
      : base === null
        ? "No previous rate"
        : difference(a, base) + " <span>vs " + before + "</span>";
  const pending =
    '<span class="pending"><svg aria-hidden="true" viewBox="0 0 24 24"><use href="#clock"/></svg>' +
    (date >= today ? "Not published yet" : "No rate published") +
    "</span>";
  el(id).innerHTML =
    '<div class="value"><strong>' +
    (a === null ? "—" : formatPrice(a)) +
    '</strong> p/kWh</div><div class="change">' +
    status +
    '</div><div class="following">' +
    following +
    (failed
      ? "<span>Unavailable</span>"
      : next === null
        ? pending
        : "<b>" +
          money(next) +
          (a === null ? "" : " " + difference(next, a, true)) +
          "</b>") +
    "</div>";
}
function plot() {
  if (!snapshots) return;
  const length = Number(range.value);
  const { days, tracker, flex } = snapshots[fuel];
  const dates = days.slice(-length),
    rates = tracker.slice(-length),
    comparison = flex.slice(-length);
  const fmt = (v) => (v === null ? "—" : formatPrice(v));
  const short = (d) => dateLabel(d, { day: "numeric", month: "short" });
  const full = (d) =>
    dateLabel(d, { weekday: "short", day: "numeric", month: "short" });
  el("caption").textContent =
    (fuel === "gas" ? "Gas" : "Electricity") +
    " in p/kWh · Flexible Octopus Direct Debit";
  el("daily").innerHTML = dates
    .map(
      (d, i) =>
        "<tr><td>" +
        full(d) +
        "</td><td>" +
        fmt(rates[i]) +
        "</td><td>" +
        fmt(comparison[i]) +
        "</td></tr>",
    )
    .join("");
  const numbers = [...rates, ...comparison].filter(Number.isFinite);
  if (!numbers.length) {
    chart.textContent = "No rates for these dates. Try another tariff or date.";
    return;
  }
  const width = chart.clientWidth,
    height = chart.clientHeight;
  const min = Math.min(...numbers),
    max = Math.max(...numbers);
  const rough = Math.max((max - min) / 4, 0.1),
    pow = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]
    .map((n) => n * pow)
    .find((n) => n >= rough);
  const bottom = Math.floor(min / step) * step;
  const intervals = Math.max(3, Math.ceil((max - bottom) / step - 1e-8));
  const low =
    bottom - Math.floor((intervals - (max - bottom) / step) / 2) * step;
  const x = (i) => 44 + ((width - 70) * i) / (length - 1);
  const y = (v) => 12 + (height - 48) * (1 - (v - low) / (step * intervals));
  const last = length - 1;
  const ticks = Math.min(7, Math.max(3, Math.floor((width - 24) / 72)), length);
  let svg =
    '<svg width="100%" height="100%" aria-hidden="true"><defs><linearGradient id="fill" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".24"/><stop offset="1" stop-color="currentColor" stop-opacity=".01"/></linearGradient></defs>';
  for (let i = 0; i <= intervals; i++) {
    const v = low + step * i;
    svg +=
      '<path class="grid" d="M44 ' +
      y(v) +
      "H" +
      x(last) +
      '"/><text text-anchor="end" x="32" y="' +
      (y(v) + 4) +
      '">' +
      Number(v.toFixed(2)) +
      "p</text>";
  }
  for (let t = 0; t < ticks; t++) {
    const i = Math.round((last * t) / (ticks - 1));
    svg +=
      '<text x="' +
      x(i) +
      '" text-anchor="middle" y="' +
      (height - 5) +
      '">' +
      short(dates[i]) +
      "</text>";
  }
  // Separate paths prevent missing days being bridged or shaded.
  function lines(values, main) {
    let start = 0;
    values.forEach((value, i) => {
      if (value === null) {
        start = i + 1;
        return;
      }
      if (values[i + 1] != null) return;
      const path =
        "M" +
        values
          .slice(start, i + 1)
          .map((v, j) => x(start + j) + " " + y(v))
          .join(" L");
      if (main)
        svg +=
          '<path fill="url(#fill)" d="' +
          path +
          " V" +
          y(low) +
          " H" +
          x(start) +
          'Z"/>';
      svg +=
        '<path class="' + (main ? "line" : "baseline") + '" d="' + path + '"/>';
      if (!main && i === start)
        svg +=
          '<circle class="isolated" cx="' +
          x(i) +
          '" cy="' +
          y(value) +
          '" r="3"/>';
    });
  }
  lines(comparison, false);
  lines(rates, true);
  rates.forEach((v, i) => {
    if (v === null) return;
    svg +=
      '<circle class="point" cx="' +
      x(i) +
      '" cy="' +
      y(v) +
      '" r="' +
      (length === 7 ? 4.5 : 2.7) +
      '" data-price="' +
      fmt(v) +
      '"/>';
  });
  chart.innerHTML =
    svg +
    '<path class="cursor" visibility="hidden"/></svg><div class="tip" role="status" hidden></div>';
  const tip = chart.querySelector(".tip"),
    guide = chart.querySelector(".cursor");
  function inspect(i) {
    activeIndex = Math.min(Math.max(i, 0), last);
    const n = activeIndex;
    guide.setAttribute("visibility", "visible");
    guide.setAttribute("d", "M" + x(n) + " 4V" + y(low));
    tip.hidden = false;
    tip.innerHTML =
      "<b>" +
      full(dates[n]) +
      "</b><div>Tracker <b>" +
      money(rates[n]) +
      "</b></div><div>Flexible <b>" +
      money(comparison[n]) +
      "</b></div>";
    tip.style.left =
      Math.max(
        0,
        Math.min(
          width - tip.offsetWidth,
          x(n) + (x(n) > width / 2 ? -tip.offsetWidth - 12 : 12),
        ),
      ) + "px";
  }
  function hide() {
    tip.hidden = true;
    guide.setAttribute("visibility", "hidden");
  }
  function pointer(e) {
    inspect(
      Math.round(
        ((e.clientX - chart.getBoundingClientRect().left - 44) / (width - 70)) *
          last,
      ),
    );
  }
  chart.onpointermove = chart.onpointerdown = pointer;
  chart.onpointerleave = (e) => {
    if (e.pointerType !== "touch") hide();
  };
  chart.onblur = hide;
  chart.onfocus = () => inspect(last);
  chart.onkeydown = (e) => {
    if (e.key === "Escape") hide();
    if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
      e.preventDefault();
      inspect((activeIndex ?? last) + (e.key === "ArrowLeft" ? -1 : 1));
    }
  };
}
chart.tabIndex = 0;
chart.setAttribute("role", "group");
chart.setAttribute(
  "aria-label",
  "Price history. Use arrow keys to inspect dates or open Daily prices for the table.",
);
let lastWidth = 0;
new ResizeObserver(([entry]) => {
  if (entry.contentRect.width !== lastWidth) {
    lastWidth = entry.contentRect.width;
    plot();
  }
}).observe(chart);
function setFuel(next) {
  fuel = next;
  el("powerTab").setAttribute("aria-pressed", fuel === "electricity");
  el("gasTab").setAttribute("aria-pressed", fuel === "gas");
  document.querySelector(".history").dataset.fuel = fuel;
  plot();
}
el("powerTab").onclick = () => setFuel("electricity");
el("gasTab").onclick = () => setFuel("gas");
range.onchange = plot;
function syncTheme() {
  const label =
    document.documentElement.dataset.theme === "light"
      ? "Switch to dark theme"
      : "Switch to light theme";
  el("theme").setAttribute("aria-label", label);
  el("theme").title = label;
}
el("theme").onclick = () => {
  const root = document.documentElement;
  root.dataset.theme = root.dataset.theme === "light" ? "dark" : "light";
  try {
    localStorage.setItem("theme", root.dataset.theme);
  } catch {}
  syncTheme();
};
syncTheme();

async function refresh() {
  const run = ++generation,
    d = day.value,
    r = region.value,
    selection = tariff.value;
  day.max = shift(today, 1);
  if (!d || !day.validity.valid) {
    day.value = today;
    return refresh();
  }
  el("prev").disabled = d === day.min;
  el("next").disabled = d === day.max;
  el("dateTitle").textContent =
    (d === today ? "Today, " : "") +
    dateLabel(d, { day: "numeric", month: "short", year: "numeric" });
  el("parameter").textContent = r + "," + selection;
  const legacy =
    selection !== "latest" &&
    selection < "SILVER-26-04-01" &&
    d >= "2026-04-01";
  el("adjustLabel").hidden = !legacy;
  const discount = legacy && el("adjust").checked;

  snapshots = null;
  el("updated").textContent = "Updating…";
  el("refresh").disabled = true;
  for (const id of ["electricity", "gas"])
    el(id).innerHTML =
      '<div class="value"><strong>—</strong> p/kWh</div><div class="change">Loading…</div><div class="following">—</div>';
  chart.onkeydown =
    chart.onpointermove =
    chart.onpointerdown =
    chart.onpointerleave =
    chart.onfocus =
    chart.onblur =
      null;
  chart.textContent = "Loading prices…";
  el("daily").replaceChildren();
  const warnings = [];
  el("notice").textContent = "";
  if (selection === "latest") {
    try {
      const newest = latestProduct(await get(productsURL));
      if (run !== generation) return;
      current = newest;
      tariff.options[0].text = "Latest · " + label(current);
      if (!Array.from(tariff.options).some((o) => o.value === current))
        tariff.add(new Option(label(current), current), 1);
    } catch {
      warnings.push("Could not check latest version. Using " + current + ".");
    }
  }
  if (run !== generation) return;
  const code = selection === "latest" ? current : selection;
  if (d < "20" + code.slice(7))
    warnings.push(
      "This date predates the selected tariff. Choose an earlier version.",
    );
  if (discount) warnings.push("Showing estimated discounted prices.");

  const fuels = ["electricity", "gas"];
  const results = await Promise.all(
    [code, "VAR-22-11-01"].flatMap((product) =>
      fuels.map((id) =>
        get(endpoint(product, r, id, d, 29))
          .then((data) => data.results)
          .catch(() => null),
      ),
    ),
  );
  if (run !== generation) return;
  const days = Array.from({ length: 30 }, (_, i) => shift(d, i - 29));
  snapshots = {};
  fuels.forEach((id, i) => {
    const rows = results[i],
      base = results[i + 2];
    const rate = (date) => {
      const value = price(rows || [], date);
      return value === null
        ? null
        : value -
            (discount && date >= "2026-04-01"
              ? id === "gas"
                ? 0.33
                : 3.5
              : 0);
    };
    const tracker = days.map(rate);
    snapshots[id] = {
      days,
      tracker,
      flex: days.map((date) => price(base || [], date)),
    };
    showFuel(id, tracker, rate(shift(d, 1)), !rows, d);
    if (!base) warnings.push("Flexible " + id + " unavailable.");
    if (!rows) warnings.push("Could not load " + id + " prices.");
  });
  el("notice").textContent = warnings.join(" ");
  el("updated").textContent = results.every(Boolean)
    ? "Updated " +
      new Date().toLocaleTimeString("en-GB", {
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Europe/London",
      })
    : "Retry";
  el("refresh").disabled = false;
  plot();
}
for (const input of [region, tariff])
  input.onchange = () => {
    query.set("region", region.value);
    query.set("tariff", tariff.value);
    history.replaceState(null, "", "?" + query);
    el("adjust").checked = false;
    refresh();
  };
day.onchange = el("adjust").onchange = refresh;
el("refresh").onclick = tick;
day.addEventListener("click", () => {
  try {
    day.showPicker?.();
  } catch {}
});
el("prev").onclick = () => {
  day.value = shift(day.value, -1);
  refresh();
};
el("next").onclick = () => {
  day.value = shift(day.value, 1);
  refresh();
};
const dialog = document.querySelector("dialog");
el("widgets").onclick = () => dialog.showModal();
el("close").onclick = () => dialog.close();
el("copy").onclick = async () => {
  try {
    const res = await fetch("OctopusTrackerSmallWidget.js");
    if (!res.ok) throw Error();
    await navigator.clipboard.writeText(await res.text());
    el("copy").textContent = "Copied";
  } catch {
    el("copy").textContent = "Use View code to copy";
  }
};
function tick() {
  const now = ukDay();
  if (day.value === today) day.value = now;
  today = now;
  refresh();
}
setInterval(tick, 900000);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && today !== ukDay()) tick();
});
refresh();
el("dismiss").onclick = () => {
  el("referral").hidden = true;
};
