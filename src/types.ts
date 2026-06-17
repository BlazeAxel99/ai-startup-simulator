export interface GpuServer {
  id: string;
  kind: "rtx4090" | "h100" | "b200";
  status: "idle" | "training" | "generating" | "serving";
  assignedToRunId: string | null;
}

export interface DatasetComposition {
  webPercent: number;      // 0..100
  licensedPercent: number; // 0..100
  syntheticPercent: number;// 0..100
}

export interface TrainingRun {
  id: string;
  modelName: string;
  checkpointId: string;    // "125M" | "350M" | "1.3B" | "2.7B" | "7.0B"
  tokensTotal: number;     // in Billions
  tokensProcessed: number;
  composition: DatasetComposition;
  learningRate: number;
  noiseSeed: number;
  currentLoss: number;
  lossHistory: number[];
  daysTrained: number;
  status: "running" | "completed" | "diverged";
}

export interface TrainedModel {
  id: string;
  name: string;
  checkpointId: string;
  completedAtTick: number;
  capabilities: {
    reasoning: number;     // 0..100
    coding: number;        // 0..100
    math: number;          // 0..100
  };
}

export interface ContractOffer {
  id: string;
  name: string;
  tierId: "T1" | "T2" | "T3" | "T4" | "T5";
  minReasoning: number;
  minCoding: number;
  minMath: number;
  monthlyPayout: number;
  durationMonths: number;
}

export interface ActiveContract {
  id: string;
  offer: ContractOffer;
  deployedModelId: string | null;
  monthsActive: number;
}

export interface GameState {
  tick: number;             // completed months
  subtick: number;          // completed days in current month (1..30)
  cash: number;
  facilityId: "garage" | "office" | "dataroom";
  servers: GpuServer[];
  staffCount: number;
  webTokens: number;        // in Billions
  licensedTokens: number;   // in Billions
  syntheticTokens: number;  // in Billions
  activeRun: TrainingRun | null;
  models: TrainedModel[];
  unlockedCheckpoints: string[]; // ["125M", ...]
  contracts: ActiveContract[];
  contractMarket: ContractOffer[];
  reputation: number;       // 0..100
  pendingBills: number;
  defaultModeDaysRemaining: number | null; // 15..1 grace period when cash < 0
  gameOver: boolean;
  victory: boolean;
}

export type Action =
  | { type: "Subtick" }
  | { type: "BuyServer"; serverId: string; kind: "rtx4090" | "h100" | "b200" }
  | { type: "SellServer"; serverId: string }
  | { type: "HireStaff" }
  | { type: "FireStaff" }
  | { type: "BuyLicensedData"; size: "mini" | "medium" | "enterprise" }
  | { type: "UnlockCheckpoint"; checkpointId: string }
  | { type: "StartTraining"; runId: string; modelName: string; checkpointId: string; datasetSize: number; composition: DatasetComposition; learningRate: number }
  | { type: "AbortTraining" }
  | { type: "AcceptContract"; offerId: string; modelId: string }
  | { type: "CancelContract"; contractId: string }
  | { type: "UpgradeFacility" }
  | { type: "SetSyntheticGeneration"; serverId: string; active: boolean }
  | { type: "RestartGame" };
