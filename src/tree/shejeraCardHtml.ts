import * as f3 from "family-chart";
import type { TreeDatum } from "family-chart";
import { BIRTH_SYMBOL, DEATH_SYMBOL } from "../lib/birthDate";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function field(d: TreeDatum, key: string): string {
  return String(d.data.data[key] ?? "").trim();
}

function birthPlaceOf(d: TreeDatum): string {
  return field(d, "birthPlace") || field(d, "birth place");
}

/** Photo left, wrapping given+surname, * / † dates, birth place. */
export function shejeraCardInnerHtml(d: TreeDatum): string {
  const first = field(d, "first name");
  const last = field(d, "last name");
  const name = [first, last].filter(Boolean).join(" ") || "—";
  const birthday = field(d, "birthday");
  const death = field(d, "death");
  const place = birthPlaceOf(d);

  const dates = [
    birthday
      ? `<span class="shejera-card__date shejera-card__date--birth"><span class="life-dates__symbol" aria-hidden>${BIRTH_SYMBOL}</span>${escapeHtml(birthday)}</span>`
      : "",
    death
      ? `<span class="shejera-card__date shejera-card__date--death"><span class="life-dates__symbol" aria-hidden>${DEATH_SYMBOL}</span>${escapeHtml(death)}</span>`
      : "",
  ]
    .filter(Boolean)
    .join("");

  return `
    <div class="card-inner card-image-rect shejera-card">
      <div class="person-icon">${f3.icons.personSvgIcon()}</div>
      <div class="shejera-card__body">
        <div class="shejera-card__name">${escapeHtml(name)}</div>
        ${dates ? `<div class="shejera-card__dates">${dates}</div>` : ""}
        ${place ? `<div class="shejera-card__place">${escapeHtml(place)}</div>` : ""}
      </div>
    </div>
  `;
}
