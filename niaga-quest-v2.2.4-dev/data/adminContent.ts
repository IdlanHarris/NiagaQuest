import { boardPlots, type BoardPlot } from "@/lib/board";
import { scenarios } from "@/lib/scenarios";
import type { Scenario } from "@/types/game";

export const ADMIN_CONTENT_KEY = "niagaquest-content-config";
export type EditableGameContent = { plots: BoardPlot[]; scenarios: Scenario[] };

export function getDefaultEditableContent(): EditableGameContent {
  return {
    plots: boardPlots.map((plot) => ({ ...plot, effect: plot.effect ? { ...plot.effect } : undefined })),
    scenarios: scenarios.map((scenario) => ({ ...scenario })),
  };
}

export function loadEditableContent(): EditableGameContent {
  if (typeof window === "undefined") return getDefaultEditableContent();
  try {
    const raw = window.localStorage.getItem(ADMIN_CONTENT_KEY);
    if (!raw) return getDefaultEditableContent();
    const parsed = JSON.parse(raw) as EditableGameContent;
    if (!Array.isArray(parsed.plots) || !Array.isArray(parsed.scenarios)) return getDefaultEditableContent();
    return {
      plots: parsed.plots.length === boardPlots.length ? parsed.plots : getDefaultEditableContent().plots,
      scenarios: parsed.scenarios.length >= parsed.plots.filter((plot) => plot.type === "scenario").length ? parsed.scenarios : getDefaultEditableContent().scenarios,
    };
  } catch {
    return getDefaultEditableContent();
  }
}
