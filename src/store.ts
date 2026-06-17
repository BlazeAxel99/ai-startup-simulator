import { create } from "zustand";
import type { GameState, Action } from "./types.js";
import { reduce, isRegulatoryAuditActive } from "./reducer.js";
import { newGame } from "./initial-state.js";
import { CHECKPOINT_CATALOG, FACILITY_CATALOG } from "./catalogs.js";

const SAVE_KEY = "ai-startup-simulator:save-v1";

interface GameStore {
  gameState: GameState;
  gameSpeed: "paused" | "slow" | "normal" | "hyper";
  activeTab: "lab" | "data" | "training" | "models" | "market" | "save";
  isMuted: boolean;
  consoleLogs: string[];
  
  dispatch: (action: Action) => void;
  setGameSpeed: (speed: "paused" | "slow" | "normal" | "hyper") => void;
  setActiveTab: (tab: "lab" | "data" | "training" | "models" | "market" | "save") => void;
  toggleMute: () => void;
  loadGame: () => void;
  exportSave: () => string;
  importSave: (json: string) => boolean;
}

// Helper to push and prune console logs (limit to 100)
function addLog(logs: string[], message: string): string[] {
  const nextLogs = [...logs, message];
  return nextLogs.slice(-100);
}

export const useGameStore = create<GameStore>((set, get) => ({
  gameState: newGame(),
  gameSpeed: "paused",
  activeTab: "lab",
  isMuted: false,
  consoleLogs: ["[SYSTEM] AI Startup Simulator Core Booted. Ready for training."],

  setGameSpeed: (speed) => set({ gameSpeed: speed }),
  setActiveTab: (tab) => set({ activeTab: tab }),
  toggleMute: () => set((state) => ({ isMuted: !state.isMuted })),

  dispatch: (action) => {
    const oldState = get().gameState;
    const nextState = reduce(oldState, action);
    let nextLogs = get().consoleLogs;

    // A. Ephemeral log triggers based on state transitions
    if (action.type === "StartTraining") {
      const paramCount = CHECKPOINT_CATALOG[action.checkpointId]?.parameters || 0;
      nextLogs = addLog(
        nextLogs,
        `[INIT] Launching training run: "${action.modelName}" (${paramCount}B params, ${action.datasetSize}B tokens)...`
      );
    } else if (action.type === "AbortTraining") {
      nextLogs = addLog(nextLogs, `[INFO] Active model training aborted by player.`);
    } else if (action.type === "BuyServer") {
      nextLogs = addLog(nextLogs, `[HARDWARE] Procured GPU node "${action.serverId}" (${action.kind.toUpperCase()}).`);
    } else if (action.type === "UpgradeFacility") {
      nextLogs = addLog(nextLogs, `[UPGRADE] Facility upgraded to ${nextState.facilityId.toUpperCase()}.`);
    } else if (action.type === "AcceptContract") {
      nextLogs = addLog(nextLogs, `[CONTRACT] Signed API host contract: "${action.offerId}" using model.`);
    } else if (action.type === "CancelContract") {
      nextLogs = addLog(nextLogs, `[CONTRACT] Terminated API host contract: "${action.contractId}".`);
    } else if (action.type === "BuyLicensedData") {
      nextLogs = addLog(nextLogs, `[DATA] Purchased licensed dataset batch: ${action.size.toUpperCase()}`);
    } else if (action.type === "Subtick") {
      // 1. Check training state differences
      const oldRun = oldState.activeRun;
      const newRun = nextState.activeRun;

      if (oldRun && oldRun.status === "running") {
        if (!newRun) {
          // Training completed or aborted
          if (nextState.models.length > oldState.models.length) {
            const newModel = nextState.models[nextState.models.length - 1];
            nextLogs = addLog(
              nextLogs,
              `[SUCCESS] Model training complete! "${newModel.name}" Benchmarks: Reasoning=${newModel.capabilities.reasoning}, Coding=${newModel.capabilities.coding}, Math=${newModel.capabilities.math}.`
            );
          }
        } else if (newRun.status === "diverged") {
          nextLogs = addLog(nextLogs, `[ERROR] GRADIENT EXPLOSION DETECTED. LOSS IS NAN. RUN ABORTED.`);
        } else if (newRun.daysTrained % 5 === 0 && newRun.daysTrained !== oldRun.daysTrained) {
          const progress = Math.round((newRun.tokensProcessed / newRun.tokensTotal) * 100);
          nextLogs = addLog(
            nextLogs,
            `[TRAIN] Epoch progress: ${progress}%. Loss: ${newRun.currentLoss.toFixed(3)}.`
          );
        }
      }

      // 2. Month end roll-over opex settlement log
      if (nextState.tick !== oldState.tick) {
        const auditActive = isRegulatoryAuditActive(oldState.tick);
        const salary = auditActive ? 7200 : 6000;
        const staffCost = oldState.staffCount * salary;
        const facilityOpex = FACILITY_CATALOG[oldState.facilityId].monthlyOpex;
        const totalBills = oldState.pendingBills + facilityOpex + staffCost;
        
        let totalPayouts = 0;
        for (const contract of oldState.contracts) {
          if (contract.deployedModelId) {
            const repMultiplier = 0.5 + 0.01 * oldState.reputation;
            totalPayouts += Math.round(contract.offer.monthlyPayout * repMultiplier);
          }
        }
        
        nextLogs = addLog(
          nextLogs,
          `[FINANCE] Month ${oldState.tick} Settlement: Deducted $${totalBills.toLocaleString()} (Bills/Opex). Credited $${totalPayouts.toLocaleString()} (Revenue).`
        );
      }
    }

    set({ gameState: nextState, consoleLogs: nextLogs });

    // B. Auto-Save triggers: Month-end rollover, GPU buy, training starts, contracts signed
    const isSaveAction =
      action.type === "BuyServer" ||
      action.type === "StartTraining" ||
      action.type === "AcceptContract" ||
      action.type === "UpgradeFacility" ||
      (action.type === "Subtick" && nextState.subtick === 1 && nextState.tick !== oldState.tick);

    if (isSaveAction) {
      try {
        localStorage.setItem(SAVE_KEY, JSON.stringify(nextState));
      } catch (err) {
        console.warn("[Save] Auto-save to localStorage failed:", err);
      }
    }
  },

  loadGame: () => {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as GameState;
        // Verify minimal schema integrity
        if (typeof parsed.cash === "number" && Array.isArray(parsed.servers)) {
          set({
            gameState: parsed,
            consoleLogs: addLog(get().consoleLogs, "[SYSTEM] Restoration successful. Local save loaded.")
          });
        }
      }
    } catch (err) {
      console.warn("[Save] Loading local save failed:", err);
    }
  },

  exportSave: () => {
    return JSON.stringify(get().gameState);
  },

  importSave: (json) => {
    try {
      const parsed = JSON.parse(json) as GameState;
      if (typeof parsed.cash === "number" && Array.isArray(parsed.servers)) {
        set({
          gameState: parsed,
          consoleLogs: addLog(get().consoleLogs, "[SYSTEM] External backup imported successfully.")
        });
        localStorage.setItem(SAVE_KEY, JSON.stringify(parsed));
        return true;
      }
    } catch (err) {
      console.warn("[Save] Importing save failed:", err);
    }
    return false;
  }
}));
