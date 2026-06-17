import { useGameStore } from "../store.js";
import { playBeep } from "../audio.js";
import { Database, ShoppingBag, Globe, Cpu, CheckCircle } from "lucide-react";

export function DataPanel() {
  const gameState = useGameStore((state) => state.gameState);
  const isMuted = useGameStore((state) => state.isMuted);
  const dispatch = useGameStore((state) => state.dispatch);

  const activeSynthGpusCount = gameState.servers.filter(s => s.status === "generating").length;
  
  // Calculate daily rates
  const dailyScrapingRate = gameState.staffCount * 0.5;
  const dailySyntheticRate = activeSynthGpusCount > 0 && gameState.staffCount > 0 
    ? gameState.staffCount * 0.05 
    : 0;

  const handleBuyLicensed = (size: "mini" | "medium" | "enterprise") => {
    playBeep(isMuted);
    dispatch({ type: "BuyLicensedData", size });
  };

  return (
    <div className="grid grid-cols-12 gap-6 p-6 overflow-y-auto max-h-[calc(100vh-80px)]">
      {/* 1. Inventory Summary */}
      <div className="col-span-12 lg:col-span-6 flex flex-col gap-6">
        <div className="glass-panel p-6 border-white/5 flex flex-col gap-6">
          <div className="flex items-center gap-2 border-b border-white/10 pb-3">
            <Database className="w-5 h-5 text-neon-cyan" />
            <h2 className="font-cyber font-bold tracking-wider text-sm uppercase">
              DATASET REPOSITORY
            </h2>
          </div>

          <div className="flex flex-col gap-4">
            {/* Web Scraping Pool */}
            <div className="glass-panel p-4 border-white/5 flex items-center justify-between bg-black/20">
              <div className="flex items-center gap-3">
                <Globe className="w-8 h-8 text-neon-cyan glow-text-cyan" />
                <div className="flex flex-col">
                  <span className="font-cyber text-[10px] text-text-secondary uppercase">Web Scraped Data</span>
                  <span className="font-mono text-xl font-bold">{gameState.webTokens.toFixed(2)} Billion Tokens</span>
                  <span className="font-mono text-[10px] text-text-muted mt-0.5">
                    Rate: +{dailyScrapingRate.toFixed(1)}B tokens/day {gameState.staffCount === 0 && "(Halted: No Staff)"}
                  </span>
                </div>
              </div>
              <div className="text-right">
                <span className="font-mono text-[10px] text-neon-cyan bg-neon-cyan/10 px-2 py-0.5 rounded border border-neon-cyan/20">
                  Affinity: Base (0.65x)
                </span>
              </div>
            </div>

            {/* Licensed Data Pool */}
            <div className="glass-panel p-4 border-white/5 flex items-center justify-between bg-black/20">
              <div className="flex items-center gap-3">
                <ShoppingBag className="w-8 h-8 text-neon-yellow" />
                <div className="flex flex-col">
                  <span className="font-cyber text-[10px] text-text-secondary uppercase">Licensed Data</span>
                  <span className="font-mono text-xl font-bold">{gameState.licensedTokens.toFixed(2)} Billion Tokens</span>
                  <span className="font-mono text-[10px] text-text-muted mt-0.5">Batch acquisition only</span>
                </div>
              </div>
              <div className="text-right">
                <span className="font-mono text-[10px] text-neon-yellow bg-neon-yellow/10 px-2 py-0.5 rounded border border-neon-yellow/20">
                  Affinity: Clean (0.85x)
                </span>
              </div>
            </div>

            {/* Synthetic Data Pool */}
            <div className="glass-panel p-4 border-white/5 flex items-center justify-between bg-black/20">
              <div className="flex items-center gap-3">
                <Cpu className="w-8 h-8 text-neon-purple glow-text-purple" />
                <div className="flex flex-col">
                  <span className="font-cyber text-[10px] text-text-secondary uppercase">Synthetic Reasoning Data</span>
                  <span className="font-mono text-xl font-bold">{gameState.syntheticTokens.toFixed(2)} Billion Tokens</span>
                  <span className="font-mono text-[10px] text-text-muted mt-0.5">
                    Rate: +{dailySyntheticRate.toFixed(2)}B tokens/day ({activeSynthGpusCount} generating GPU{activeSynthGpusCount !== 1 && "s"})
                  </span>
                </div>
              </div>
              <div className="text-right">
                <span className="font-mono text-[10px] text-neon-purple bg-neon-purple/10 px-2 py-0.5 rounded border border-neon-purple/20">
                  Affinity: Ultra (1.05x-1.25x)
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Buy Licensed Batches & Info */}
      <div className="col-span-12 lg:col-span-6 flex flex-col gap-6">
        {/* Marketplace shop */}
        <div className="glass-panel p-6 border-white/5 flex flex-col gap-4">
          <h3 className="font-cyber font-bold text-xs tracking-widest text-text-secondary uppercase">
            PURCHASE LICENSED TOKEN BATCHES
          </h3>
          <div className="flex flex-col gap-3">
            {[
              { size: "mini" as const, label: "Mini Pack", tokens: "1.0B Tokens", price: 15000 },
              { size: "medium" as const, label: "Medium Pack", tokens: "5.0B Tokens", price: 60000 },
              { size: "enterprise" as const, label: "Enterprise Bundle", tokens: "25.0B Tokens", price: 250000 },
            ].map((pack) => {
              const disabled = gameState.cash < pack.price || gameState.defaultModeDaysRemaining !== null;
              return (
                <div key={pack.size} className="glass-panel p-4 border-white/5 flex items-center justify-between bg-black/20">
                  <div className="flex flex-col">
                    <span className="font-cyber text-xs font-bold text-text-primary">{pack.label}</span>
                    <span className="font-mono text-sm text-neon-cyan mt-0.5">{pack.tokens}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-base font-bold text-text-primary">${pack.price.toLocaleString()}</span>
                    <button
                      onClick={() => handleBuyLicensed(pack.size)}
                      disabled={disabled}
                      className="btn-cyber py-1 px-4 text-[10px]"
                    >
                      ACQUIRE
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Dataset guidance */}
        <div className="glass-panel p-6 border-white/5 flex flex-col gap-4">
          <h3 className="font-cyber font-bold text-xs tracking-widest text-text-secondary uppercase">
            DATASET FOCUS MATRIX
          </h3>
          <div className="flex flex-col gap-3 font-mono text-[11px] text-text-secondary leading-relaxed">
            <div className="flex gap-2">
              <CheckCircle className="w-4 h-4 text-neon-cyan shrink-0" />
              <span>
                <strong>Web Scraped data</strong> is processed automatically by hiring staff. It is great for building high-coverage reasoning baselines but has diminishing returns for specialized math or coding.
              </span>
            </div>
            <div className="flex gap-2">
              <CheckCircle className="w-4 h-4 text-neon-yellow shrink-0" />
              <span>
                <strong>Licensed data</strong> contains curated academic papers, textbook corpora, and mathematical proofs. It provides excellent gains for Math (GSM8k) capability (0.95x modifier).
              </span>
            </div>
            <div className="flex gap-2">
              <CheckCircle className="w-4 h-4 text-neon-purple shrink-0" />
              <span>
                <strong>Synthetic Reasoning data</strong> is generated by dedicating idle GPUs. It simulates reinforcing reasoning chains and provides massive multipliers for Coding (HumanEval, 1.25x modifier).
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
