/**
 * Seed company identities for the NiagaQuest investment feature prototype.
 * Visual colours are application palette choices, not official brand colours.
 * This file intentionally contains no share prices, returns or dividend claims.
 */
export interface MalaysianCompany {
  id: string;
  name: string;
  shortName: string;
  monogram: string;
  industry: string;
  description: string;
  visualColor: string;
  visualTextColor: string;
}

export const malaysianCompanies: MalaysianCompany[] = [
  {
    id: "maybank",
    name: "Malayan Banking Berhad",
    shortName: "Maybank",
    monogram: "M",
    industry: "Banking and financial services",
    description: "A Malaysian banking and financial services group.",
    visualColor: "#F4C542",
    visualTextColor: "#292D62",
  },
  {
    id: "cimb",
    name: "CIMB Group Holdings Berhad",
    shortName: "CIMB",
    monogram: "C",
    industry: "Banking and financial services",
    description: "A Malaysian banking group serving retail and business customers.",
    visualColor: "#D84B55",
    visualTextColor: "#FFFFFF",
  },
  {
    id: "public-bank",
    name: "Public Bank Berhad",
    shortName: "Public Bank",
    monogram: "PB",
    industry: "Banking and financial services",
    description: "A Malaysian bank providing consumer and commercial banking services.",
    visualColor: "#D94A4A",
    visualTextColor: "#FFFFFF",
  },
  {
    id: "tnb",
    name: "Tenaga Nasional Berhad",
    shortName: "TNB",
    monogram: "TNB",
    industry: "Energy and utilities",
    description: "Malaysia's electricity utility company.",
    visualColor: "#315B9A",
    visualTextColor: "#FFFFFF",
  },
  {
    id: "tm",
    name: "Telekom Malaysia Berhad",
    shortName: "Telekom Malaysia",
    monogram: "TM",
    industry: "Telecommunications",
    description: "A Malaysian telecommunications and connectivity provider.",
    visualColor: "#D94C91",
    visualTextColor: "#FFFFFF",
  },
  {
    id: "airasia",
    name: "AirAsia",
    shortName: "AirAsia",
    monogram: "A",
    industry: "Aviation and travel services",
    description: "A Malaysian low-cost airline brand.",
    visualColor: "#D92D36",
    visualTextColor: "#FFFFFF",
  },
  {
    id: "mrdiy",
    name: "MR D.I.Y. Group (M) Berhad",
    shortName: "MR D.I.Y.",
    monogram: "DIY",
    industry: "Retail",
    description: "A Malaysian home improvement and household goods retailer.",
    visualColor: "#E84A3C",
    visualTextColor: "#FFFFFF",
  },
  {
    id: "padini",
    name: "Padini Holdings Berhad",
    shortName: "Padini",
    monogram: "P",
    industry: "Fashion and apparel",
    description: "A Malaysian fashion and apparel retail group.",
    visualColor: "#252525",
    visualTextColor: "#FFFFFF",
  },
  {
    id: "farm-fresh",
    name: "Farm Fresh Berhad",
    shortName: "Farm Fresh",
    monogram: "FF",
    industry: "Food and beverages",
    description: "A Malaysian dairy and consumer food company.",
    visualColor: "#5B8D52",
    visualTextColor: "#FFFFFF",
  },
  {
    id: "ql-resources",
    name: "QL Resources Berhad",
    shortName: "QL Resources",
    monogram: "QL",
    industry: "Food and agribusiness",
    description: "A Malaysian group with businesses in food and related industries.",
    visualColor: "#347B55",
    visualTextColor: "#FFFFFF",
  },
  {
    id: "press-metal",
    name: "Press Metal Aluminium Holdings Berhad",
    shortName: "Press Metal",
    monogram: "PM",
    industry: "Aluminium and manufacturing",
    description: "A Malaysian aluminium producer and manufacturing group.",
    visualColor: "#356B9B",
    visualTextColor: "#FFFFFF",
  },
  {
    id: "mamee",
    name: "Mamee-Double Decker (M) Berhad",
    shortName: "Mamee",
    monogram: "M",
    industry: "Food and beverages",
    description: "A Malaysian snack and food manufacturer known for consumer snack brands. This is a fictional in-game investment, not a real share offer.",
    visualColor: "#F2C230",
    visualTextColor: "#26315E",
  },
  {
    id: "christy-ng",
    name: "Christy Ng",
    shortName: "Christy Ng",
    monogram: "CN",
    industry: "Fashion and accessories",
    description: "A Malaysian fashion and accessories brand. This is a fictional in-game investment, not a real share offer.",
    visualColor: "#D9A8B7",
    visualTextColor: "#39283A",
  },
  {
    id: "secret-recipe",
    name: "Secret Recipe",
    shortName: "Secret Recipe",
    monogram: "SR",
    industry: "Food service and hospitality",
    description: "A Malaysian café and restaurant brand. This is a fictional in-game investment, not a real share offer.",
    visualColor: "#6C2938",
    visualTextColor: "#FFFFFF",
  },
  {
    id: "inside-scoop",
    name: "Inside Scoop",
    shortName: "Inside Scoop",
    monogram: "IS",
    industry: "Food and beverages",
    description: "A Malaysian ice cream brand. This is a fictional in-game investment, not a real share offer.",
    visualColor: "#E7AFC5",
    visualTextColor: "#382B50",
  },
  {
    id: "genting",
    name: "Genting Berhad",
    shortName: "Genting",
    monogram: "G",
    industry: "Leisure and hospitality",
    description: "A Malaysian group with leisure, hospitality and related businesses.",
    visualColor: "#3D477F",
    visualTextColor: "#FFFFFF",
  },
];

/** Returns a shuffled selection without repeating a company in the same batch. */
export function getRandomMalaysianCompanies(
  count: number,
): MalaysianCompany[] {
  const shuffled = [...malaysianCompanies];

  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [
      shuffled[swapIndex],
      shuffled[index],
    ];
  }

  return shuffled.slice(0, Math.max(0, Math.min(count, shuffled.length)));
}
