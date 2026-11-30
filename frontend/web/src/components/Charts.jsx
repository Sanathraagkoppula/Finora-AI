import { useEffect, useRef, useState } from "react";

// Measures the container so charts draw at real pixel width (text stays readable on phones)
function useWidth(fallback) {
  const ref = useRef(null);
  const [width, setWidth] = useState(fallback);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(([entry]) => {
      const w = Math.round(entry.contentRect.width);
      if (w > 0) setWidth(w);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width];
}

// Show every Nth x-label when bars get narrow
const labelStep = (slot) => (slot < 26 ? 3 : slot < 36 ? 2 : 1);
const compactHeight = (w, h) => (w < 480 ? Math.round(h * 0.82) : h);
import { formatShort, formatINR } from "../utils/format";

/* ---------- Vertical bar chart (Monthly Spending) ---------- */
export function BarChart({ data, height = 260, color = "#16d97a" }) {
  const [hover, setHover] = useState(null);
  const [ref, W] = useWidth(420);
  const H = compactHeight(W, height), padL = 40, padB = 32, padT = 12, padR = 8;
  const max = Math.max(...data.map((d) => d.value), 1);
  const niceMax = niceCeil(max);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => niceMax * f);
  const innerW = W - padL - padR, innerH = H - padT - padB;
  const slot = innerW / data.length;
  const barW = Math.min(40, slot * 0.6);
  const gid = "bar-" + color.replace("#", "");
  const step = labelStep(slot);

  return (
    <div ref={ref} className="chart-box">
    <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="chart-svg" role="img" aria-label="Bar chart">
      <defs>
        <linearGradient id={gid} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={color} />
          <stop offset="1" stopColor={color} stopOpacity=".35" />
        </linearGradient>
      </defs>
      {ticks.map((t, i) => {
        const y = padT + innerH - (t / niceMax) * innerH;
        return (
          <g key={i}>
            <line x1={padL} x2={W - padR} y1={y} y2={y} className="grid-line" />
            <text x={padL - 10} y={y + 4} textAnchor="end" className="axis-text">{formatShort(t)}</text>
          </g>
        );
      })}
      {data.map((d, i) => {
        const h = (d.value / niceMax) * innerH;
        const x = padL + slot * i + (slot - barW) / 2;
        const y = padT + innerH - h;
        return (
          <g key={d.label} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onClick={() => setHover(hover === i ? null : i)}>
            <rect x={padL + slot * i} y={padT} width={slot} height={innerH} fill="transparent" />
            <rect x={x} y={y} width={barW} height={Math.max(h, 0)} rx="4" fill={`url(#${gid})`}
              opacity={hover === null || hover === i ? 1 : 0.55} />
            {i % step === 0 && <text x={x + barW / 2} y={H - 8} textAnchor="middle" className="axis-text x">{d.label}</text>}
            {hover === i && (
              <g>
                <rect x={Math.min(Math.max(x + barW / 2 - 42, 0), W - 84)} y={Math.max(y - 32, 0)} width="84" height="24" rx="6" className="tip-bg" />
                <text x={Math.min(Math.max(x + barW / 2, 42), W - 42)} y={Math.max(y - 32, 0) + 16} textAnchor="middle" className="tip-text">
                  {formatINR(d.value, 0)}
                </text>
              </g>
            )}
          </g>
        );
      })}
    </svg>
    </div>
  );
}

/* ---------- Grouped bars: income vs expense ---------- */
export function GroupedBarChart({ data, height = 280 }) {
  const [ref, W] = useWidth(640);
  const H = compactHeight(W, height), padL = 44, padB = 32, padT = 12, padR = 8;
  const max = Math.max(...data.flatMap((d) => [d.income, d.expense]), 1);
  const niceMax = niceCeil(max);
  const innerW = W - padL - padR, innerH = H - padT - padB;
  const slot = innerW / data.length;
  const bw = Math.max(3, Math.min(22, slot * 0.32));
  const step = labelStep(slot);
  return (
    <div ref={ref} className="chart-box">
    <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="chart-svg" role="img" aria-label="Income vs expense">
      {[0, 0.25, 0.5, 0.75, 1].map((f, i) => {
        const y = padT + innerH - f * innerH;
        return (
          <g key={i}>
            <line x1={padL} x2={W - padR} y1={y} y2={y} className="grid-line" />
            <text x={padL - 10} y={y + 4} textAnchor="end" className="axis-text">{formatShort(niceMax * f)}</text>
          </g>
        );
      })}
      {data.map((d, i) => {
        const cx = padL + slot * i + slot / 2;
        const hi = (d.income / niceMax) * innerH;
        const he = (d.expense / niceMax) * innerH;
        return (
          <g key={d.label}>
            <rect x={cx - bw - 2} y={padT + innerH - hi} width={bw} height={hi} rx="4" fill="#16d97a">
              <title>{`Income ${formatINR(d.income, 0)}`}</title>
            </rect>
            <rect x={cx + 2} y={padT + innerH - he} width={bw} height={he} rx="4" fill="#ff4d5e">
              <title>{`Expense ${formatINR(d.expense, 0)}`}</title>
            </rect>
            {i % step === 0 && <text x={cx} y={H - 8} textAnchor="middle" className="axis-text x">{d.label}</text>}
          </g>
        );
      })}
    </svg>
    </div>
  );
}

/* ---------- Line / area chart ---------- */
export function LineChart({ data, height = 240, color = "#2f8cff" }) {
  const [ref, W] = useWidth(640);
  const H = compactHeight(W, height), padL = 48, padB = 32, padT = 16, padR = 16;
  const vals = data.map((d) => d.value);
  const min = Math.min(0, ...vals);
  const max = niceCeil(Math.max(...vals, 1));
  const innerW = W - padL - padR, innerH = H - padT - padB;
  const pt = (v, i) => [
    padL + (data.length === 1 ? innerW / 2 : (i / (data.length - 1)) * innerW),
    padT + innerH - ((v - min) / (max - min || 1)) * innerH,
  ];
  const pts = data.map((d, i) => pt(d.value, i));
  const line = pts.map((p, i) => (i ? "L" : "M") + p[0] + " " + p[1]).join(" ");
  const area = line + ` L${pts[pts.length - 1][0]} ${padT + innerH} L${pts[0][0]} ${padT + innerH} Z`;
  const gid = "ln-" + color.replace("#", "");
  const step = labelStep(innerW / Math.max(data.length, 1));
  return (
    <div ref={ref} className="chart-box">
    <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="chart-svg" role="img" aria-label="Line chart">
      <defs>
        <linearGradient id={gid} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity=".35" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      {[0, 0.5, 1].map((f, i) => {
        const v = min + (max - min) * f;
        const y = padT + innerH - f * innerH;
        return (
          <g key={i}>
            <line x1={padL} x2={W - padR} y1={y} y2={y} className="grid-line" />
            <text x={padL - 10} y={y + 4} textAnchor="end" className="axis-text">{formatShort(v)}</text>
          </g>
        );
      })}
      <path d={area} fill={`url(#${gid})`} />
      <path d={line} fill="none" stroke={color} strokeWidth="2.5" />
      {pts.map((p, i) => (
        <g key={i}>
          <circle cx={p[0]} cy={p[1]} r="4" fill="#0f1729" stroke={color} strokeWidth="2">
            <title>{`${data[i].label}: ${formatINR(data[i].value, 0)}`}</title>
          </circle>
          {i % step === 0 && <text x={p[0]} y={H - 8} textAnchor="middle" className="axis-text x">{data[i].label}</text>}
        </g>
      ))}
    </svg>
    </div>
  );
}

/* ---------- Donut chart ---------- */
export function DonutChart({ data, total, label = "Total", size = 190 }) {
  const r = 70, stroke = 26, C = 2 * Math.PI * r;
  const sum = data.reduce((s, d) => s + d.value, 0);
  let offset = 0;
  const gap = data.length > 1 ? 4 : 0;
  return (
    <div className="donut" style={{ width: size, height: size }}>
      <svg viewBox="0 0 200 200" width={size} height={size}>
        <circle cx="100" cy="100" r={r} fill="none" stroke="rgba(255,255,255,.06)" strokeWidth={stroke} />
        {sum > 0 &&
          data.map((d) => {
            const len = (d.value / sum) * C;
            const seg = (
              <circle key={d.name} cx="100" cy="100" r={r} fill="none" stroke={d.color} strokeWidth={stroke}
                strokeDasharray={`${Math.max(len - gap, 0.1)} ${C}`} strokeDashoffset={-offset}
                transform="rotate(-90 100 100)">
                <title>{`${d.name}: ${formatINR(d.value, 0)}`}</title>
              </circle>
            );
            offset += len;
            return seg;
          })}
      </svg>
      <div className="donut-center">
        <strong style={{ fontSize: donutFont(formatINR(total ?? sum, 0), size) }}>{formatINR(total ?? sum, 0)}</strong>
        <span>{label}</span>
      </div>
    </div>
  );
}

// Shrink the centre amount so long numbers stay inside the ring
function donutFont(text, size) {
  const inner = size * 0.55; // usable width inside the ring
  return Math.max(14, Math.min(26, Math.floor(inner / (text.length * 0.6))));
}

/* ---------- Sparkline used in stat cards ---------- */
export function Sparkline({ color }) {
  return (
    <svg className="sparkline" viewBox="0 0 120 50" preserveAspectRatio="none" aria-hidden>
      <defs>
        <linearGradient id={"sp" + color.replace("#", "")} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity=".45" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d="M0 48 C20 46 30 44 45 40 S65 18 80 16 S100 30 120 20 V50 H0Z" fill={`url(#sp${color.replace("#", "")})`} />
      <path d="M0 48 C20 46 30 44 45 40 S65 18 80 16 S100 30 120 20" fill="none" stroke={color} strokeWidth="2" />
    </svg>
  );
}

function niceCeil(v) {
  if (v <= 0) return 1;
  const exp = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / exp;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 4 ? 4 : n <= 5 ? 5 : 10;
  return step * exp;
}
