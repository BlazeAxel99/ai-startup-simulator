import { useEffect, useState } from "react";
import { useGameStore } from "./store.js";
import { VitalsBar } from "./components/VitalsBar.js";
import { LabPanel } from "./components/LabPanel.js";
import { DataPanel } from "./components/DataPanel.js";
import { TrainingPanel } from "./components/TrainingPanel.js";
import { ModelPanel } from "./components/ModelPanel.js";
import { MarketPanel } from "./components/MarketPanel.js";
import { SaveManager } from "./components/SaveManager.js";
import { Assistant } from "./components/Assistant.js";
import { PanelErrorBoundary } from "./components/PanelErrorBoundary.js";
import { updateCoolingHumVolume, stopCoolingHum, playWinSound, playBeep } from "./audio.js";
import { Award, RotateCcw, AlertTriangle, Monitor } from "lucide-react";

export default function App() {
  const gameState = useGameStore((state) => state.gameState);
  const gameSpeed = useGameStore((state) => state.gameSpeed);
  const isMuted = useGameStore((state) => state.isMuted);
  const activeTab = useGameStore((state) => state.activeTab);
  const setActiveTab = useGameStore((state) => state.setActiveTab);
  const dispatch = useGameStore((state) => state.dispatch);
  const loadGame = useGameStore((state) => state.loadGame);

  const [dismissedVictory, setDismissedVictory] = useState(false);

  // 1. Initial save-game loading
  useEffect(() => {
    loadGame();
  }, [loadGame]);

  // 2. gameSpeed requestAnimationFrame loop
  useEffect(() => {
    if (gameSpeed === "paused" || gameState.gameOver || gameState.victory) return;

    let speedMs = 1000;
    if (gameSpeed === "slow") speedMs = 1000;
    else if (gameSpeed === "normal") speedMs = 400;
    else if (gameSpeed === "hyper") speedMs = 120;

    let lastTime = performance.now();
    let frameId: number;

    const tickLoop = (now: number) => {
      if (now - lastTime >= speedMs) {
        dispatch({ type: "Subtick" });
        lastTime = now;
      }
      frameId = requestAnimationFrame(tickLoop);
    };

    frameId = requestAnimationFrame(tickLoop);
    return () => cancelAnimationFrame(frameId);
  }, [gameSpeed, dispatch, gameState.gameOver, gameState.victory]);

  // 3. Sound: Cooling Fan Hum volume sync
  useEffect(() => {
    // Fan speed scales with installed GPUs
    const gpuOpex = gameState.servers.length * 3000;
    updateCoolingHumVolume(isMuted, gpuOpex);
    return () => stopCoolingHum();
  }, [isMuted, gameState.servers.length]);

  // 4. Sound: Play arpeggio on victory
  useEffect(() => {
    if (gameState.victory && !dismissedVictory) {
      playWinSound(isMuted);
    }
  }, [gameState.victory, dismissedVictory]);

  const handleRestart = () => {
    playBeep(isMuted);
    setDismissedVictory(false);
    dispatch({ type: "RestartGame" });
  };

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-bg-primary text-text-primary select-none select-none">
      {/* Vitals Headbar */}
      <VitalsBar />

      {/* Main Layout Area */}
      <div className="flex flex-1 flex-col overflow-hidden relative">
        {/* Navigation Tabs */}
        <div className="flex border-b border-white/5 bg-black/40 px-6">
          <button
            onClick={() => { playBeep(isMuted); setActiveTab("lab"); }}
            className={`tab-btn ${activeTab === "lab" ? "active" : ""}`}
          >
            LAB & HARDWARE
          </button>
          <button
            onClick={() => { playBeep(isMuted); setActiveTab("data"); }}
            className={`tab-btn ${activeTab === "data" ? "active" : ""}`}
          >
            DATA DEPOT
          </button>
          <button
            onClick={() => { playBeep(isMuted); setActiveTab("training"); }}
            className={`tab-btn ${activeTab === "training" ? "active" : ""}`}
          >
            TRAINING CENTER
          </button>
          <button
            onClick={() => { playBeep(isMuted); setActiveTab("models"); }}
            className={`tab-btn ${activeTab === "models" ? "active" : ""}`}
          >
            MODELS
          </button>
          <button
            onClick={() => { playBeep(isMuted); setActiveTab("market"); }}
            className={`tab-btn ${activeTab === "market" ? "active" : ""}`}
          >
            MARKETPLACE
          </button>
          <button
            onClick={() => { playBeep(isMuted); setActiveTab("save"); }}
            className={`tab-btn ${activeTab === "save" ? "active" : ""}`}
          >
            BACKUP REGISTRY
          </button>
        </div>

        {/* Tab Panel Content Box */}
        <main className="flex-1 overflow-hidden relative">
          <PanelErrorBoundary name={activeTab}>
            {activeTab === "lab" && <LabPanel />}
            {activeTab === "data" && <DataPanel />}
            {activeTab === "training" && <TrainingPanel />}
            {activeTab === "models" && <ModelPanel />}
            {activeTab === "market" && <MarketPanel />}
            {activeTab === "save" && <SaveManager />}
          </PanelErrorBoundary>
        </main>
      </div>

      {/* Gippy floating assistant panel */}
      {!gameState.gameOver && (!gameState.victory || dismissedVictory) && (
        <Assistant />
      )}

      {/* MODAL 1: GAME OVER (BANKRUPTCY) */}
      {gameState.gameOver && (
        <div className="fixed inset-0 bg-black/90 backdrop-blur-md flex items-center justify-center z-[999]">
          <div className="max-w-md w-full glass-panel-neon border-red-500/40 p-8 flex flex-col items-center text-center gap-6">
            <div className="p-4 bg-red-500/10 border border-red-500/30 text-neon-red rounded-full glow-text-red">
              <AlertTriangle className="w-12 h-12" />
            </div>
            <div className="flex flex-col gap-2">
              <h2 className="font-cyber font-black text-2xl tracking-widest text-neon-red glow-text-red uppercase">
                BANKRUPTCY DECLARED
              </h2>
              <span className="font-mono text-[10px] text-text-secondary uppercase">
                Chapter 11 filing - Startup Insolvent
              </span>
              <p className="font-mono text-xs text-text-secondary leading-relaxed mt-2">
                Your cash reserves dropped below zero and the 15-day recovery grace period has expired. The board has removed you from operations.
              </p>
            </div>
            <button
              onClick={handleRestart}
              className="btn-cyber btn-cyber-red w-full py-3 flex items-center justify-center gap-2 text-sm mt-2"
            >
              <RotateCcw className="w-4 h-4" /> RESTART SIMULATOR
            </button>
          </div>
        </div>
      )}

      {/* MODAL 2: VICTORY (AGI SOLVED) */}
      {gameState.victory && !dismissedVictory && (
        <div className="fixed inset-0 bg-black/90 backdrop-blur-md flex items-center justify-center z-[999]">
          <div className="max-w-md w-full glass-panel-neon border-green-500/40 p-8 flex flex-col items-center text-center gap-6">
            <div className="p-4 bg-green-500/10 border border-green-500/30 text-neon-green rounded-full">
              <Award className="w-12 h-12" style={{ filter: "drop-shadow(0 0 10px rgba(52,199,89,0.5))" }} />
            </div>
            <div className="flex flex-col gap-2">
              <h2 className="font-cyber font-black text-2xl tracking-widest text-neon-green uppercase" style={{ textShadow: "0 0 10px rgba(52,199,89,0.5)" }}>
                AGI COMPLETED!
              </h2>
              <span className="font-mono text-[10px] text-neon-cyan uppercase">
                Singularity Solved
              </span>
              <p className="font-mono text-xs text-text-secondary leading-relaxed mt-2">
                Incredible! You have trained an artificial intelligence model scoring 95+ across reasoning, coding, and math benchmarks. The board celebrates your absolute achievement.
              </p>
            </div>
            <div className="flex flex-col w-full gap-3 mt-2">
              <button
                onClick={() => setDismissedVictory(true)}
                className="btn-cyber w-full py-3 text-sm"
              >
                CONTINUE IN SANDBOX MODE
              </button>
              <button
                onClick={handleRestart}
                className="btn-cyber btn-cyber-purple w-full py-3 flex items-center justify-center gap-2 text-sm"
              >
                <RotateCcw className="w-4 h-4" /> RESTART GAME
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile lockout warning */}
      <div className="mobile-lockout">
        <Monitor className="w-12 h-12 text-neon-cyan glow-text-cyan mb-4 animate-bounce" />
        <h2 className="text-base font-bold tracking-widest mb-2">DESKTOP HARDWARE REQUIRED</h2>
        <p className="text-[11px] text-text-secondary leading-relaxed max-w-xs font-mono">
          The Neural Cluster Control panel requires a viewport width of 1024px or higher. Please open this simulator on a desktop machine.
        </p>
      </div>
    </div>
  );
}
