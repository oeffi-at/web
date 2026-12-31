<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<script lang="ts">
  import type { HTMLButtonAttributes, HTMLAttributes, HTMLAnchorAttributes } from "svelte/elements";
  import { lineColor as getColor, lineTextColor } from "#lib/lineColor.js";

  interface Props extends HTMLButtonAttributes {
    line: string;
    size?: "sm" | "md" | "lg" | "xl";
    active?: boolean;
    /** Überschreibt die eingebaute Farb-Rate-Tabelle für einen Sonderfall — im Regelfall unnötig, da die Tabelle (siehe #lib/lineColor) bereits alle Wiener-Linien-Farben real abbildet. NICHT mit oeffi-apis `route.line.color` befüllen (das ist ein Mode-Default-Wert, keine echte Pro-Linien-Farbe — siehe PR5.1 §H). */
    color?: string | null;
    /** Wenn gesetzt, wird ein <button> gerendert (interaktiv). Sonst ein passiver <span>. Exklusiv zu `href`. */
    onclick?: HTMLButtonAttributes["onclick"];
    /** Wenn gesetzt, wird ein echter, crawlbarer <a href>-Link gerendert statt Button/Span (PR6: Linien-Badges als Crosslinks zu /linie/{slug}). Exklusiv zu `onclick`. */
    href?: string;
    /** Platz rechts für ein überlappendes Zeichen (Nachtlinien-Mond), damit es die Schrift nicht verdeckt. */
    marker?: boolean;
  }

  let { line, size = "md", active = true, color, onclick, href, marker = false, ...rest }: Props = $props();

  const sizeClasses = {
    sm: "h-[22px] min-w-[26px] text-xs    rounded-[3px]",
    md: "h-7      min-w-8      text-xs    rounded-[4px]",
    lg: "h-9      min-w-9      text-sm    rounded-[5px]",
    // Nur der Linienseiten-Kopfbereich (PR5.1-Nachtrag, Concept-Grafik) —
    // deutlich größerer quadratischer Badge als der bisherige Header-Einsatz.
    xl: "h-14     min-w-14     text-lg    rounded-lg",
  };

  // Plain var(...), nicht hsl(var(...)) — die Tokens in layout.css sind
  // fertige Hex-Farben, kein HSL-Kanaltriplet; hsl() darum gewickelt ist
  // ungültiges CSS und rendert unsichtbar (transparent). Bug gefunden bei
  // der PR5.1-Arbeit an #lib/lineColor.
  // Abgewählt: grau mit feinem Rand, ohne Deckkraft. Schrift mindestens 4,5:1,
  // Rand mindestens 3:1: im dunklen Theme unterscheidet vor allem er
  // abgewählte von gewählten Buslinien (Dunkelblau auf Dunkelgrau).
  const bg = $derived(active ? (color ?? getColor(line)) : "var(--muted)");
  const fg = $derived(active ? (color ? "#ffffff" : lineTextColor(line)) : "var(--muted-foreground)");
  const markerPad = { sm: "pr-3", md: "pr-3.5", lg: "pr-4", xl: "pr-5" };
  const classes = $derived(
    `inline-flex items-center justify-center px-1.5 ${marker ? markerPad[size] : ""} font-bold leading-none ${sizeClasses[size]}`
  );
</script>

{#if href}
  <a
    {href}
    class={classes}
    style:background-color={bg}
    style:color={fg}
    style:box-shadow={active ? undefined : "inset 0 0 0 1px var(--control-border)"}
    {...rest as HTMLAnchorAttributes}
  >
    {line}
  </a>
{:else if onclick}
  <button
    type="button"
    class={classes}
    style:background-color={bg}
    style:color={fg}
    style:box-shadow={active ? undefined : "inset 0 0 0 1px var(--control-border)"}
    {onclick}
    {...rest as HTMLButtonAttributes}
  >
    {line}
  </button>
{:else}
  <span
    class={classes}
    style:background-color={bg}
    style:color={fg}
    style:box-shadow={active ? undefined : "inset 0 0 0 1px var(--control-border)"}
    {...rest as HTMLAttributes<HTMLSpanElement>}
  >
    {line}
  </span>
{/if}
