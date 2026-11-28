import type { Scenario } from "@/types/game";
import { scenarios } from "@/lib/scenarios";
import { boardPlots, type BoardPlot } from "@/lib/board";

/**
 * Build a fresh board scenario assignment for one game.
 *
 * Every scenario plot receives one unique scenario. The plot positions and
 * non-scenario plot definitions stay unchanged. Pass a random function in
 * tests to make the shuffle deterministic.
 */
export function createScenarioBoard(
  random: () => number = Math.random,
  sourcePlots: BoardPlot[] = boardPlots,
  sourceScenarios: Scenario[] = scenarios
): BoardPlot[] {
  const scenarioPlotCount = sourcePlots.filter(
    (plot) => plot.type === "scenario"
  ).length;

  if (sourceScenarios.length < scenarioPlotCount) {
    throw new Error(
      `Not enough scenarios: ${scenarioPlotCount} required, ${sourceScenarios.length} available.`
    );
  }

  const shuffledScenarios: Scenario[] = [...sourceScenarios];

  for (let index = shuffledScenarios.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [shuffledScenarios[index], shuffledScenarios[swapIndex]] = [
      shuffledScenarios[swapIndex],
      shuffledScenarios[index],
    ];
  }

  let scenarioIndex = 0;

  return sourcePlots.map((plot) => {
    if (plot.type !== "scenario") {
      return { ...plot };
    }

    const scenario = shuffledScenarios[scenarioIndex];
    scenarioIndex += 1;

    return {
      ...plot,
      title: scenario.title,
      description: scenario.description,
      scenarioId: scenario.id,
    };
  });
}
