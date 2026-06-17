import type { GameState, Action, GpuServer, TrainingRun, TrainedModel, ContractOffer, ActiveContract } from "./types.js";
import { GPU_CATALOG, FACILITY_CATALOG, CHECKPOINT_CATALOG, CONTRACT_TEMPLATES } from "./catalogs.js";
import {
  computeLMin,
  computeLossAtDay,
  computeDivergenceProbability,
  computeDailyTokenThroughput,
  evaluateCapabilities,
  lcgRandom
} from "./formulas.js";
import { newGame } from "./initial-state.js";

/**
 * Checks if GPU supply shock is active for the current month
 */
export function isGpuSupplyShockActive(tick: number): boolean {
  // Deterministic 2% chance per month (tick) using LCG
  const rand = lcgRandom(tick * 77 + 3);
  return rand < 0.15; // Raised slightly to 15% to make it happen a few times in 24 months
}

/**
 * Checks if Regulatory Audit shock is active for the current month
 */
export function isRegulatoryAuditActive(tick: number): boolean {
  // Deterministic 15% chance per month (tick) using LCG
  const rand = lcgRandom(tick * 44 + 9);
  return rand < 0.15;
}

/**
 * Deterministically generates new contract offers for the market
 */
export function generateContractOffers(tick: number): ContractOffer[] {
  const offers: ContractOffer[] = [];
  for (let i = 0; i < 3; i++) {
    const seed = tick * 100 + i * 13;
    const randIndex = Math.floor(lcgRandom(seed) * CONTRACT_TEMPLATES.length);
    const template = CONTRACT_TEMPLATES[randIndex];
    
    // Slight randomization in payouts (+/- 10%)
    const payoutRand = lcgRandom(seed + 1) * 0.2 - 0.1;
    const monthlyPayout = Math.round(template.monthlyPayout * (1 + payoutRand));

    offers.push({
      id: `offer-${tick}-${i}-${Math.floor(lcgRandom(seed + 2) * 1000)}`,
      name: `${template.name} #${Math.floor(lcgRandom(seed + 3) * 90 + 10)}`,
      tierId: template.tierId,
      minReasoning: template.minReasoning,
      minCoding: template.minCoding,
      minMath: template.minMath,
      monthlyPayout,
      durationMonths: template.durationMonths,
    });
  }
  return offers;
}

/**
 * Pure state reducer
 */
export function reduce(state: GameState, action: Action): GameState {
  switch (action.type) {
    case "RestartGame":
      return newGame();

    case "Subtick": {
      if (state.gameOver) return state;

      let nextCash = state.cash;
      let nextDefaultDays = state.defaultModeDaysRemaining;
      let nextGameOver: boolean = state.gameOver;

      // 1. Bankruptcy / Default Mode calculations
      if (nextCash < 0) {
        if (nextDefaultDays === null) {
          nextDefaultDays = 15;
        } else {
          nextDefaultDays -= 1;
          if (nextDefaultDays <= 0) {
            nextGameOver = true;
          }
        }
      } else {
        nextDefaultDays = null;
      }

      if (nextGameOver) {
        return {
          ...state,
          defaultModeDaysRemaining: 0,
          gameOver: true,
        };
      }

      // Shocks status
      const auditActive = isRegulatoryAuditActive(state.tick);
      const tempThrottled = checkIsThrottled(state.servers, state.facilityId);

      // 2. Data generation: Scrape
      let nextWebTokens = state.webTokens;
      if (state.staffCount > 0) {
        nextWebTokens += state.staffCount * 0.5; // +0.5B tokens/day per staff
      }

      // 3. Data generation: Synthetic
      let nextSyntheticTokens = state.syntheticTokens;
      const generatingGpusCount = state.servers.filter(s => s.status === "generating").length;
      if (generatingGpusCount > 0 && state.staffCount > 0) {
        // Staff creates 0.05B tokens/day total allocated across generating GPUs
        let generated = state.staffCount * 0.05;
        if (tempThrottled) {
          generated *= 0.5; // Throttled due to cooling limits
        }
        nextSyntheticTokens += generated;
      }

      // 4. Power & Opex Daily Accumulation
      let dailyBills = 0;
      for (const server of state.servers) {
        const spec = GPU_CATALOG[server.kind];
        const isActive = server.status === "training" || server.status === "generating";
        const powerKw = isActive ? spec.activePowerKw : spec.idlePowerKw;
        // Daily electricity: kW * 24 hours * $0.15/kWh
        dailyBills += powerKw * 24 * 0.15;
      }
      let nextPendingBills = state.pendingBills + dailyBills;

      // 5. Active Training Progress
      let nextActiveRun = state.activeRun;
      let nextModels = [...state.models];
      let nextServers = state.servers.map(s => ({ ...s }));

      if (nextActiveRun !== null && nextActiveRun.status === "running") {
        if (state.cash >= 0) {
          // Calculate TFLOPS of servers assigned to this run
          let runTflops = 0;
          for (const server of nextServers) {
            if (server.assignedToRunId === nextActiveRun.id) {
              runTflops += GPU_CATALOG[server.kind].tflops;
            }
          }
          if (tempThrottled) {
            runTflops *= 0.5; // Throttled due to overheating
          }

          const checkpoint = CHECKPOINT_CATALOG[nextActiveRun.checkpointId];
          const tokensPerDay = computeDailyTokenThroughput(runTflops, checkpoint.parameters);
          
          const nextTokensProcessed = Math.min(
            nextActiveRun.tokensTotal,
            nextActiveRun.tokensProcessed + tokensPerDay
          );
          const nextDaysTrained = nextActiveRun.daysTrained + 1;
          
          const lMin = computeLMin(checkpoint.parameters, nextActiveRun.tokensTotal);
          const totalDaysEstimated = Math.ceil(nextActiveRun.tokensTotal / tokensPerDay);
          const nextLoss = computeLossAtDay(lMin, nextDaysTrained, totalDaysEstimated, nextActiveRun.noiseSeed);
          
          const nextHistory = [...nextActiveRun.lossHistory, nextLoss];

          // Check for divergence
          const divSeed = nextActiveRun.noiseSeed + nextDaysTrained;
          const divChance = computeDivergenceProbability(nextActiveRun.learningRate, checkpoint.parameters);
          const hasDiverged = lcgRandom(divSeed) < divChance;

          if (hasDiverged) {
            nextActiveRun = {
              ...nextActiveRun,
              tokensProcessed: nextTokensProcessed,
              daysTrained: nextDaysTrained,
              currentLoss: NaN,
              lossHistory: nextHistory,
              status: "diverged",
            };
            // Set assigned servers status back to idle
            for (const server of nextServers) {
              if (server.assignedToRunId === nextActiveRun.id) {
                server.status = "idle";
                server.assignedToRunId = null;
              }
            }
          } else if (nextTokensProcessed >= nextActiveRun.tokensTotal) {
            // Completed!
            const capabilities = evaluateCapabilities(nextLoss, nextActiveRun.composition);
            const modelId = `model-${state.tick}-${nextModels.length}-${Math.floor(lcgRandom(divSeed) * 1000)}`;
            const newModel: TrainedModel = {
              id: modelId,
              name: nextActiveRun.modelName,
              checkpointId: nextActiveRun.checkpointId,
              completedAtTick: state.tick,
              capabilities,
            };
            nextModels.push(newModel);
            const runId = nextActiveRun.id;
            nextActiveRun = null;
            // Set assigned servers status back to idle
            for (const server of nextServers) {
              if (server.assignedToRunId === runId) {
                server.status = "idle";
                server.assignedToRunId = null;
              }
            }
          } else {
            // Continue training
            nextActiveRun = {
              ...nextActiveRun,
              tokensProcessed: nextTokensProcessed,
              daysTrained: nextDaysTrained,
              currentLoss: nextLoss,
              lossHistory: nextHistory,
            };
          }
        } else {
          // Throttled: Default Mode pauses active training
          // GPUs assigned are kept in training state but process 0 tokens.
        }
      }

      // 6. Time Advancement (Day rollover)
      let nextSubtick = state.subtick + 1;
      let nextTick = state.tick;
      let nextContractMarket = [...state.contractMarket];
      let nextContracts = state.contracts.map(c => ({ ...c }));
      let nextReputation = state.reputation;
      let nextVictory = state.victory;

      if (nextSubtick > 30) {
        // Month end rollover!
        nextSubtick = 1;
        nextTick += 1;

        // Billing deductions
        nextCash -= nextPendingBills;
        nextPendingBills = 0;

        // Facility opex
        const facilityOpex = FACILITY_CATALOG[state.facilityId].monthlyOpex;
        nextCash -= facilityOpex;

        // Staff salaries
        const salaryPerStaff = auditActive ? 7200 : 6000;
        nextCash -= state.staffCount * salaryPerStaff;

        // Contract revenues and durations
        const activeContractsRemaining: ActiveContract[] = [];
        for (const contract of nextContracts) {
          const newMonthsActive = contract.monthsActive + 1;
          if (contract.deployedModelId) {
            // Apply payout scaled by reputation multiplier
            const repMultiplier = 0.5 + 0.01 * nextReputation;
            nextCash += Math.round(contract.offer.monthlyPayout * repMultiplier);
          }
          if (newMonthsActive < contract.offer.durationMonths) {
            activeContractsRemaining.push({
              ...contract,
              monthsActive: newMonthsActive,
            });
          } else {
            // Expired, releases model back
            // (Client terminates and model is freed from contract)
          }
        }
        nextContracts = activeContractsRemaining;

        // Update server statuses for released models
        // Ensure that servers assigned to finished contracts are idle
        const currentlyServedModelIds = nextContracts
          .filter(c => c.deployedModelId !== null)
          .map(c => c.deployedModelId) as string[];
        
        for (const server of nextServers) {
          if (server.status === "serving" && (!server.assignedToRunId || !currentlyServedModelIds.includes(server.assignedToRunId))) {
            server.status = "idle";
            server.assignedToRunId = null;
          }
        }

        // Market refresh (monthly)
        nextContractMarket = generateContractOffers(nextTick);

        // Competitor & reputation evaluation every 3 months
        if (nextTick % 3 === 0 && nextTick > 0) {
          const compAvg = 35 + 2.5 * nextTick; // grows to 95 at month 24
          
          // Find player's best model score
          let playerBestAvg = 0;
          for (const model of nextModels) {
            // Depreciate capability scores based on age
            const monthsAge = nextTick - model.completedAtTick;
            const deprecFactor = Math.pow(0.97, monthsAge);
            const r = model.capabilities.reasoning * deprecFactor;
            const c = model.capabilities.coding * deprecFactor;
            const m = model.capabilities.math * deprecFactor;
            const avg = (r + c + m) / 3;
            if (avg > playerBestAvg) {
              playerBestAvg = avg;
            }
          }

          if (playerBestAvg < compAvg) {
            nextReputation = Math.max(0, nextReputation - 0.1 * (compAvg - playerBestAvg));
          } else {
            nextReputation = Math.min(100, nextReputation + 0.05 * (playerBestAvg - compAvg));
          }
        }
      }

      // Check Victory Condition
      // Train a model with Reasoning, Coding, and Math all >= 95 and remain solvent
      for (const model of nextModels) {
        if (
          model.capabilities.reasoning >= 95 &&
          model.capabilities.coding >= 95 &&
          model.capabilities.math >= 95 &&
          nextCash >= 0
        ) {
          nextVictory = true;
        }
      }

      return {
        ...state,
        tick: nextTick,
        subtick: nextSubtick,
        cash: nextCash,
        webTokens: nextWebTokens,
        syntheticTokens: nextSyntheticTokens,
        pendingBills: nextPendingBills,
        activeRun: nextActiveRun,
        models: nextModels,
        servers: nextServers,
        contracts: nextContracts,
        contractMarket: nextContractMarket,
        reputation: nextReputation,
        defaultModeDaysRemaining: nextDefaultDays,
        gameOver: nextGameOver,
        victory: nextVictory,
      };
    }

    case "BuyServer": {
      const facility = FACILITY_CATALOG[state.facilityId];
      if (state.servers.length >= facility.maxGpuSlots) {
        return state; // No open slot
      }
      
      const spec = GPU_CATALOG[action.kind];
      const shockActive = isGpuSupplyShockActive(state.tick);
      const cost = Math.round(spec.capexCost * (shockActive ? 1.5 : 1));

      if (state.cash < cost || state.defaultModeDaysRemaining !== null) {
        return state; // Throttled/Cannot buy when default mode is active or not enough cash
      }

      const newServer: GpuServer = {
        id: action.serverId,
        kind: action.kind,
        status: "idle",
        assignedToRunId: null,
      };

      return {
        ...state,
        cash: state.cash - cost,
        servers: [...state.servers, newServer],
      };
    }

    case "SellServer": {
      const server = state.servers.find(s => s.id === action.serverId);
      if (!server) return state;

      const spec = GPU_CATALOG[server.kind];
      const refund = Math.round(spec.capexCost * 0.5);

      let nextActiveRun = state.activeRun;
      let nextServers = state.servers.filter(s => s.id !== action.serverId);

      // If this server was training the active model, abort it
      if (nextActiveRun !== null && server.assignedToRunId === nextActiveRun.id) {
        nextActiveRun = null;
        // Reset remaining assigned servers status
        nextServers = nextServers.map(s => {
          if (s.assignedToRunId === server.assignedToRunId) {
            return { ...s, status: "idle", assignedToRunId: null };
          }
          return s;
        });
      }

      return {
        ...state,
        cash: state.cash + refund,
        servers: nextServers,
        activeRun: nextActiveRun,
      };
    }

    case "HireStaff": {
      const facility = FACILITY_CATALOG[state.facilityId];
      if (state.staffCount >= facility.maxStaff) return state;
      if (state.cash < 2000 || state.defaultModeDaysRemaining !== null) return state;

      return {
        ...state,
        cash: state.cash - 2000,
        staffCount: state.staffCount + 1,
      };
    }

    case "FireStaff": {
      if (state.staffCount <= 0) return state;
      return {
        ...state,
        staffCount: state.staffCount - 1,
      };
    }

    case "BuyLicensedData": {
      let cost = 0;
      let sizeB = 0;
      if (action.size === "mini") {
        cost = 15000;
        sizeB = 1.0;
      } else if (action.size === "medium") {
        cost = 60000;
        sizeB = 5.0;
      } else if (action.size === "enterprise") {
        cost = 250000;
        sizeB = 25.0;
      }

      if (state.cash < cost || state.defaultModeDaysRemaining !== null) return state;

      return {
        ...state,
        cash: state.cash - cost,
        licensedTokens: state.licensedTokens + sizeB,
      };
    }

    case "UnlockCheckpoint": {
      const spec = CHECKPOINT_CATALOG[action.checkpointId];
      if (!spec || state.unlockedCheckpoints.includes(action.checkpointId)) return state;
      if (state.cash < spec.unlockCost || state.defaultModeDaysRemaining !== null) return state;

      return {
        ...state,
        cash: state.cash - spec.unlockCost,
        unlockedCheckpoints: [...state.unlockedCheckpoints, action.checkpointId],
      };
    }

    case "StartTraining": {
      if (state.activeRun !== null) return state; // Only one active run allowed
      if (!state.unlockedCheckpoints.includes(action.checkpointId)) return state;

      // Validate dataset composition requirements
      const webReq = (action.datasetSize * action.composition.webPercent) / 100;
      const licReq = (action.datasetSize * action.composition.licensedPercent) / 100;
      const synReq = (action.datasetSize * action.composition.syntheticPercent) / 100;

      if (
        state.webTokens < webReq ||
        state.licensedTokens < licReq ||
        state.syntheticTokens < synReq
      ) {
        return state; // Not enough tokens in inventory
      }

      // Assign all idle servers to the training run
      const nextServers = state.servers.map(s => {
        if (s.status === "idle") {
          return {
            ...s,
            status: "training" as const,
            assignedToRunId: action.runId,
          };
        }
        return s;
      });

      const nextActiveRun: TrainingRun = {
        id: action.runId,
        modelName: action.modelName,
        checkpointId: action.checkpointId,
        tokensTotal: action.datasetSize,
        tokensProcessed: 0,
        composition: action.composition,
        learningRate: action.learningRate,
        noiseSeed: Math.floor(lcgRandom(state.tick * 31 + state.subtick) * 100000),
        currentLoss: 10.0,
        lossHistory: [10.0],
        daysTrained: 0,
        status: "running",
      };

      return {
        ...state,
        webTokens: state.webTokens - webReq,
        licensedTokens: state.licensedTokens - licReq,
        syntheticTokens: state.syntheticTokens - synReq,
        activeRun: nextActiveRun,
        servers: nextServers,
      };
    }

    case "AbortTraining": {
      if (state.activeRun === null) return state;

      const nextServers = state.servers.map(s => {
        if (s.assignedToRunId === state.activeRun?.id) {
          return {
            ...s,
            status: "idle" as const,
            assignedToRunId: null,
          };
        }
        return s;
      });

      return {
        ...state,
        activeRun: null,
        servers: nextServers,
      };
    }

    case "AcceptContract": {
      const offer = state.contractMarket.find(o => o.id === action.offerId);
      const model = state.models.find(m => m.id === action.modelId);

      if (!offer || !model || state.contracts.length >= 5) return state;

      // Check if model meets requirements
      // Apply monthly depreciation delta to capabilities for checking whitelists
      const monthsAge = state.tick - model.completedAtTick;
      const deprecFactor = Math.pow(0.97, monthsAge);
      const reasoning = model.capabilities.reasoning * deprecFactor;
      const coding = model.capabilities.coding * deprecFactor;
      const math = model.capabilities.math * deprecFactor;

      if (
        reasoning < offer.minReasoning ||
        coding < offer.minCoding ||
        math < offer.minMath
      ) {
        return state; // Capability check failed
      }

      // Check if model is already deployed on another contract
      const isAlreadyDeployed = state.contracts.some(c => c.deployedModelId === model.id);
      if (isAlreadyDeployed) return state;

      const newContract: ActiveContract = {
        id: `contract-active-${state.tick}-${offer.id}`,
        offer,
        deployedModelId: model.id,
        monthsActive: 0,
      };

      // Set model's serving servers
      // Lock servers that have the serving model (we map the model to serving)
      // Since it's a software deployment, we designate the serving status in our reducer
      const nextServers = state.servers.map(s => {
        // If server is idle, set it to serving the model id
        if (s.status === "idle") {
          return {
            ...s,
            status: "serving" as const,
            assignedToRunId: model.id, // Re-use assignedToRunId for serving model id mapping
          };
        }
        return s;
      });

      return {
        ...state,
        contracts: [...state.contracts, newContract],
        contractMarket: state.contractMarket.filter(o => o.id !== action.offerId),
        servers: nextServers,
      };
    }

    case "CancelContract": {
      const contract = state.contracts.find(c => c.id === action.contractId);
      if (!contract) return state;

      const nextServers = state.servers.map(s => {
        if (s.status === "serving" && s.assignedToRunId === contract.deployedModelId) {
          return {
            ...s,
            status: "idle" as const,
            assignedToRunId: null,
          };
        }
        return s;
      });

      return {
        ...state,
        contracts: state.contracts.filter(c => c.id !== action.contractId),
        servers: nextServers,
      };
    }

    case "UpgradeFacility": {
      let upgradeCost = 0;
      let nextFacilityId: "garage" | "office" | "dataroom" = "garage";

      if (state.facilityId === "garage") {
        upgradeCost = 100000;
        nextFacilityId = "office";
      } else if (state.facilityId === "office") {
        upgradeCost = 500000;
        nextFacilityId = "dataroom";
      } else {
        return state; // Max level
      }

      if (state.cash < upgradeCost || state.defaultModeDaysRemaining !== null) {
        return state;
      }

      return {
        ...state,
        cash: state.cash - upgradeCost,
        facilityId: nextFacilityId,
      };
    }

    case "SetSyntheticGeneration": {
      const nextServers = state.servers.map(s => {
        if (s.id === action.serverId) {
          if (action.active && s.status === "idle") {
            return { ...s, status: "generating" as const };
          } else if (!action.active && s.status === "generating") {
            return { ...s, status: "idle" as const };
          }
        }
        return s;
      });

      return {
        ...state,
        servers: nextServers,
      };
    }
  }

  return state;
}

/**
 * Helper to check if facility cooling limit is exceeded by GPU heat output
 */
function checkIsThrottled(servers: GpuServer[], facilityId: "garage" | "office" | "dataroom"): boolean {
  const facility = FACILITY_CATALOG[facilityId];
  let totalHeat = 0;
  for (const server of servers) {
    totalHeat += GPU_CATALOG[server.kind].heatOutputBtu;
  }
  return totalHeat > facility.coolingCapacityBtu;
}
