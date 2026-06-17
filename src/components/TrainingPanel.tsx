import { useState, useEffect, useRef } from "react";
import { useGameStore } from "../store.js";
import { playBeep, playDivergenceSound } from "../audio.js";
import { CHECKPOINT_CATALOG, GPU_CATALOG } from "../catalogs.js";
import { computeOptimalLearningRate, computeDailyTokenThroughput } from "../formulas.js";
import { Cpu, Terminal, Play, AlertCircle, Trash2, ShieldAlert } from "lucide-react";

export function TrainingPanel() {
  const gameState = useGameStore((state) => state.gameState);
  const isMuted = useGameStore((state) => state.isMuted);
  const consoleLogs = useGameStore((state) => state.consoleLogs);
  const dispatch = useGameStore((state) => state.dispatch);

  const activeRun = gameState.activeRun;
  const consoleEndRef = useRef<HTMLDivElement>(null);

  // New training run form inputs
  const [modelName, setModelName] = useState("Aether-v1");
  const [checkpointId, setCheckpointId] = useState("125M");
  const [datasetSize, setDatasetSize] = useState(2.0);
  const [webPercent, setWebPercent] = useState(100);
  const [licensedPercent, setLicensedPercent] = useState(0);
  const [syntheticPercent, setSyntheticPercent] = useState(0);
  const [learningRate, setLearningRate] = useState(0.0015);

  const checkpoint = CHECKPOINT_CATALOG[checkpointId];
  const optimalLr = computeOptimalLearningRate(checkpoint?.parameters || 0.125);
  const isDangerLr = learningRate > 2 * optimalLr;

  // Auto scroll terminal logs
  useEffect(() => {
    if (consoleEndRef.current) {
      consoleEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [consoleLogs]);

  // Adjust composition percentages to ensure they sum to 100%
  const handlePercentChange = (type: "web" | "licensed" | "synthetic", value: number) => {
    if (type === "web") {
      setWebPercent(value);
      const remaining = 100 - value;
      // distribute remaining
      const half = Math.floor(remaining / 2);
      setLicensedPercent(half);
      setSyntheticPercent(remaining - half);
    } else if (type === "licensed") {
      setLicensedPercent(value);
      const remaining = 100 - value;
      const half = Math.floor(remaining / 2);
      setWebPercent(half);
      setSyntheticPercent(remaining - half);
    } else {
      setSyntheticPercent(value);
      const remaining = 100 - value;
      const half = Math.floor(remaining / 2);
      setWebPercent(half);
      setLicensedPercent(remaining - half);
    }
  };

  // Synchronize divergence sound
  useEffect(() => {
    if (activeRun && activeRun.status === "diverged") {
      playDivergenceSound(isMuted);
    }
  }, [activeRun?.status]);

  // Calculate resources required vs inventory
  const webReq = (datasetSize * webPercent) / 100;
  const licReq = (datasetSize * licensedPercent) / 100;
  const synReq = (datasetSize * syntheticPercent) / 100;

  const hasTokens =
    gameState.webTokens >= webReq &&
    gameState.licensedTokens >= licReq &&
    gameState.syntheticTokens >= synReq;

  // Calculate training speeds
  let activeClusterTflops = 0;
  let totalHeat = 0;
  for (const server of gameState.servers) {
    totalHeat += GPU_CATALOG[server.kind].heatOutputBtu;
    if (server.status === "idle" || (activeRun && server.assignedToRunId === activeRun.id)) {
      activeClusterTflops += GPU_CATALOG[server.kind].tflops;
    }
  }

  const isThrottled = totalHeat > 30000; // Simplified cooling threshold or can read from facility specs
  if (isThrottled) {
    activeClusterTflops *= 0.5;
  }

  const tokensPerDay = activeRun
    ? computeDailyTokenThroughput(
        gameState.servers.reduce((sum, s) => s.assignedToRunId === activeRun.id ? sum + GPU_CATALOG[s.kind].tflops : sum, 0) * (isThrottled ? 0.5 : 1),
        CHECKPOINT_CATALOG[activeRun.checkpointId].parameters
      )
    : computeDailyTokenThroughput(activeClusterTflops, checkpoint.parameters);

  const daysEstimated = Math.ceil(datasetSize / Math.max(0.01, tokensPerDay));

  const handleStartTraining = () => {
    playBeep(isMuted);
    const runId = `run-${Date.now().toString().slice(-4)}`;
    dispatch({
      type: "StartTraining",
      runId,
      modelName,
      checkpointId,
      datasetSize,
      composition: {
        webPercent,
        licensedPercent,
        syntheticPercent,
      },
      learningRate,
    });
  };

  const handleAbortTraining = () => {
    playBeep(isMuted);
    if (confirm("Abort training? This will discard all training progress and wipe the model run.")) {
      dispatch({ type: "AbortTraining" });
    }
  };

  const handleUnlockCheckpoint = (id: string) => {
    playBeep(isMuted);
    dispatch({ type: "UnlockCheckpoint", checkpointId: id });
  };

  // Custom SVG path drawing logic for training loss
  const renderLossPath = () => {
    if (!activeRun || activeRun.lossHistory.length === 0) return { line: "", fill: "" };

    const width = 600;
    const height = 180;
    const padding = 10;
    const chartW = width - padding * 2;
    const chartH = height - padding * 2;

    const maxLoss = 10;
    const minLoss = 1.69;
    const range = maxLoss - minLoss;

    const points = activeRun.lossHistory.map((val, idx) => {
      const x = padding + (idx / Math.max(1, activeRun.lossHistory.length - 1)) * chartW;
      const y = padding + chartH - ((val - minLoss) / range) * chartH;
      return { x, y };
    });

    const linePath = `M ${points.map((p) => `${p.x},${p.y}`).join(" L ")}`;
    const fillPath = `${linePath} L ${points[points.length - 1].x},${height - padding} L ${points[0].x},${height - padding} Z`;

    return { line: linePath, fill: fillPath };
  };

  const svgPaths = renderLossPath();

  return (
    <div className="grid grid-cols-12 gap-6 p-6 overflow-y-auto max-h-[calc(100vh-80px)]">
      {/* LEFT: Setup / Monitor */}
      <div className="col-span-12 lg:col-span-8 flex flex-col gap-6">
        {activeRun === null ? (
          /* START TRAINING DIALOG */
          <div className="glass-panel p-6 border-white/5 flex flex-col gap-5">
            <div className="flex items-center gap-2 border-b border-white/10 pb-3">
              <Cpu className="w-5 h-5 text-neon-cyan" />
              <h2 className="font-cyber font-bold tracking-wider text-sm uppercase">
                LAUNCH TRAINING INSTANCE
              </h2>
            </div>

            {/* Model Name & Checkpoint selection */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="font-cyber text-[10px] text-text-secondary uppercase">
                  Model Identifier
                </label>
                <input
                  type="text"
                  value={modelName}
                  onChange={(e) => setModelName(e.target.value)}
                  className="bg-black/40 border border-white/10 px-3 py-2 rounded text-sm text-text-primary font-mono outline-none focus:border-neon-cyan transition"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="font-cyber text-[10px] text-text-secondary uppercase">
                  Parameter Checkpoint
                </label>
                <select
                  value={checkpointId}
                  onChange={(e) => {
                    setCheckpointId(e.target.value);
                    setDatasetSize(CHECKPOINT_CATALOG[e.target.value].minDataRequired);
                  }}
                  className="bg-black/40 border border-white/10 px-3 py-2 rounded text-sm text-text-primary font-mono outline-none focus:border-neon-cyan transition"
                >
                  {Object.values(CHECKPOINT_CATALOG).map((cp) => (
                    <option
                      key={cp.id}
                      value={cp.id}
                      disabled={!gameState.unlockedCheckpoints.includes(cp.id)}
                    >
                      {cp.name} {!gameState.unlockedCheckpoints.includes(cp.id) && `[Locked: $${cp.unlockCost.toLocaleString()}]`}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Locked Checkpoint helper */}
            <div className="flex flex-wrap gap-2 py-2">
              {Object.values(CHECKPOINT_CATALOG).map((cp) => {
                const isUnlocked = gameState.unlockedCheckpoints.includes(cp.id);
                if (isUnlocked) return null;
                return (
                  <button
                    key={cp.id}
                    onClick={() => handleUnlockCheckpoint(cp.id)}
                    disabled={gameState.cash < cp.unlockCost}
                    className="px-2.5 py-1 border border-neon-purple/20 bg-neon-purple/5 hover:bg-neon-purple/20 rounded font-mono text-[10px] text-neon-purple transition disabled:opacity-50"
                  >
                    Unlock {cp.id} Checkpoint (${cp.unlockCost.toLocaleString()})
                  </button>
                );
              })}
            </div>

            {/* Dataset size slider */}
            <div className="flex flex-col gap-2 border-t border-white/5 pt-4">
              <div className="flex items-center justify-between font-mono text-xs">
                <span className="font-cyber text-[10px] text-text-secondary uppercase">Dataset Volume</span>
                <span className="text-neon-cyan font-bold">{datasetSize.toFixed(1)} Billion Tokens</span>
              </div>
              <input
                type="range"
                min={checkpoint.minDataRequired}
                max={checkpoint.minDataRequired * 5}
                step={0.5}
                value={datasetSize}
                onChange={(e) => setDatasetSize(parseFloat(e.target.value))}
                className="w-full accent-neon-cyan"
              />
              <span className="font-mono text-[9px] text-text-muted">
                Minimum dataset requirement for {checkpoint.id} is {checkpoint.minDataRequired}B tokens (higher datasets lower minimum loss).
              </span>
            </div>

            {/* Dataset Composition Sliders */}
            <div className="flex flex-col gap-4 border-t border-white/5 pt-4">
              <span className="font-cyber text-[10px] text-text-secondary uppercase">Dataset Composition Mix</span>

              {/* Web % */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between font-mono text-xs text-text-secondary">
                  <span>Web Scraping Mix</span>
                  <span className="text-neon-cyan font-bold">{webPercent}% ({webReq.toFixed(1)}B tokens)</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={webPercent}
                  onChange={(e) => handlePercentChange("web", parseInt(e.target.value))}
                  className="w-full accent-neon-cyan"
                />
                <span className="font-mono text-[9px] text-text-muted">
                  Scraped inventory available: {gameState.webTokens.toFixed(1)}B tokens
                </span>
              </div>

              {/* Licensed % */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between font-mono text-xs text-text-secondary">
                  <span>Licensed Academics Mix</span>
                  <span className="text-neon-yellow font-bold">{licensedPercent}% ({licReq.toFixed(1)}B tokens)</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={licensedPercent}
                  onChange={(e) => handlePercentChange("licensed", parseInt(e.target.value))}
                  className="w-full accent-neon-yellow"
                />
                <span className="font-mono text-[9px] text-text-muted">
                  Licensed inventory available: {gameState.licensedTokens.toFixed(1)}B tokens
                </span>
              </div>

              {/* Synthetic % */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between font-mono text-xs text-text-secondary">
                  <span>Synthetic Reasoning Mix</span>
                  <span className="text-neon-purple font-bold">{syntheticPercent}% ({synReq.toFixed(1)}B tokens)</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={syntheticPercent}
                  onChange={(e) => handlePercentChange("synthetic", parseInt(e.target.value))}
                  className="w-full accent-neon-purple"
                />
                <span className="font-mono text-[9px] text-text-muted">
                  Synthetic inventory available: {gameState.syntheticTokens.toFixed(1)}B tokens
                </span>
              </div>
            </div>

            {/* Learning Rate dial */}
            <div className="flex flex-col gap-2 border-t border-white/5 pt-4">
              <div className="flex items-center justify-between font-mono text-xs">
                <span className="font-cyber text-[10px] text-text-secondary uppercase">Learning Rate</span>
                <span className="text-neon-yellow font-bold">{learningRate.toFixed(5)}</span>
              </div>
              <input
                type="range"
                min={0.0001}
                max={0.008}
                step={0.0001}
                value={learningRate}
                onChange={(e) => setLearningRate(parseFloat(e.target.value))}
                className="w-full accent-neon-yellow"
              />
              <div className="flex items-center justify-between font-mono text-[9px] text-text-muted mt-1">
                <span>Optimal LR: {optimalLr.toFixed(5)}</span>
                {isDangerLr && (
                  <span className="text-neon-red font-bold animate-pulse flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5" /> DIVERGENCE CHANCE DETECTED
                  </span>
                )}
              </div>
            </div>

            {/* Start Button & Checks */}
            <div className="border-t border-white/5 pt-5 flex items-center justify-between gap-4">
              <div className="flex flex-col text-left">
                <span className="font-mono text-xs text-text-secondary">
                  Est. Training Duration: <span className="text-neon-cyan font-bold">{daysEstimated} Days</span>
                </span>
                {!hasTokens && (
                  <span className="font-mono text-[10px] text-neon-red mt-0.5">
                    Insufficient dataset tokens in inventory for this mix.
                  </span>
                )}
              </div>
              <button
                onClick={handleStartTraining}
                disabled={!hasTokens || gameState.cash < 0 || gameState.servers.length === 0}
                className="btn-cyber flex items-center gap-2 px-8 py-3 text-sm"
              >
                <Play className="w-4 h-4" /> START RUN
              </button>
            </div>
          </div>
        ) : (
          /* TRAINING ACTIVE MONITOR */
          <div className="glass-panel p-6 border-white/5 flex flex-col gap-6">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-3">
                <div className="w-2.5 h-2.5 rounded-full bg-neon-purple animate-pulse shadow-[0_0_8px_rgba(181,0,255,0.8)]" />
                <h2 className="font-cyber font-bold tracking-wider text-sm uppercase">
                  TRAINING RUN MONITOR
                </h2>
              </div>
              {activeRun.status === "running" ? (
                <button
                  onClick={handleAbortTraining}
                  className="px-3 py-1 border border-neon-red/30 hover:border-neon-red hover:bg-neon-red/10 rounded font-mono text-[10px] text-neon-red flex items-center gap-1.5 transition"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Abort
                </button>
              ) : (
                <button
                  onClick={handleAbortTraining}
                  className="px-3 py-1 border border-text-muted hover:border-text-primary rounded font-mono text-[10px] text-text-secondary transition"
                >
                  Discard Run
                </button>
              )}
            </div>

            {/* Active Model Name */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 bg-black/20 p-4 rounded-lg border border-white/5">
              <div>
                <span className="font-cyber text-[9px] text-text-secondary block uppercase">Model Name</span>
                <span className="font-mono text-sm font-bold">{activeRun.modelName}</span>
              </div>
              <div>
                <span className="font-cyber text-[9px] text-text-secondary block uppercase">Checkpoint</span>
                <span className="font-mono text-sm font-bold text-neon-cyan">{activeRun.checkpointId}</span>
              </div>
              <div>
                <span className="font-cyber text-[9px] text-text-secondary block uppercase">Current Loss</span>
                <span className={`font-mono text-sm font-bold ${activeRun.status === "diverged" ? "text-neon-red" : "text-neon-green"}`}>
                  {isNaN(activeRun.currentLoss) ? "NaN" : activeRun.currentLoss.toFixed(4)}
                </span>
              </div>
              <div>
                <span className="font-cyber text-[9px] text-text-secondary block uppercase">Duration</span>
                <span className="font-mono text-sm font-bold">{activeRun.daysTrained} Days</span>
              </div>
            </div>

            {/* Warnings */}
            {activeRun.status === "diverged" && (
              <div className="p-4 bg-neon-red/10 border border-neon-red/30 text-neon-red rounded flex items-start gap-3">
                <ShieldAlert className="w-5 h-5 shrink-0 animate-bounce" />
                <div className="flex flex-col gap-0.5">
                  <span className="font-cyber font-bold text-xs tracking-wider uppercase">GRADIENT DIVERGENCE ENCOUNTERED</span>
                  <span className="font-mono text-[11px] text-red-300">
                    Loss values exploded to NaN. The neural configuration was unstable. Discard the run and try again with a lower Learning Rate.
                  </span>
                </div>
              </div>
            )}

            {/* Progress bar */}
            {activeRun.status === "running" && (
              <div className="flex flex-col gap-2">
                <div className="flex justify-between font-mono text-[10px] text-text-secondary">
                  <span>TOKENS PROCESSED</span>
                  <span>{activeRun.tokensProcessed.toFixed(2)}B / {activeRun.tokensTotal.toFixed(2)}B</span>
                </div>
                <div className="w-full bg-white/5 rounded h-3 overflow-hidden border border-white/10 relative">
                  <div
                    className="h-full bg-gradient-to-r from-neon-purple to-neon-cyan shadow-[0_0_10px_rgba(0,243,255,0.4)] transition-all duration-300"
                    style={{ width: `${(activeRun.tokensProcessed / activeRun.tokensTotal) * 100}%` }}
                  />
                </div>
              </div>
            )}

            {/* SVG LOSS CHART */}
            <div className="flex flex-col gap-2">
              <span className="font-cyber text-[10px] text-text-secondary uppercase">
                Neural Loss Curve
              </span>
              <div className="w-full h-[200px] border border-white/5 bg-black/60 rounded relative overflow-hidden flex items-center justify-center">
                {activeRun.lossHistory.length < 2 ? (
                  <span className="font-mono text-xs text-text-muted">Analyzing gradient baseline...</span>
                ) : (
                  <svg className="w-full h-full" viewBox="0 0 600 200" preserveAspectRatio="none">
                    <defs>
                      <linearGradient id="chartGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#b500ff" stopOpacity="0.3" />
                        <stop offset="100%" stopColor="#00f3ff" stopOpacity="0.0" />
                      </linearGradient>
                    </defs>
                    {/* Grid Lines */}
                    {[40, 80, 120, 160].map((y) => (
                      <line key={y} x1="0" y1={y} x2="600" y2={y} stroke="rgba(255,255,255,0.03)" strokeWidth="1" />
                    ))}
                    {/* Shadow Area */}
                    {svgPaths.fill && (
                      <path d={svgPaths.fill} fill="url(#chartGradient)" />
                    )}
                    {/* Stroke Path */}
                    {svgPaths.line && (
                      <path
                        d={svgPaths.line}
                        fill="none"
                        stroke={activeRun.status === "diverged" ? "#ff2d55" : "#00f3ff"}
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        className={`${activeRun.status === "running" ? "" : ""}`}
                        style={{ filter: activeRun.status === "diverged" ? "drop-shadow(var(--glow-red))" : "drop-shadow(var(--glow-cyan))" }}
                      />
                    )}
                  </svg>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* RIGHT: Monospace Scrolling Logger Console */}
      <div className="col-span-12 lg:col-span-4 flex flex-col gap-6">
        <div className="glass-panel p-5 border-white/5 flex flex-col gap-3 flex-1 min-h-[350px] max-h-[500px]">
          <div className="flex items-center gap-2 border-b border-white/10 pb-3">
            <Terminal className="w-5 h-5 text-neon-cyan glow-text-cyan" />
            <h2 className="font-cyber font-bold tracking-wider text-sm uppercase">
              CONSOLE LOG
            </h2>
          </div>

          <div className="terminal-console flex-1 p-4 overflow-y-auto text-[11px] leading-relaxed flex flex-col gap-2 bg-black/80 font-mono text-neon-cyan glow-text-cyan">
            {consoleLogs.map((log, idx) => (
              <div key={idx} className="break-words border-b border-white/5 pb-1">
                {log}
              </div>
            ))}
            <div ref={consoleEndRef} />
          </div>
        </div>
      </div>
    </div>
  );
}
