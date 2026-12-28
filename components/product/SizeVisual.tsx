"use client";

import { useId, useState } from "react";
import type { Locale } from "@/lib/i18n-config";
import {
  CHECKED_LINEAR_CM,
  linearCm,
  type SizeSpec,
} from "@/lib/product/size-specs";
import { fitsCabin } from "@/lib/guides/cabin-fit";
import { cn } from "@/lib/utils";

/**
 * Suitcase sizes drawn to scale in cm (owner, 2026-12-28: shoppers always ask
 * for the dimensions, and a table alone doesn't show how big a case is).
 *
 * Top: every size side by side, true to scale, against a cm ruler. Below: the
 * picked size as a 3-D case with its height, width and depth marked, plus
 * kilos, trip length and whether it is cabin size.
 *
 * A client component for the picking only: it renders on the server with the
 * first size picked, so all the numbers are in the HTML. Numbers come from
 * lib/product/size-specs.ts, the one size table.
 */

/** General cabin reference (IATA guideline), not any airline's rule. */
const CABIN_REF = { dims: [56, 45, 25] as const };
const RULER_MAX = 90; // cm: above the tallest case (32" ≈ 85 cm)
const WHEEL = 4; // cm of the height that is wheels

const t = (isAr: boolean, ar: string, en: string) => (isAr ? ar : en);

export function SizeVisual({
  sizes,
  locale,
  initialInches,
  heading = true,
}: {
  /** Ascending. */
  sizes: readonly SizeSpec[];
  locale: Locale;
  /** Picked first, e.g. the size of the variant in the URL. */
  initialInches?: number | null;
  heading?: boolean;
}) {
  const isAr = locale === "ar";
  const first = sizes.find((s) => s.inches === initialInches) ?? sizes[Math.floor((sizes.length - 1) / 2)];
  const [picked, setPicked] = useState<number>(first?.inches ?? 0);
  const headingId = useId();
  if (sizes.length === 0) return null;
  const sel = sizes.find((s) => s.inches === picked) ?? sizes[0];

  return (
    <section
      aria-labelledby={heading ? headingId : undefined}
      className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 sm:p-6"
    >
      {heading && (
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h3 id={headingId} className="font-display text-xl">
            {t(isAr, "قارن المقاسات بالسنتي", "Compare the sizes in cm")}
          </h3>
          <p className="text-xs text-[var(--color-text-secondary)]">
            {t(isAr, "مرسومة بنفس النسبة الحقيقية", "Drawn to scale")}
          </p>
        </div>
      )}

      <Lineup sizes={sizes} picked={sel.inches} onPick={setPicked} isAr={isAr} />

      <div
        role="radiogroup"
        aria-label={t(isAr, "اختار المقاس", "Pick a size")}
        className="mt-3 flex flex-wrap gap-2"
      >
        {sizes.map((s) => {
          const on = s.inches === sel.inches;
          return (
            <button
              key={s.inches}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setPicked(s.inches)}
              className={cn(
                "min-h-10 rounded-full border px-4 text-sm font-semibold transition",
                on
                  ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-white"
                  : "border-[var(--color-border-dark)] bg-[var(--color-bg)] text-[var(--color-text)] hover:border-[var(--color-accent-dark)]",
              )}
            >
              {isAr ? `${s.inches} بوصة` : `${s.inches}"`}
            </button>
          );
        })}
      </div>

      <Detail s={sel} sizes={sizes} isAr={isAr} />
    </section>
  );
}

// ── All sizes side by side, to scale ──────────────────────────────────────

function Lineup({
  sizes,
  picked,
  onPick,
  isAr,
}: {
  sizes: readonly SizeSpec[];
  picked: number;
  onPick: (inches: number) => void;
  isAr: boolean;
}) {
  // Units are cm, and every size fits the width (no sideways scrolling), so
  // the text is sized from the drawing's width: about 11px on a phone, the
  // same share of a wider screen (the drawing is capped at max-w-lg).
  const GAP = 9;
  const bodiesW = sizes.reduce((a, s) => a + s.widthCm, 0) + GAP * (sizes.length - 1);
  const u = (bodiesW + 30) / 330; // cm per css px at a ~330px wide drawing
  const fsInch = 11.5 * u, fsName = 9.5 * u, fsTop = 10 * u, fsRuler = 9 * u;
  const RULER = fsRuler * 2.6;
  const TOP = fsTop * 1.6 + 3;
  const BOTTOM = fsInch * 1.35 + fsName * 1.45 + 2;
  const W = RULER + 4 + bodiesW + 2;
  const H = TOP + RULER_MAX + BOTTOM;
  const base = TOP + RULER_MAX; // y of the floor

  // Left-to-right positions; mirrored for Arabic so the smallest case and the
  // ruler come first in reading order.
  let x = RULER + 4;
  const placed = sizes.map((s) => {
    const p = { s, x };
    x += s.widthCm + GAP;
    return p;
  });
  const mirror = (px: number, w = 0) => (isAr ? W - px - w : px);
  const rulerX = mirror(RULER - 2);

  const summary = sizes
    .map((s) => (isAr ? `${s.inches} بوصة: ${s.heightCm} سم ارتفاع` : `${s.inches}": ${s.heightCm} cm tall`))
    .join(isAr ? "، " : ", ");

  return (
    <div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={summary}
        className="mx-auto block h-auto w-full max-w-lg"
        // Positions are mirrored by hand for Arabic; an inherited rtl would
        // flip every textAnchor on top of that.
        direction="ltr"
      >
        {/* cm grid + ruler */}
        {Array.from({ length: RULER_MAX / 10 + 1 }, (_, i) => i * 10).map((cm) => {
          const y = base - cm;
          return (
            <g key={cm}>
              <line
                x1={isAr ? 2 : RULER}
                x2={isAr ? W - RULER : W - 2}
                y1={y}
                y2={y}
                style={{ stroke: "var(--color-border-dark)", strokeWidth: cm === 0 ? 0.6 : 0.25 }}
                strokeDasharray={cm === 0 ? undefined : "1.5 1.5"}
              />
              {cm % 20 === 0 && (
                <text
                  x={rulerX}
                  y={y + fsRuler * 0.35}
                  textAnchor={isAr ? "start" : "end"}
                  style={{ fill: "var(--color-text-secondary)", fontSize: fsRuler }}
                >
                  {cm}
                </text>
              )}
            </g>
          );
        })}
        <text
          x={rulerX}
          y={base - RULER_MAX - fsRuler * 0.9}
          textAnchor={isAr ? "start" : "end"}
          style={{ fill: "var(--color-text-secondary)", fontSize: fsRuler }}
        >
          {isAr ? "سم" : "cm"}
        </text>

        {placed.map(({ s, x: px }) => {
          const on = s.inches === picked;
          const left = mirror(px, s.widthCm);
          return (
            <g
              key={s.inches}
              onClick={() => onPick(s.inches)}
              style={{ cursor: "pointer" }}
              aria-hidden
            >
              {/* generous hit area */}
              <rect x={left - GAP / 2} y={0} width={s.widthCm + GAP} height={H} fill="transparent" />
              <CaseFront x={left} floor={base} w={s.widthCm} h={s.heightCm} on={on} />
              <text
                x={left + s.widthCm / 2}
                y={base - s.heightCm - 4}
                textAnchor="middle"
                style={{
                  fill: on ? "var(--color-primary)" : "var(--color-text-secondary)",
                  fontSize: fsTop,
                  fontWeight: on ? 700 : 500,
                }}
              >
                {s.heightCm}
              </text>
              <text
                x={left + s.widthCm / 2}
                y={base + fsInch * 1.15}
                textAnchor="middle"
                style={{ fill: on ? "var(--color-primary)" : "var(--color-text)", fontSize: fsInch, fontWeight: 700 }}
              >
                {isAr ? `${s.inches}″` : `${s.inches}"`}
              </text>
              <text
                x={left + s.widthCm / 2}
                y={base + fsInch * 1.15 + fsName * 1.3}
                textAnchor="middle"
                style={{ fill: "var(--color-text-secondary)", fontSize: fsName }}
              >
                {isAr ? s.nameAr : s.nameEn}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/** A hard-shell case seen from the front: body, ribs, carry handle, wheels. */
function CaseFront({ x, floor, w, h, on }: { x: number; floor: number; w: number; h: number; on: boolean }) {
  const bodyH = h - WHEEL;
  const top = floor - h;
  const fill = on ? "var(--color-primary)" : "var(--color-bg)";
  const line = on ? "var(--color-primary)" : "var(--color-border-dark)";
  const rib = on ? "rgba(255,255,255,0.28)" : "var(--color-border-dark)";
  return (
    <g style={{ transition: "opacity 200ms" }}>
      {/* carry handle */}
      <rect x={x + w * 0.32} y={top - 2.6} width={w * 0.36} height={3.4} rx={1.6} style={{ fill: "none", stroke: line, strokeWidth: 0.9 }} />
      {/* body */}
      <rect x={x} y={top} width={w} height={bodyH} rx={Math.min(5, w * 0.12)} style={{ fill, stroke: line, strokeWidth: 0.8, transition: "fill 200ms" }} />
      {[0.3, 0.5, 0.7].map((f) => (
        <line key={f} x1={x + w * f} x2={x + w * f} y1={top + 3} y2={top + bodyH - 3} style={{ stroke: rib, strokeWidth: 0.6 }} />
      ))}
      {/* wheels */}
      {[x + 3.2, x + w - 3.2].map((cx) => (
        <circle key={cx} cx={cx} cy={floor - WHEEL / 2} r={WHEEL / 2} style={{ fill: on ? "var(--color-accent)" : "var(--color-text-secondary)" }} />
      ))}
    </g>
  );
}

// ── The picked size, in 3-D with its three measurements ──────────────────

function Detail({ s, sizes, isAr }: { s: SizeSpec; sizes: readonly SizeSpec[]; isAr: boolean }) {
  const cabin = fitsCabin([s.heightCm, s.widthCm, s.depthCm], CABIN_REF);
  const linear = linearCm(s);
  const oversize = linear > CHECKED_LINEAR_CM;

  return (
    <div className="mt-5 grid items-center gap-5 sm:grid-cols-[minmax(0,15rem)_1fr]">
      <Case3D s={s} sizes={sizes} isAr={isAr} />
      <div aria-live="polite">
        <p className="font-display text-2xl text-[var(--color-text)]">
          {isAr ? `شنطة ${s.inches} بوصة` : `${s.inches}-inch suitcase`}
          <span className="ms-2 align-middle text-sm font-normal text-[var(--color-text-secondary)]">
            {isAr ? s.nameAr : s.nameEn}
          </span>
        </p>
        <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
          {[
            { k: t(isAr, "الارتفاع", "Height"), v: s.heightCm },
            { k: t(isAr, "العرض", "Width"), v: s.widthCm },
            { k: t(isAr, "العمق", "Depth"), v: s.depthCm },
          ].map((d) => (
            <div key={d.k} className="rounded-xl bg-[var(--color-bg)] px-2 py-2.5 ring-1 ring-[var(--color-border)]">
              <dt className="text-xs text-[var(--color-text-secondary)]">{d.k}</dt>
              <dd className="mt-0.5 text-lg font-bold text-[var(--color-text)]">
                {d.v} <span className="text-xs font-normal text-[var(--color-text-secondary)]">{t(isAr, "سم", "cm")}</span>
              </dd>
            </div>
          ))}
        </dl>
        <ul className="mt-3 space-y-1.5 text-sm text-[var(--color-text)]">
          <li>
            {isAr ? `بتشيل لحد ${s.maxKg} كيلو تقريبًا` : `Packs up to about ${s.maxKg} kg`}
            <span className="text-[var(--color-text-secondary)]">
              {isAr ? ` · تكفي ${s.tripAr}` : ` · good for ${s.tripEn}`}
            </span>
          </li>
          <li className={cn(cabin ? "text-[var(--color-success)]" : oversize ? "text-[var(--color-warning)]" : "text-[var(--color-text-secondary)]")}>
            {cabin
              ? t(isAr, "مقاس كابينة: في حدود 56 × 45 × 25 سم (راجع شركة الطيران)", "Cabin size: within 56 × 45 × 25 cm (check your airline)")
              : oversize
                ? isAr
                  ? `مجموع أبعادها ${linear} سم، أكبر من حد الـ ${CHECKED_LINEAR_CM} سم المعتاد للعفش، فراجع شركتك`
                  : `Adds up to ${linear} cm, over the usual ${CHECKED_LINEAR_CM} cm checked-bag limit: check your airline`
                : t(isAr, "بتتشحن مع العفش في الطيارة", "Goes in the hold as checked luggage")}
          </li>
        </ul>
        <p className="mt-2 text-xs text-[var(--color-text-secondary)]">
          {t(isAr, "الارتفاع شامل العجل، والأرقام تقريبية (±2 سم حسب الموديل).", "Height includes the wheels; figures are approximate (±2 cm by model).")}
        </p>
      </div>
    </div>
  );
}

/**
 * Oblique 3-D case. One scale for every size in the list, so switching sizes
 * makes the drawing grow or shrink as the real case would.
 */
function Case3D({ s, sizes, isAr }: { s: SizeSpec; sizes: readonly SizeSpec[]; isAr: boolean }) {
  const VW = 240, VH = 215, PAD = 36, PAD_TOP = 14;
  const DX = 0.55, DY = 0.32; // depth recedes up and to the side
  const fit = (z: SizeSpec) =>
    Math.min((VW - PAD * 2) / (z.widthCm + z.depthCm * DX), (VH - PAD - PAD_TOP) / (z.heightCm + z.depthCm * DY));
  const k = Math.min(...sizes.map(fit));
  const w = s.widthCm * k, h = s.heightCm * k, d = s.depthCm * k;
  const ox = d * DX * (isAr ? -1 : 1), oy = -d * DY;
  // Front face bottom-left corner, centred in the box.
  const fx = (VW - w - Math.abs(ox)) / 2 + (isAr ? Math.abs(ox) : 0);
  const fy = VH - PAD + 2;
  const front = { x: fx, y: fy - h, w, h };
  const side = isAr
    ? `${fx},${fy - h} ${fx + ox},${fy - h + oy} ${fx + ox},${fy + oy} ${fx},${fy}`
    : `${fx + w},${fy - h} ${fx + w + ox},${fy - h + oy} ${fx + w + ox},${fy + oy} ${fx + w},${fy}`;
  const topFace = `${fx},${fy - h} ${fx + w},${fy - h} ${fx + w + ox},${fy - h + oy} ${fx + ox},${fy - h + oy}`;
  const cm = t(isAr, "سم", "cm");
  const label = { fill: "var(--color-text)", fontSize: 12, fontWeight: 700 } as const;
  const arrow = { stroke: "var(--color-accent-dark)", strokeWidth: 1.4 } as const;
  const id = `ah-${s.inches}`;

  // Height arrow on the outer side of the front face; width under it; depth along the floor edge.
  const hx = isAr ? fx + w + 12 : fx - 12;
  const depthStart = isAr ? { x: fx, y: fy } : { x: fx + w, y: fy };

  return (
    <svg viewBox={`0 0 ${VW} ${VH}`} className="mx-auto block h-auto w-full max-w-[15rem]" role="img" direction="ltr"
      aria-label={isAr ? `${s.heightCm} سم ارتفاع، ${s.widthCm} سم عرض، ${s.depthCm} سم عمق` : `${s.heightCm} cm high, ${s.widthCm} cm wide, ${s.depthCm} cm deep`}>
      <defs>
        <marker id={id} viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
          <path d="M0,0 L10,5 L0,10 z" style={{ fill: "var(--color-accent-dark)" }} />
        </marker>
      </defs>
      <polygon points={topFace} style={{ fill: "var(--color-primary-light)", stroke: "var(--color-primary)", strokeWidth: 1, transition: "all 250ms" }} />
      <polygon points={side} style={{ fill: "var(--color-primary)", opacity: 0.85, stroke: "var(--color-primary)", strokeWidth: 1 }} />
      <rect x={front.x} y={front.y} width={front.w} height={front.h} rx={6} style={{ fill: "var(--color-primary)", stroke: "var(--color-primary)", strokeWidth: 1 }} />
      {[0.3, 0.5, 0.7].map((f) => (
        <line key={f} x1={fx + w * f} x2={fx + w * f} y1={front.y + 8} y2={fy - 10} style={{ stroke: "rgba(255,255,255,0.25)", strokeWidth: 1.2 }} />
      ))}
      <rect x={fx + w * 0.34} y={front.y - 6} width={w * 0.32} height={7} rx={3.5} style={{ fill: "none", stroke: "var(--color-primary)", strokeWidth: 2 }} />

      {/* height */}
      <line x1={hx} x2={hx} y1={front.y} y2={fy} style={arrow} markerStart={`url(#${id})`} markerEnd={`url(#${id})`} />
      <text x={hx + (isAr ? 5 : -5)} y={front.y + h / 2 + 4} textAnchor={isAr ? "start" : "end"} style={label}>
        {s.heightCm}
      </text>
      {/* width */}
      <line x1={fx} x2={fx + w} y1={fy + 12} y2={fy + 12} style={arrow} markerStart={`url(#${id})`} markerEnd={`url(#${id})`} />
      {/* centred, so an rtl run here only orders "43 سم" the Arabic way */}
      <text x={fx + w / 2} y={fy + 26} textAnchor="middle" direction={isAr ? "rtl" : "ltr"} style={label}>
        {s.widthCm} {cm}
      </text>
      {/* depth */}
      <line
        x1={depthStart.x + (isAr ? -8 : 8)}
        y1={depthStart.y + 4}
        x2={depthStart.x + ox + (isAr ? -8 : 8)}
        y2={depthStart.y + oy + 4}
        style={arrow}
        markerStart={`url(#${id})`}
        markerEnd={`url(#${id})`}
      />
      <text
        x={depthStart.x + ox / 2 + (isAr ? -14 : 14)}
        y={depthStart.y + oy / 2 + 12}
        textAnchor={isAr ? "end" : "start"}
        style={label}
      >
        {s.depthCm}
      </text>
    </svg>
  );
}
