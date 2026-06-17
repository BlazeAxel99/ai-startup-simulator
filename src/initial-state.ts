import type { GameState, ContractOffer } from "./types.js";
import { CONTRACT_TEMPLATES } from "./catalogs.js";

/**
 * Generates a fresh GameState for starting a new game
 */
export function newGame(): GameState {
  // Generate 3 random contract offers from T1, T2, T3 templates
  const starterMarket: ContractOffer[] = [
    {
      id: "contract-offer-1",
      name: "T1 Chatbot Integration",
      tierId: "T1",
      minReasoning: CONTRACT_TEMPLATES[0].minReasoning,
      minCoding: CONTRACT_TEMPLATES[0].minCoding,
      minMath: CONTRACT_TEMPLATES[0].minMath,
      monthlyPayout: CONTRACT_TEMPLATES[0].monthlyPayout,
      durationMonths: CONTRACT_TEMPLATES[0].durationMonths,
    },
    {
      id: "contract-offer-2",
      name: "T2 Autocomplete Engine",
      tierId: "T2",
      minReasoning: CONTRACT_TEMPLATES[1].minReasoning,
      minCoding: CONTRACT_TEMPLATES[1].minCoding,
      minMath: CONTRACT_TEMPLATES[1].minMath,
      monthlyPayout: CONTRACT_TEMPLATES[1].monthlyPayout,
      durationMonths: CONTRACT_TEMPLATES[1].durationMonths,
    },
    {
      id: "contract-offer-3",
      name: "T3 Algebra Solver",
      tierId: "T3",
      minReasoning: CONTRACT_TEMPLATES[2].minReasoning,
      minCoding: CONTRACT_TEMPLATES[2].minCoding,
      minMath: CONTRACT_TEMPLATES[2].minMath,
      monthlyPayout: CONTRACT_TEMPLATES[2].monthlyPayout,
      durationMonths: CONTRACT_TEMPLATES[2].durationMonths,
    },
  ];

  return {
    tick: 0,
    subtick: 1,
    cash: 60000,
    facilityId: "garage",
    servers: [
      {
        id: "server-starter",
        kind: "rtx4090",
        status: "idle",
        assignedToRunId: null,
      },
    ],
    staffCount: 1,
    webTokens: 0.0,
    licensedTokens: 0.0,
    syntheticTokens: 0.0,
    activeRun: null,
    models: [],
    unlockedCheckpoints: ["125M"],
    contracts: [],
    contractMarket: starterMarket,
    reputation: 50,
    pendingBills: 0,
    defaultModeDaysRemaining: null,
    gameOver: false,
    victory: false,
  };
}
