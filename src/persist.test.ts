import { describe, it, expect, beforeEach } from "vitest";
import { useGameStore } from "./store.js";
import { newGame } from "./initial-state.js";

// Mock localStorage
const localStorageMock = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: (key: string) => store[key] || null,
    setItem: (key: string, value: string) => {
      store[key] = value.toString();
    },
    removeItem: (key: string) => {
      delete store[key];
    },
    clear: () => {
      store = {};
    },
  };
})();

const globalObj = typeof window !== "undefined" ? window : globalThis;
Object.defineProperty(globalObj, "localStorage", {
  value: localStorageMock,
  configurable: true,
  writable: true,
});

describe("Save & Load Persistence Store Checks", () => {
  beforeEach(() => {
    localStorage.clear();
    // Reset Zustand store state before each test
    useGameStore.setState({
      gameState: newGame(),
      consoleLogs: [],
      gameSpeed: "paused",
    });
  });

  it("autosaves to localStorage on key actions like BuyServer", () => {
    const store = useGameStore.getState();
    store.dispatch({ type: "BuyServer", serverId: "gpu-node-1", kind: "rtx4090" });
    
    // Verify it is saved in local storage
    const raw = localStorage.getItem("ai-startup-simulator:save-v1");
    expect(raw).not.toBeNull();
    
    const parsed = JSON.parse(raw!);
    expect(parsed.servers).toHaveLength(2); // starter + bought
  });

  it("exports and imports state correctly (round-trip)", () => {
    const store = useGameStore.getState();
    store.dispatch({ type: "BuyServer", serverId: "gpu-node-round-trip", kind: "rtx4090" });
    store.dispatch({ type: "HireStaff" });

    const exportData = store.exportSave();
    expect(typeof exportData).toBe("string");

    // Reset store
    useGameStore.setState({ gameState: newGame() });

    // Import
    const success = store.importSave(exportData);
    expect(success).toBe(true);

    const loadedState = useGameStore.getState().gameState;
    expect(loadedState.servers).toHaveLength(2);
    expect(loadedState.staffCount).toBe(2); // 1 starter + 1 hired
  });
});
