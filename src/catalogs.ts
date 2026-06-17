export interface GpuSpec {
  kind: "rtx4090" | "h100" | "b200";
  name: string;
  tflops: number;
  capexCost: number;
  idlePowerKw: number;
  activePowerKw: number;
  heatOutputBtu: number;
  monthlyOpex: number;
}

export interface FacilitySpec {
  id: "garage" | "office" | "dataroom";
  name: string;
  capexCost: number;
  maxGpuSlots: number;
  powerCapacityKw: number;
  coolingCapacityBtu: number;
  monthlyOpex: number;
  maxStaff: number;
}

export interface CheckpointSpec {
  id: string;
  name: string;
  parameters: number;       // in Billions (e.g. 0.125, 7.0)
  minDataRequired: number;  // in Billions of tokens
  baseLoss: number;         // visual preview
  unlockCost: number;
}

export interface ContractTemplate {
  tierId: "T1" | "T2" | "T3" | "T4" | "T5";
  name: string;
  minReasoning: number;
  minCoding: number;
  minMath: number;
  monthlyPayout: number;
  durationMonths: number;
}

export const GPU_CATALOG: Record<string, GpuSpec> = {
  rtx4090: {
    kind: "rtx4090",
    name: "Nvidia RTX 4090",
    tflops: 80,
    capexCost: 2500,
    idlePowerKw: 0.1,
    activePowerKw: 0.5,
    heatOutputBtu: 1700,
    monthlyOpex: 50,
  },
  h100: {
    kind: "h100",
    name: "Nvidia H100",
    tflops: 700,
    capexCost: 35000,
    idlePowerKw: 0.2,
    activePowerKw: 0.7,
    heatOutputBtu: 2400,
    monthlyOpex: 300,
  },
  b200: {
    kind: "b200",
    name: "Nvidia B200",
    tflops: 1800,
    capexCost: 60000,
    idlePowerKw: 0.3,
    activePowerKw: 1.0,
    heatOutputBtu: 3400,
    monthlyOpex: 600,
  },
};

export const FACILITY_CATALOG: Record<string, FacilitySpec> = {
  garage: {
    id: "garage",
    name: "Starter Garage",
    capexCost: 0,
    maxGpuSlots: 8,
    powerCapacityKw: 8.0,
    coolingCapacityBtu: 30000,
    monthlyOpex: 500,
    maxStaff: 3,
  },
  office: {
    id: "office",
    name: "Tech Office Suite",
    capexCost: 100000,
    maxGpuSlots: 32,
    powerCapacityKw: 40.0,
    coolingCapacityBtu: 150000,
    monthlyOpex: 3500,
    maxStaff: 10,
  },
  dataroom: {
    id: "dataroom",
    name: "Dedicated Data Room",
    capexCost: 500000,
    maxGpuSlots: 128,
    powerCapacityKw: 200.0,
    coolingCapacityBtu: 800000,
    monthlyOpex: 15000,
    maxStaff: 40,
  },
};

export const CHECKPOINT_CATALOG: Record<string, CheckpointSpec> = {
  "125M": {
    id: "125M",
    name: "125M Parameter Checkpoint (Nano)",
    parameters: 0.125,
    minDataRequired: 2.0,
    baseLoss: 3.5,
    unlockCost: 0,
  },
  "350M": {
    id: "350M",
    name: "350M Parameter Checkpoint (Micro)",
    parameters: 0.350,
    minDataRequired: 7.0,
    baseLoss: 3.0,
    unlockCost: 50000,
  },
  "1.3B": {
    id: "1.3B",
    name: "1.3B Parameter Checkpoint (Lite)",
    parameters: 1.300,
    minDataRequired: 26.0,
    baseLoss: 2.5,
    unlockCost: 200000,
  },
  "2.7B": {
    id: "2.7B",
    name: "2.7B Parameter Checkpoint (Pro)",
    parameters: 2.700,
    minDataRequired: 54.0,
    baseLoss: 2.1,
    unlockCost: 500000,
  },
  "7.0B": {
    id: "7.0B",
    name: "7.0B Parameter Checkpoint (Frontier)",
    parameters: 7.000,
    minDataRequired: 140.0,
    baseLoss: 1.8,
    unlockCost: 1000000,
  },
};

export const CONTRACT_TEMPLATES: ContractTemplate[] = [
  {
    tierId: "T1",
    name: "T1 Basic Chatbot API",
    minReasoning: 15,
    minCoding: 0,
    minMath: 0,
    monthlyPayout: 3000,
    durationMonths: 3,
  },
  {
    tierId: "T2",
    name: "T2 Code Complete API",
    minReasoning: 0,
    minCoding: 30,
    minMath: 0,
    monthlyPayout: 10000,
    durationMonths: 4,
  },
  {
    tierId: "T3",
    name: "T3 Homework Solver API",
    minReasoning: 0,
    minCoding: 0,
    minMath: 45,
    monthlyPayout: 25000,
    durationMonths: 6,
  },
  {
    tierId: "T4",
    name: "T4 Enterprise Assistant API",
    minReasoning: 60,
    minCoding: 50,
    minMath: 0,
    monthlyPayout: 75000,
    durationMonths: 8,
  },
  {
    tierId: "T5",
    name: "T5 Frontier Agent API",
    minReasoning: 80,
    minCoding: 75,
    minMath: 70,
    monthlyPayout: 200000,
    durationMonths: 12,
  },
];
