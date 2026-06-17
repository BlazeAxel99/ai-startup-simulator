import { useState } from "react";
import { useGameStore } from "../store.js";
import { playBeep } from "../audio.js";
import { ChevronRight, XCircle } from "lucide-react";

export function MarketPanel() {
  const gameState = useGameStore((state) => state.gameState);
  const isMuted = useGameStore((state) => state.isMuted);
  const dispatch = useGameStore((state) => state.dispatch);

  const [selectedModelForOffer, setSelectedModelForOffer] = useState<Record<string, string>>({});

  const repMultiplier = 0.5 + 0.01 * gameState.reputation;

  const handleAcceptContract = (offerId: string) => {
    playBeep(isMuted);
    const modelId = selectedModelForOffer[offerId];
    if (!modelId) return;
    dispatch({ type: "AcceptContract", offerId, modelId });
  };

  const handleCancelContract = (contractId: string) => {
    playBeep(isMuted);
    if (confirm("Cancel this contract? This will release the model but stop all monthly recurring revenues.")) {
      dispatch({ type: "CancelContract", contractId });
    }
  };

  // Get available models that meet requirements for a specific offer
  const getEligibleModelsForOffer = (offer: any) => {
    return gameState.models.filter((model) => {
      // Check if already deployed
      const isDeployed = gameState.contracts.some((c) => c.deployedModelId === model.id);
      if (isDeployed) return false;

      // Apply depreciation
      const ageMonths = gameState.tick - model.completedAtTick;
      const deprecFactor = Math.pow(0.97, ageMonths);
      
      const effReasoning = model.capabilities.reasoning * deprecFactor;
      const effCoding = model.capabilities.coding * deprecFactor;
      const effMath = model.capabilities.math * deprecFactor;

      return (
        effReasoning >= offer.minReasoning &&
        effCoding >= offer.minCoding &&
        effMath >= offer.minMath
      );
    });
  };

  return (
    <div className="grid grid-cols-12 gap-6 p-6 overflow-y-auto max-h-[calc(100vh-80px)] font-mono text-xs">
      {/* 1. Active Contracts */}
      <div className="col-span-12 lg:col-span-6 flex flex-col gap-6">
        <div className="glass-panel p-6 border-white/5 flex flex-col gap-4">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <h2 className="font-cyber font-bold tracking-wider text-sm text-neon-cyan uppercase">
              ACTIVE API CONTRACTS ({gameState.contracts.length}/5)
            </h2>
          </div>

          {gameState.contracts.length === 0 ? (
            <div className="text-center text-text-muted py-12 bg-black/10 border border-white/5 rounded">
              No active hosting contracts. Match models with market offers to begin generating recurring revenues.
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {gameState.contracts.map((contract) => {
                const model = gameState.models.find((m) => m.id === contract.deployedModelId);
                const payout = Math.round(contract.offer.monthlyPayout * repMultiplier);

                return (
                  <div key={contract.id} className="glass-panel p-4 border-white/5 flex flex-col gap-3 bg-black/40">
                    <div className="flex items-start justify-between">
                      <div className="flex flex-col">
                        <span className="font-cyber text-xs font-bold text-text-primary">{contract.offer.name}</span>
                        <span className="text-[10px] text-text-secondary mt-0.5">
                          Tier: {contract.offer.tierId} API | Term: {contract.monthsActive}/{contract.offer.durationMonths} Months
                        </span>
                      </div>
                      <button
                        onClick={() => handleCancelContract(contract.id)}
                        className="p-1 text-text-muted hover:text-neon-red transition rounded hover:bg-white/5"
                        title="Cancel Contract"
                      >
                        <XCircle className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between border-t border-white/5 pt-3 text-[11px]">
                      <div>
                        <span className="text-text-muted">HOSTED MODEL: </span>
                        <span className="text-neon-cyan font-bold">{model?.name || "RETIRED / ERROR"}</span>
                      </div>
                      <div className="text-right">
                        <span className="text-text-muted">RECURRING REVENUE: </span>
                        <span className="text-neon-green font-bold">${payout.toLocaleString()}/mo</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* 2. Open Market Offers */}
      <div className="col-span-12 lg:col-span-6 flex flex-col gap-6">
        <div className="glass-panel p-6 border-white/5 flex flex-col gap-4">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <h2 className="font-cyber font-bold tracking-wider text-sm text-neon-purple uppercase">
              CLIENT MARKETPLACE OFFERS
            </h2>
            <span className="text-[10px] text-text-muted">
              Reputation Payout Scale: {(repMultiplier * 100).toFixed(0)}%
            </span>
          </div>

          <div className="flex flex-col gap-4">
            {gameState.contractMarket.map((offer) => {
              const eligibleModels = getEligibleModelsForOffer(offer);
              const selectedModelId = selectedModelForOffer[offer.id] || "";
              const payout = Math.round(offer.monthlyPayout * repMultiplier);

              return (
                <div key={offer.id} className="glass-panel p-4 border-white/5 flex flex-col gap-3 bg-black/20 hover:bg-black/30 transition">
                  <div className="flex justify-between items-start">
                    <div className="flex flex-col">
                      <span className="font-cyber text-xs font-bold text-text-primary">{offer.name}</span>
                      <span className="text-[10px] text-text-secondary mt-0.5">Tier: {offer.tierId} API</span>
                    </div>
                    <div className="text-right">
                      <span className="text-neon-green font-bold text-sm">${payout.toLocaleString()}/mo</span>
                      <span className="text-[9px] text-text-muted block">{offer.durationMonths} Months term</span>
                    </div>
                  </div>

                  {/* Requirements checklist */}
                  <div className="bg-black/30 p-2.5 rounded border border-white/5 flex flex-col gap-1.5 text-[10px] text-text-secondary">
                    <span className="font-cyber text-[8px] tracking-widest text-text-muted uppercase">Minimum SLA Thresholds:</span>
                    <div className="flex flex-wrap gap-x-4">
                      {offer.minReasoning > 0 && (
                        <span>Reasoning (MMLU): <strong className="text-neon-cyan font-bold">&gt;={offer.minReasoning}</strong></span>
                      )}
                      {offer.minCoding > 0 && (
                        <span>Coding (HumanEval): <strong className="text-neon-purple font-bold">&gt;={offer.minCoding}</strong></span>
                      )}
                      {offer.minMath > 0 && (
                        <span>Math (GSM8k): <strong className="text-neon-yellow font-bold">&gt;={offer.minMath}</strong></span>
                      )}
                    </div>
                  </div>

                  {/* Model assignment dropdown */}
                  <div className="flex items-center gap-3 mt-1">
                    <div className="flex-1">
                      {eligibleModels.length === 0 ? (
                        <span className="text-neon-red text-[10px] font-mono block py-1.5">
                          No compatible models available in inventory.
                        </span>
                      ) : (
                        <select
                          value={selectedModelId}
                          onChange={(e) =>
                            setSelectedModelForOffer({
                              ...selectedModelForOffer,
                              [offer.id]: e.target.value,
                            })
                          }
                          className="bg-black/50 border border-white/10 px-3 py-1.5 rounded text-[11px] text-text-primary font-mono outline-none w-full focus:border-neon-cyan transition"
                        >
                          <option value="">Select Deployable Model...</option>
                          {eligibleModels.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.name} (R: {Math.round(m.capabilities.reasoning)}, C: {Math.round(m.capabilities.coding)}, M: {Math.round(m.capabilities.math)})
                            </option>
                          ))}
                        </select>
                      )}
                    </div>

                    <button
                      onClick={() => handleAcceptContract(offer.id)}
                      disabled={!selectedModelId || gameState.contracts.length >= 5}
                      className="btn-cyber flex items-center gap-1 py-1.5 px-3 text-[10px]"
                    >
                      DEPLOY <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
