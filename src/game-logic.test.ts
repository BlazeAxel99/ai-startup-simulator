import { describe, it, expect } from "vitest";
import { newGame } from "./initial-state.js";
import { reduce } from "./reducer.js";
import { computeLMin } from "./formulas.js";

describe("AI Startup Simulator Core Logic", () => {
  it("initializes a new game with starter funds and RTX 4090", () => {
    const state = newGame();
    expect(state.cash).toBe(60000);
    expect(state.servers).toHaveLength(1);
    expect(state.servers[0].kind).toBe("rtx4090");
    expect(state.staffCount).toBe(1);
    expect(state.tick).toBe(0);
    expect(state.subtick).toBe(1);
    expect(state.unlockedCheckpoints).toContain("125M");
  });

  it("buys a GPU server successfully, depleting cash", () => {
    let state = newGame();
    state = reduce(state, { type: "BuyServer", serverId: "gpu-2", kind: "rtx4090" });
    expect(state.servers).toHaveLength(2);
    // Starter cash $60,000 - $2,500 = $57,500
    expect(state.cash).toBe(57500);
  });

  it("checks checkpoint unlock flow", () => {
    let state = newGame();
    state = reduce(state, { type: "UnlockCheckpoint", checkpointId: "350M" });
    // Locked initially because cash $60,000 >= unlockCost $50,000
    expect(state.unlockedCheckpoints).toContain("350M");
    expect(state.cash).toBe(10000); // 60,000 - 50,000
  });

  it("prevents buying a GPU server if insufficient funds", () => {
    let state = newGame();
    // Buy a B200 ($60,000)
    state = reduce(state, { type: "BuyServer", serverId: "gpu-expensive", kind: "b200" });
    expect(state.servers).toHaveLength(2);
    expect(state.cash).toBe(0); // exactly 0
    
    // Now buy another RTX 4090 ($2,500)
    state = reduce(state, { type: "BuyServer", serverId: "gpu-fail", kind: "rtx4090" });
    expect(state.servers).toHaveLength(2); // Still 2
    expect(state.cash).toBe(0); // Still 0
  });

  it("performs daily subtick ticking and bills electricity", () => {
    let state = newGame();
    
    // Day 1 subtick tick
    state = reduce(state, { type: "Subtick" });
    expect(state.subtick).toBe(2);
    // RTX 4090 idle kw = 0.1. Power billing = 0.1 kW * 24h * $0.15/kWh = $0.36
    expect(state.pendingBills).toBeCloseTo(0.36);
  });

  it("settles bills monthly on subtick 30 rollover", () => {
    let state = newGame();
    
    // Tick 30 days
    for (let i = 0; i < 30; i++) {
      state = reduce(state, { type: "Subtick" });
    }
    
    expect(state.tick).toBe(1);
    expect(state.subtick).toBe(1);
    
    // 30 days * $0.36/day = $10.8 bills
    // Monthly facility opex (garage) = $500
    // Staff salary (1 staff) = $6000
    // Expected cash: $60,000 - $10.8 - $500 - $6000 = $53,489.2
    expect(state.cash).toBeCloseTo(53489.2);
  });

  it("handles default mode grace days when cash goes negative", () => {
    let state = newGame();
    // Force negative cash
    state.cash = -100;
    
    // Tick a day (initializes to 15)
    state = reduce(state, { type: "Subtick" });
    expect(state.defaultModeDaysRemaining).toBe(15);
    expect(state.gameOver).toBe(false);

    // Tick again (decrements to 14)
    state = reduce(state, { type: "Subtick" });
    expect(state.defaultModeDaysRemaining).toBe(14);
    expect(state.gameOver).toBe(false);

    // Roll remaining 14 days (14 down to 0)
    for (let i = 0; i < 14; i++) {
      state = reduce(state, { type: "Subtick" });
    }
    expect(state.defaultModeDaysRemaining).toBe(0);
    expect(state.gameOver).toBe(true);
  });
});

describe("AI Startup Simulator Math Formulas", () => {
  it("computes Chinchilla optimal values", () => {
    // 125M params, 2B tokens
    const lMin = computeLMin(0.125, 2.0);
    expect(lMin).toBeCloseTo(3.43, 2);
  });
});
