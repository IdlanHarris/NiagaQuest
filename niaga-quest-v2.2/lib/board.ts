import type { PlotType } from "@/types/game";

export interface BoardPlot {
  id: number;
  type: PlotType;
  title: string;
  description: string;
  scenarioId?: string;
  effect?: {
    movement?: number;
    money?: number;
    score?: number;
  };
}

export const BOARD_START_POSITION = 0;
export const BOARD_FINISH_POSITION = 36;
export const TOTAL_BOARD_SPACES = 35;

/**
 * v2.2.3 board allocation:
 * 13 Scenario, 8 Investment, 6 Business Opportunity,
 * 4 Reward and 4 Penalty plots.
 *
 * Business Opportunity entries connect to data/businessConfig.ts for
 * purchase prices, ownership and net income per completed round.
 */
export const boardPlots: BoardPlot[] = [
  {
    id: 1,
    type: "investment",
    title: "Investment Market",
    description: "Visit the investment market to purchase shares in the company assigned to this plot.",
  },
  {
    id: 2,
    type: "scenario",
    title: "Increasing Supplier Costs",
    description: "Your supplier increases raw material prices.",
    scenarioId: "scenario-01",
  },
  {
    id: 3,
    type: "investment",
    title: "Investment Market",
    description: "Visit the investment market to purchase shares in the company assigned to this plot.",
  },
  {
    id: 4,
    type: "scenario",
    title: "Unexpected Cash Flow Shortfall",
    description: "Several customers delay payments, leaving your business short of cash for upcoming expenses.",
    scenarioId: "scenario-12",
  },
  {
    id: 5,
    type: "scenario",
    title: "Declining Sales",
    description: "Your business experiences declining sales.",
    scenarioId: "scenario-02",
  },
  {
    id: 6,
    type: "penalty",
    title: "Legal Compliance",
    description: "Your business faces a compliance penalty.",
    effect: { money: -200, score: -5 },
  },
  {
    id: 7,
    type: "investment",
    title: "Investment Market",
    description: "Visit the investment market to purchase shares in the company assigned to this plot.",
  },
  {
    id: 8,
    type: "reward",
    title: "Sponsorship Deal",
    description: "You secure a business sponsorship.",
    effect: { money: 300, score: 5 },
  },
  {
    id: 9,
    type: "scenario",
    title: "Customer Complaints",
    description: "Customers complain about your product quality.",
    scenarioId: "scenario-03",
  },
  {
    id: 10,
    type: "scenario",
    title: "Digital Transformation Challenge",
    description: "Your competitors adopt digital tools while your business still relies on manual processes.",
    scenarioId: "scenario-13",
  },
  {
    id: 11,
    type: "penalty",
    title: "Business Misconduct",
    description: "Your business faces a misconduct penalty.",
    effect: { money: -300, score: -5 },
  },
  {
    id: 12,
    type: "scenario",
    title: "Business Competition",
    description: "A competitor enters your market.",
    scenarioId: "scenario-04",
  },
  {
    id: 13,
    type: "investment",
    title: "Investment Market",
    description: "Visit the investment market to purchase shares in the company assigned to this plot.",
  },
  {
    id: 14,
    type: "reward",
    title: "Collaboration",
    description: "You secure a strategic business partnership.",
    effect: { money: 400, score: 10 },
  },
  {
    id: 15,
    type: "scenario",
    title: "Limited Business Capital",
    description: "Your business has limited funds for expansion.",
    scenarioId: "scenario-05",
  },
  {
    id: 16,
    type: "business",
    title: "Café Venture",
    description: "Purchase a café business and earn recurring net income after each completed round.",
  },
  {
    id: 17,
    type: "business",
    title: "Online Retail",
    description: "Purchase an online retail business and earn recurring net income after each completed round.",
  },
  {
    id: 18,
    type: "scenario",
    title: "Supply Chain Disruption",
    description: "Your business experiences supply disruptions.",
    scenarioId: "scenario-06",
  },
  {
    id: 19,
    type: "business",
    title: "Food Franchise",
    description: "Purchase a food franchise and earn recurring net income after each completed round.",
  },
  {
    id: 20,
    type: "investment",
    title: "Investment Market",
    description: "Visit the investment market to purchase shares in the company assigned to this plot.",
  },
  {
    id: 21,
    type: "scenario",
    title: "Viral Marketing",
    description: "Your product suddenly becomes popular online.",
    scenarioId: "scenario-07",
  },
  {
    id: 22,
    type: "penalty",
    title: "Product Recall",
    description: "Your business must address a product quality issue.",
    effect: { money: -300, score: -5 },
  },
  {
    id: 23,
    type: "business",
    title: "Delivery Service",
    description: "Purchase a delivery service and earn recurring net income after each completed round.",
  },
  {
    id: 24,
    type: "reward",
    title: "CSR Partnership",
    description: "You secure a corporate social responsibility partnership.",
    effect: { money: 400, score: 10 },
  },
  {
    id: 25,
    type: "scenario",
    title: "Natural Disaster",
    description: "A natural disaster affects your business operations.",
    scenarioId: "scenario-08",
  },
  {
    id: 26,
    type: "investment",
    title: "Investment Market",
    description: "Visit the investment market to purchase shares in the company assigned to this plot.",
  },
  {
    id: 27,
    type: "business",
    title: "Fashion Boutique",
    description: "Purchase a fashion boutique and earn recurring net income after each completed round.",
  },
  {
    id: 28,
    type: "scenario",
    title: "Halal Certification",
    description: "Your business needs to address certification requirements.",
    scenarioId: "scenario-09",
  },
  {
    id: 29,
    type: "business",
    title: "Bakery Venture",
    description: "Purchase a bakery business and earn recurring net income after each completed round.",
  },
  {
    id: 30,
    type: "investment",
    title: "Investment Market",
    description: "Visit the investment market to purchase shares in the company assigned to this plot.",
  },
  {
    id: 31,
    type: "scenario",
    title: "Sustainable Production",
    description: "Your business must reduce production waste.",
    scenarioId: "scenario-10",
  },
  {
    id: 32,
    type: "penalty",
    title: "Contract Dispute",
    description: "Your business faces a contractual disagreement.",
    effect: { money: -250, score: -5 },
  },
  {
    id: 33,
    type: "investment",
    title: "Investment Market",
    description: "Visit the investment market to purchase shares in the company assigned to this plot.",
  },
  {
    id: 34,
    type: "reward",
    title: "Expansion Opportunity",
    description: "Your business receives an expansion opportunity.",
    effect: { money: 500, score: 10 },
  },
  {
    id: 35,
    type: "scenario",
    title: "Business Sustainability",
    description: "Your business must balance profitability and sustainability.",
    scenarioId: "scenario-11",
  },
];
