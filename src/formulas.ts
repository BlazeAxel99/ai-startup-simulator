import type { DatasetComposition } from "./types.js";

// Scaling law constants
const E_IRREDUCIBLE = 1.69;
const CHINCHILLA_A = 406.4;
const CHINCHILLA_B = 410.7;
const CHINCHILLA_ALPHA = 0.34;
const CHINCHILLA_BETA = 0.28;
const INITIAL_LOSS = 10.0;
const DECAY_GAMMA = 1.8;

/**
 * Deterministic pseudo-random number generator (Linear Congruential Generator)
 * Returns a value in [0, 1)
 */
export function lcgRandom(seed: number): number {
  const a = 1664525;
  const c = 1013904223;
  const m = Math.pow(2, 32);
  return ((a * seed + c) % m) / m;
}

/**
 * Computes the minimum training loss based on Chinchilla scaling laws
 * @param paramsB Parameters in Billions
 * @param tokensB Dataset size in Billions of tokens
 */
export function computeLMin(paramsB: number, tokensB: number): number {
  const term1 = CHINCHILLA_A / Math.pow(paramsB * 1e9, CHINCHILLA_ALPHA);
  const term2 = CHINCHILLA_B / Math.pow(tokensB * 1e9, CHINCHILLA_BETA);
  return E_IRREDUCIBLE + term1 + term2;
}

/**
 * Computes the loss on a specific training day
 * @param lMin Target minimum loss computed at launch
 * @param dayOfTraining Days processed so far
 * @param totalDays Estimated total days
 * @param noiseSeed Random seed for LCG noise
 */
export function computeLossAtDay(
  lMin: number,
  dayOfTraining: number,
  totalDays: number,
  noiseSeed: number
): number {
  if (totalDays <= 0) return lMin;
  const progress = Math.min(1, dayOfTraining / totalDays);
  const baseLoss = lMin + (INITIAL_LOSS - lMin) * Math.pow(1 - progress, DECAY_GAMMA);
  
  // Deterministic daily noise in [-0.05, 0.05]
  const seed = noiseSeed + dayOfTraining;
  const noise = lcgRandom(seed) * 0.1 - 0.05;
  
  return Math.max(lMin, baseLoss + noise);
}

/**
 * Computes the optimal learning rate for a model size
 * @param paramsB Parameters in Billions
 */
export function computeOptimalLearningRate(paramsB: number): number {
  return 0.001 * Math.pow(paramsB, -0.3);
}

/**
 * Returns the daily chance of training divergence (gradient explosion)
 * @param learningRate Player-selected learning rate
 * @param paramsB Model parameter size in Billions
 */
export function computeDivergenceProbability(learningRate: number, paramsB: number): number {
  const lrOpt = computeOptimalLearningRate(paramsB);
  if (learningRate <= 2 * lrOpt) {
    return 0;
  }
  return Math.min(0.3, (learningRate - 2 * lrOpt) / (10 * lrOpt));
}

/**
 * Computes daily token throughput in Billions
 * @param activeTflops Compute speed of assigned active GPUs
 * @param paramsB Model parameter size in Billions
 */
export function computeDailyTokenThroughput(activeTflops: number, paramsB: number): number {
  if (paramsB <= 0) return 0;
  return (activeTflops * 0.0144) / paramsB;
}

/**
 * Evaluates the three final capabilities of a trained model
 * @param finalLoss The ending loss of the training run
 * @param baseLoss The catalog estimated loss (used for baseline benchmark comparison)
 * @param composition Dataset mix percentages
 */
export function evaluateCapabilities(
  finalLoss: number,
  composition: DatasetComposition
): { reasoning: number; coding: number; math: number } {
  // Compute basic score baseline relative to loss decay progress
  // E_IRREDUCIBLE is 1.69; if finalLoss gets close to it, score is maximum.
  const scoreBase = 100 * (1 - (finalLoss - E_IRREDUCIBLE) / (INITIAL_LOSS - E_IRREDUCIBLE));
  
  const w = composition.webPercent / 100;
  const l = composition.licensedPercent / 100;
  const s = composition.syntheticPercent / 100;
  
  const rMult = 0.65 * w + 0.85 * l + 1.05 * s;
  const cMult = 0.45 * w + 0.75 * l + 1.25 * s;
  const mMult = 0.50 * w + 0.95 * l + 1.10 * s;
  
  const reasoning = Math.min(100, Math.max(0, Math.round(scoreBase * rMult)));
  const coding = Math.min(100, Math.max(0, Math.round(scoreBase * cMult)));
  const math = Math.min(100, Math.max(0, Math.round(scoreBase * mMult)));
  
  return { reasoning, coding, math };
}
