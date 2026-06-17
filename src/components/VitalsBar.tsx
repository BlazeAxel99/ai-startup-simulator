import { useGameStore } from "../store.js";
import { playBeep } from "../audio.js";
import { FACILITY_CATALOG } from "../catalogs.js";
import { Pause, Volume2, VolumeX, Users, Zap, DollarSign, Calendar, Flame } from "lucide-react";

export function VitalsBar() {
  const gameState = useGameStore((state) => state.gameState);
  const gameSpeed = useGameStore((state) => state.gameSpeed);
  const isMuted = useGameStore((state) => state.isMuted);
  const setGameSpeed = useGameStore((state) => state.setGameSpeed);
  const toggleMute = useGameStore((state) => state.toggleMute);
  const handleSpeedChange = (speed: "paused" | "slow" | "normal" | "hyper") => {
    playBeep(isMuted);
    setGameSpeed(speed);
  };

  // Calculate total cluster TFLOPS
  const totalTflops = gameState.servers.reduce((sum, s) => {
    if (s.status === "training" || s.status === "generating") {
      return sum + (s.kind === "rtx4090" ? 80 : s.kind === "h100" ? 700 : 1800);
    }
    return sum; // Idle TFLOPS are not actively computing
  }, 0);
  
  const totalCapacityTflops = gameState.servers.reduce((sum, s) => {
    return sum + (s.kind === "rtx4090" ? 80 : s.kind === "h100" ? 700 : 1800);
  }, 0);

  // Calculate monthly facility opex + salaries + daily pending bills estimate
  const facilityOpex = FACILITY_CATALOG[gameState.facilityId].monthlyOpex;
  const staffSalary = gameState.staffCount * 6000;
  const monthlyOpexEstimate = facilityOpex + staffSalary;

  return (
    <header className="w-full glass-panel-neon border-b border-cyan-500/20 px-6 py-4 flex items-center justify-between gap-6 z-50">
      {/* Brand logo */}
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 rounded bg-gradient-to-tr from-cyan-500 to-purple-600 flex items-center justify-center font-cyber font-black text-xl text-black shadow-[0_0_15px_rgba(0,243,255,0.4)]">
          Σ
        </div>
        <div className="flex flex-col">
          <h1 className="font-cyber font-black text-base tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-neon-cyan to-neon-purple uppercase">
            AI STARTUP SIM
          </h1>
          <span className="font-mono text-[9px] text-text-secondary tracking-widest uppercase -mt-1">
            GPU Tycoon Edition v1.0
          </span>
        </div>
      </div>

      {/* Date and Speed Controls */}
      <div className="flex items-center gap-6 glass-panel px-4 py-2 border-white/5">
        <div className="flex items-center gap-2 font-mono text-xs text-text-primary">
          <Calendar className="w-3.5 h-3.5 text-neon-cyan" />
          <span>MONTH</span>
          <span className="font-bold text-neon-cyan text-sm">{gameState.tick}</span>
          <span className="text-text-muted">|</span>
          <span>DAY</span>
          <span className="font-bold text-neon-cyan text-sm">{gameState.subtick}</span>
        </div>

        <div className="flex items-center gap-1.5 border-l border-white/10 pl-6">
          <button
            onClick={() => handleSpeedChange("paused")}
            className={`p-1.5 rounded transition ${gameSpeed === "paused" ? "bg-neon-cyan/20 text-neon-cyan" : "text-text-muted hover:text-text-primary"}`}
            title="Pause Clock"
          >
            <Pause className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => handleSpeedChange("slow")}
            className={`px-2 py-0.5 rounded text-[10px] font-mono transition ${gameSpeed === "slow" ? "bg-neon-cyan/20 text-neon-cyan" : "text-text-muted hover:text-text-primary"}`}
          >
            1x
          </button>
          <button
            onClick={() => handleSpeedChange("normal")}
            className={`px-2 py-0.5 rounded text-[10px] font-mono transition ${gameSpeed === "normal" ? "bg-neon-cyan/20 text-neon-cyan" : "text-text-muted hover:text-text-primary"}`}
          >
            2x
          </button>
          <button
            onClick={() => handleSpeedChange("hyper")}
            className={`px-2 py-0.5 rounded text-[10px] font-mono transition ${gameSpeed === "hyper" ? "bg-neon-cyan/20 text-neon-cyan" : "text-text-muted hover:text-text-primary"}`}
          >
            4x
          </button>
        </div>
      </div>

      {/* Finances / Vitals Display */}
      <div className="flex items-center gap-8 flex-1 justify-end">
        {/* Cash balance */}
        <div className="flex flex-col items-end">
          <span className="font-cyber text-[9px] text-text-secondary uppercase tracking-widest">
            VALUATION CASH
          </span>
          <div className="flex items-center gap-1">
            <DollarSign className={`w-4 h-4 ${gameState.cash < 0 ? "text-neon-red glow-text-red" : "text-neon-green"}`} />
            <span className={`font-mono font-bold text-lg ${gameState.cash < 0 ? "text-neon-red glow-text-red" : "text-text-primary"}`}>
              {gameState.cash.toLocaleString()}
            </span>
            {gameState.defaultModeDaysRemaining !== null && (
              <span className="font-mono text-xs text-neon-red ml-2 bg-neon-red/10 px-1.5 py-0.5 rounded animate-pulse">
                DEFAULT: {gameState.defaultModeDaysRemaining} DAYS LEFT
              </span>
            )}
          </div>
        </div>

        {/* OPEX */}
        <div className="flex flex-col items-end border-l border-white/5 pl-8">
          <span className="font-cyber text-[9px] text-text-secondary uppercase tracking-widest">
            OPEX SURCHARGE
          </span>
          <div className="flex items-center gap-1 font-mono text-sm text-text-primary">
            <Flame className="w-3.5 h-3.5 text-neon-purple" />
            <span>${monthlyOpexEstimate.toLocaleString()}/mo</span>
            <span className="text-text-muted text-xs">
              (+${Math.round(gameState.pendingBills)} accrued)
            </span>
          </div>
        </div>

        {/* Compute Power */}
        <div className="flex flex-col items-end border-l border-white/5 pl-8">
          <span className="font-cyber text-[9px] text-text-secondary uppercase tracking-widest">
            COMPUTE LOAD
          </span>
          <div className="flex items-center gap-1 font-mono text-sm text-text-primary">
            <Zap className="w-3.5 h-3.5 text-neon-cyan" />
            <span>{totalTflops}/{totalCapacityTflops} TFLOPS</span>
          </div>
        </div>

        {/* Staff Hired */}
        <div className="flex flex-col items-end border-l border-white/5 pl-8">
          <span className="font-cyber text-[9px] text-text-secondary uppercase tracking-widest">
            HEADCOUNT
          </span>
          <div className="flex items-center gap-1 font-mono text-sm text-text-primary">
            <Users className="w-3.5 h-3.5 text-text-secondary" />
            <span>{gameState.staffCount} Staff</span>
          </div>
        </div>

        {/* Volume Controls */}
        <div className="border-l border-white/5 pl-6 flex items-center">
          <button
            onClick={() => toggleMute()}
            className="p-2 bg-white/5 hover:bg-white/10 rounded-full transition text-text-secondary hover:text-text-primary"
          >
            {isMuted ? <VolumeX className="w-4 h-4 text-neon-red" /> : <Volume2 className="w-4 h-4 text-neon-cyan" />}
          </button>
        </div>
      </div>
    </header>
  );
}
