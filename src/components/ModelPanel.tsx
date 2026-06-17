import { useGameStore } from "../store.js";
import { Cpu, Award, AlertTriangle } from "lucide-react";

export function ModelPanel() {
  const gameState = useGameStore((state) => state.gameState);

  const getModelDeployment = (modelId: string) => {
    return gameState.contracts.find((c) => c.deployedModelId === modelId);
  };

  return (
    <div className="flex flex-col gap-6 p-6 overflow-y-auto max-h-[calc(100vh-80px)]">
      <div className="flex items-center gap-2 border-b border-white/10 pb-3">
        <Award className="w-5 h-5 text-neon-cyan" />
        <h2 className="font-cyber font-bold tracking-wider text-sm uppercase">
          MODEL INVENTORY
        </h2>
      </div>

      {gameState.models.length === 0 ? (
        <div className="text-center font-mono text-xs text-text-muted py-12 glass-panel border-white/5">
          No trained models found. Navigate to the Training Center to launch a training run.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {gameState.models.map((model) => {
            const deployment = getModelDeployment(model.id);
            
            // Calculate 3% monthly depreciation
            const ageMonths = gameState.tick - model.completedAtTick;
            const deprecFactor = Math.pow(0.97, ageMonths);
            
            const effReasoning = Math.round(model.capabilities.reasoning * deprecFactor);
            const effCoding = Math.round(model.capabilities.coding * deprecFactor);
            const effMath = Math.round(model.capabilities.math * deprecFactor);

            return (
              <div key={model.id} className="glass-panel p-5 border-white/5 flex flex-col gap-4 bg-black/30">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <Cpu className="w-8 h-8 text-neon-cyan glow-text-cyan" />
                    <div className="flex flex-col">
                      <span className="font-cyber text-sm font-bold text-text-primary">{model.name}</span>
                      <span className="font-mono text-[9px] text-text-secondary uppercase">
                        Size: {model.checkpointId} | Age: {ageMonths} Months
                      </span>
                    </div>
                  </div>

                  {deployment ? (
                    <span className="px-2 py-0.5 bg-neon-green/10 border border-neon-green/20 text-neon-green font-mono text-[9px] rounded uppercase">
                      Active: {deployment.offer.tierId} API
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 bg-white/5 border border-white/10 text-text-secondary font-mono text-[9px] rounded uppercase">
                      INVENTORY
                    </span>
                  )}
                </div>

                {/* Score stats */}
                <div className="flex flex-col gap-3 border-t border-white/5 pt-4">
                  {/* Reasoning */}
                  <div className="flex flex-col gap-1">
                    <div className="flex justify-between font-mono text-[10px] text-text-secondary">
                      <span>REASONING (MMLU)</span>
                      <span>
                        {effReasoning} <span className="text-text-muted">({model.capabilities.reasoning})</span>
                      </span>
                    </div>
                    <div className="w-full bg-white/5 rounded-sm h-2 overflow-hidden border border-white/5">
                      <div
                        className="h-full bg-neon-cyan shadow-[0_0_5px_rgba(0,243,255,0.4)]"
                        style={{ width: `${effReasoning}%` }}
                      />
                    </div>
                  </div>

                  {/* Coding */}
                  <div className="flex flex-col gap-1">
                    <div className="flex justify-between font-mono text-[10px] text-text-secondary">
                      <span>CODING (HUMAN_EVAL)</span>
                      <span>
                        {effCoding} <span className="text-text-muted">({model.capabilities.coding})</span>
                      </span>
                    </div>
                    <div className="w-full bg-white/5 rounded-sm h-2 overflow-hidden border border-white/5">
                      <div
                        className="h-full bg-neon-purple shadow-[0_0_5px_rgba(181,0,255,0.4)]"
                        style={{ width: `${effCoding}%` }}
                      />
                    </div>
                  </div>

                  {/* Math */}
                  <div className="flex flex-col gap-1">
                    <div className="flex justify-between font-mono text-[10px] text-text-secondary">
                      <span>MATHEMATICS (GSM8K)</span>
                      <span>
                        {effMath} <span className="text-text-muted">({model.capabilities.math})</span>
                      </span>
                    </div>
                    <div className="w-full bg-white/5 rounded-sm h-2 overflow-hidden border border-white/5">
                      <div
                        className="h-full bg-neon-yellow"
                        style={{ width: `${effMath}%` }}
                      />
                    </div>
                  </div>
                </div>

                {ageMonths > 0 && (
                  <div className="flex items-center gap-1.5 font-mono text-[9px] text-text-muted border-t border-white/5 pt-2">
                    <AlertTriangle className="w-3.5 h-3.5 text-neon-yellow shrink-0" />
                    <span>Scores depreciating at -3%/month. Original capabilities shown in brackets.</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
