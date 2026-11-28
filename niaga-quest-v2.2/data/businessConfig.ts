export interface BusinessOpportunity {
  id: string;
  plotId: number;
  name: string;
  category: string;
  description: string;
  purchasePrice: number;
  netIncomePerRound: number;
}

/**
 * Balanced starter economy for the six Business Opportunity plots.
 * Income is net operating profit after routine operating costs.
 */
export const BUSINESS_OPPORTUNITIES: BusinessOpportunity[] = [
  {
    id: "cafe-venture",
    plotId: 16,
    name: "Café Venture",
    category: "Food & Beverage",
    description: "A neighbourhood café with recurring beverage and food sales.",
    purchasePrice: 600,
    netIncomePerRound: 120,
  },
  {
    id: "online-retail",
    plotId: 17,
    name: "Online Retail",
    category: "E-commerce",
    description: "An online store serving customers through digital channels.",
    purchasePrice: 500,
    netIncomePerRound: 105,
  },
  {
    id: "food-franchise",
    plotId: 19,
    name: "Food Franchise",
    category: "Franchise",
    description: "An established food concept with higher setup costs and sales potential.",
    purchasePrice: 900,
    netIncomePerRound: 180,
  },
  {
    id: "delivery-service",
    plotId: 23,
    name: "Delivery Service",
    category: "Logistics",
    description: "A local delivery operation supporting shops and individual customers.",
    purchasePrice: 700,
    netIncomePerRound: 145,
  },
  {
    id: "fashion-boutique",
    plotId: 27,
    name: "Fashion Boutique",
    category: "Retail",
    description: "A small fashion retailer with seasonal product demand.",
    purchasePrice: 650,
    netIncomePerRound: 130,
  },
  {
    id: "bakery-venture",
    plotId: 29,
    name: "Bakery Venture",
    category: "Food & Beverage",
    description: "A neighbourhood bakery selling fresh daily products.",
    purchasePrice: 550,
    netIncomePerRound: 115,
  },
];

export const BUSINESS_NPC_MINIMUM_CASH_RESERVE = 200;
