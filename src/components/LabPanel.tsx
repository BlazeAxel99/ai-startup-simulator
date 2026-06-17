import { useGameStore } from "../store.js";
import { playBeep } from "../audio.js";
import { GPU_CATALOG, FACILITY_CATALOG } from "../catalogs.js";
import { isGpuSupplyShockActive, isRegulatoryAuditActive } from "../reducer.js";
import { Server, Thermometer, ShieldAlert, Cpu, Hammer, Trash2, UserPlus, UserMinus, Plus } from "lucide-react";

export function LabPanel() {
  const gameState = useGameStore((state) => state.gameState);
  const isMuted = useGameStore((state) => state.isMuted);
  const dispatch = useGameStore((state) => state.dispatch);

  const facility = FACILITY_CATALOG[gameState.facilityId];
  
  // Shock checkers
  const isSupplyShock = isGpuSupplyShockActive(gameState.tick);
  const isAudit = isRegulatoryAuditActive(gameState.tick);

  // Compute total current heat & slots
  const totalHeat = gameState.servers.reduce((sum, s) => sum + GPU_CATALOG[s.kind].heatOutputBtu, 0);
  const tempThrottled = totalHeat > facility.coolingCapacityBtu;

  const handleBuyGpu = (kind: "rtx4090" | "h100" | "b200") => {
    playBeep(isMuted);
    const serverId = `gpu-${gameState.servers.length + 1}-${Date.now().toString().slice(-4)}`;
    dispatch({ type: "BuyServer", serverId, kind });
  };

  const handleSellGpu = (serverId: string) => {
    playBeep(isMuted);
    if (confirm("Are you sure you want to decommission and sell this GPU node? You will receive a 50% cash refund.")) {
      dispatch({ type: "SellServer", serverId });
    }
  };

  const handleHireStaff = () => {
    playBeep(isMuted);
    dispatch({ type: "HireStaff" });
  };

  const handleFireStaff = () => {
    playBeep(isMuted);
    dispatch({ type: "FireStaff" });
  };

  const handleUpgradeFacility = () => {
    playBeep(isMuted);
    let cost = gameState.facilityId === "garage" ? 100000 : 500000;
    if (confirm(`Upgrade datacenter to next tier for $${cost.toLocaleString()}?`)) {
      dispatch({ type: "UpgradeFacility" });
    }
  };

  const handleToggleSynthetic = (serverId: string, currentStatus: string) => {
    playBeep(isMuted);
    const setGenerating = currentStatus === "idle";
    dispatch({ type: "SetSyntheticGeneration", serverId, active: setGenerating });
  };

  return (
    <div className="grid grid-cols-12 gap-6 p-6 overflow-y-auto max-h-[calc(100vh-80px)]">
      {/* 1. Datacenter Facility Overview */}
      <div className="col-span-12 lg:col-span-4 flex flex-col gap-6">
        <div className="glass-panel px-6 py-5 flex flex-col gap-4 border-white/5">
          <div className="flex items-center gap-2 border-b border-white/10 pb-3">
            <Cpu className="w-5 h-5 text-neon-cyan" />
            <h2 className="font-cyber font-bold tracking-wider text-sm uppercase">
              FACILITY OPERATIONS
            </h2>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="font-cyber text-[10px] text-text-secondary uppercase">
              Current Location
            </span>
            <span className="font-mono text-lg font-bold text-neon-cyan glow-text-cyan uppercase">
              {facility.name}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-4 my-2 border-t border-b border-white/5 py-4">
            <div>
              <span className="font-cyber text-[9px] text-text-secondary block uppercase">
                RACK SLOTS
              </span>
              <span className="font-mono text-base font-bold">
                {gameState.servers.length} / {facility.maxGpuSlots}
              </span>
            </div>
            <div>
              <span className="font-cyber text-[9px] text-text-secondary block uppercase">
                MAX HEADCOUNT
              </span>
              <span className="font-mono text-base font-bold">
                {gameState.staffCount} / {facility.maxStaff}
              </span>
            </div>
            <div>
              <span className="font-cyber text-[9px] text-text-secondary block uppercase">
                GRID POWER
              </span>
              <span className="font-mono text-base font-bold text-neon-yellow">
                {facility.powerCapacityKw} kW
              </span>
            </div>
            <div>
              <span className="font-cyber text-[9px] text-text-secondary block uppercase">
                COOLING CAP
              </span>
              <span className="font-mono text-base font-bold text-neon-purple">
                {facility.coolingCapacityBtu.toLocaleString()} BTU
              </span>
            </div>
          </div>

          {/* Upgrade Path */}
          {gameState.facilityId !== "dataroom" ? (
            <button
              onClick={handleUpgradeFacility}
              disabled={gameState.cash < (gameState.facilityId === "garage" ? 100000 : 500000)}
              className="btn-cyber btn-cyber-purple w-full py-2.5 flex items-center justify-center gap-2"
            >
              <Hammer className="w-4 h-4" />
              UPGRADE FACILITY (${gameState.facilityId === "garage" ? "100K" : "500K"})
            </button>
          ) : (
            <div className="text-center font-mono text-xs text-neon-green py-2 bg-neon-green/10 border border-neon-green/20 rounded">
              MAX FACILITY TIER REACHED
            </div>
          )}
        </div>

        {/* 2. Staff Management */}
        <div className="glass-panel px-6 py-5 flex flex-col gap-4 border-white/5">
          <div className="flex items-center gap-2 border-b border-white/10 pb-3">
            <UserPlus className="w-5 h-5 text-neon-cyan" />
            <h2 className="font-cyber font-bold tracking-wider text-sm uppercase">
              AI OPERATIONS STAFF
            </h2>
          </div>

          <p className="text-xs text-text-secondary font-mono leading-relaxed">
            Staff clean scraped training data and coordinate GPU clusters. Hired staff earn $6,000/mo.
          </p>

          {isAudit && (
            <div className="p-3 bg-neon-yellow/10 border border-neon-yellow/20 text-neon-yellow font-mono text-[11px] rounded flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>REGULATORY AUDIT ACTIVE: Staff salary increased to $7,200/mo.</span>
            </div>
          )}

          <div className="flex items-center justify-between border-t border-white/5 pt-4">
            <div className="flex flex-col">
              <span className="font-cyber text-[9px] text-text-secondary uppercase">
                HEADCOUNT
              </span>
              <span className="font-mono text-base font-bold text-text-primary">
                {gameState.staffCount} / {facility.maxStaff}
              </span>
            </div>
            <div className="flex gap-2">
              <button
                onClick={handleFireStaff}
                disabled={gameState.staffCount <= 0}
                className="p-2 border border-white/10 rounded hover:border-neon-red hover:bg-neon-red/10 text-text-secondary hover:text-neon-red transition"
                title="Fire Staff"
              >
                <UserMinus className="w-4 h-4" />
              </button>
              <button
                onClick={handleHireStaff}
                disabled={gameState.staffCount >= facility.maxStaff || gameState.cash < 2000}
                className="btn-cyber flex items-center gap-1.5 py-1.5 px-3"
              >
                <Plus className="w-4 h-4" /> HIRE ($2K)
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Hardware Grid & Cooling */}
      <div className="col-span-12 lg:col-span-8 flex flex-col gap-6">
        {/* Warning Banners */}
        {tempThrottled && (
          <div className="w-full bg-neon-red/10 border border-neon-red/30 p-4 rounded-lg flex items-center gap-3 text-neon-red animate-pulse">
            <Thermometer className="w-6 h-6 glow-text-red" />
            <div className="flex flex-col">
              <span className="font-cyber font-bold text-xs tracking-wider uppercase">
                CRITICAL TEMPERATURE: COOLING EXCEEDED
              </span>
              <span className="font-mono text-[11px] text-red-300">
                GPU Heat output ({totalHeat.toLocaleString()} BTU) exceeds cooling limit. All GPU speeds are throttled by 50%.
              </span>
            </div>
          </div>
        )}

        {isSupplyShock && (
          <div className="w-full bg-neon-yellow/10 border border-neon-yellow/30 p-4 rounded-lg flex items-center gap-3 text-neon-yellow">
            <ShieldAlert className="w-6 h-6" />
            <div className="flex flex-col">
              <span className="font-cyber font-bold text-xs tracking-wider uppercase">
                GPU SUPPLY SHOCK DETECTED
              </span>
              <span className="font-mono text-[11px] text-yellow-300">
                Global semiconductor shortages have temporarily inflated GPU purchase Capex costs by +50%.
              </span>
            </div>
          </div>
        )}

        {/* GPU Purchase Shop */}
        <div className="glass-panel p-6 border-white/5 flex flex-col gap-4">
          <h3 className="font-cyber font-bold text-xs tracking-widest text-text-secondary uppercase">
            PROCURE HARDWARE NODES
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {(["rtx4090", "h100", "b200"] as const).map((kind) => {
              const spec = GPU_CATALOG[kind];
              const cost = Math.round(spec.capexCost * (isSupplyShock ? 1.5 : 1));
              const disabled = gameState.cash < cost || gameState.servers.length >= facility.maxGpuSlots;

              return (
                <div key={kind} className="glass-panel p-4 border-white/5 flex flex-col gap-3 justify-between bg-black/20">
                  <div className="flex flex-col">
                    <span className="font-cyber text-[10px] text-neon-cyan font-bold">{spec.name}</span>
                    <span className="font-mono text-xl font-bold mt-1">${cost.toLocaleString()}</span>
                  </div>
                  <div className="font-mono text-[11px] text-text-secondary flex flex-col gap-1 border-t border-white/5 pt-2">
                    <div>Compute: {spec.tflops} TFLOPS</div>
                    <div>Opex: ${spec.monthlyOpex}/mo</div>
                    <div>Power: {spec.activePowerKw}kW (Active)</div>
                    <div>Heat: {spec.heatOutputBtu.toLocaleString()} BTU</div>
                  </div>
                  <button
                    onClick={() => handleBuyGpu(kind)}
                    disabled={disabled}
                    className="btn-cyber w-full py-1.5 text-center mt-2"
                  >
                    PROCURE
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* GPU Nodes Grid */}
        <div className="glass-panel p-6 border-white/5 flex flex-col gap-4">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <h3 className="font-cyber font-bold text-xs tracking-widest text-text-secondary uppercase">
              INSTALLED COMPUTE NODES
            </h3>
            <span className="font-mono text-xs text-text-muted">
              {gameState.servers.length} / {facility.maxGpuSlots} Slots Filled
            </span>
          </div>

          {gameState.servers.length === 0 ? (
            <div className="text-center font-mono text-xs text-text-muted py-8 bg-black/10 border border-dashed border-white/5 rounded">
              No computing nodes installed. Procure a GPU server to begin operations.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {gameState.servers.map((server) => {
                const spec = GPU_CATALOG[server.kind];
                let statusColor = "text-text-muted";
                if (server.status === "training") statusColor = "text-neon-purple glow-text-purple font-bold";
                if (server.status === "generating") statusColor = "text-neon-cyan glow-text-cyan font-bold";
                if (server.status === "serving") statusColor = "text-neon-green font-bold";

                return (
                  <div key={server.id} className="glass-panel p-4 border-white/5 flex items-center justify-between gap-4 bg-black/40 hover:bg-black/60 transition">
                    <div className="flex items-center gap-3">
                      <Server className={`w-6 h-6 ${server.status === "training" ? "text-neon-purple animate-pulse" : server.status === "generating" ? "text-neon-cyan animate-pulse" : "text-text-muted"}`} />
                      <div className="flex flex-col">
                        <span className="font-cyber text-[10px] font-bold">{spec.name}</span>
                        <span className="font-mono text-[9px] text-text-secondary uppercase">ID: {server.id}</span>
                        <span className={`font-mono text-[10px] uppercase mt-1 ${statusColor}`}>
                          STATUS: {server.status}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-2">
                      {server.status === "idle" && (
                        <button
                          onClick={() => handleToggleSynthetic(server.id, server.status)}
                          className="px-2 py-0.5 border border-neon-cyan/20 rounded font-mono text-[9px] hover:bg-neon-cyan/10 text-neon-cyan transition"
                        >
                          RUN SYNTH
                        </button>
                      )}
                      {server.status === "generating" && (
                        <button
                          onClick={() => handleToggleSynthetic(server.id, server.status)}
                          className="px-2 py-0.5 border border-neon-purple/20 rounded font-mono text-[9px] hover:bg-neon-purple/10 text-neon-purple transition"
                        >
                          STOP SYNTH
                        </button>
                      )}

                      <button
                        onClick={() => handleSellGpu(server.id)}
                        className="p-1 text-text-muted hover:text-neon-red transition rounded hover:bg-white/5"
                        title="Sell GPU Node"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
