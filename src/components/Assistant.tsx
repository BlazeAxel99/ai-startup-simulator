import { useState, useEffect } from "react";
import { useGameStore } from "../store.js";
import { Bot } from "lucide-react";

export function Assistant() {
  const gameState = useGameStore((state) => state.gameState);
  const activeRun = gameState.activeRun;
  
  const [isOpen, setIsOpen] = useState(true);
  const [dialogue, setDialogue] = useState("");
  const [typedText, setTypedText] = useState("");

  // Determine Gippy's message based on state triggers
  useEffect(() => {
    let msg = "Standing by for instruction. Clean datasets and optimal clusters ensure maximum model convergence.";

    if (gameState.tick === 0 && gameState.subtick === 1 && gameState.servers.length === 1 && gameState.cash === 60000) {
      msg = "Welcome Founder! I am Gippy, your AI Startup Assistant. To begin, click 'PROCURE' in the Lab panel to buy an additional RTX 4090 server node.";
    } else if (gameState.defaultModeDaysRemaining !== null) {
      msg = `CRITICAL WARNING: Cash reserves exhausted! We have entered DEFAULT MODE. GPU compute is throttled, and we have exactly ${gameState.defaultModeDaysRemaining} days to return cash to positive or file for Bankruptcy!`;
    } else if (gameState.webTokens === 0 && gameState.licensedTokens === 0 && gameState.syntheticTokens === 0 && gameState.cash > 50000) {
      msg = "Data is the fuel of neural networks! Check the Data Depot tab. Since you have 1 staff member, they are already scraping web tokens in the background.";
    } else if (gameState.webTokens >= 2.0 && gameState.activeRun === null && gameState.models.length === 0) {
      msg = "Data pool ready! We have enough web tokens to train a 125M parameter (Nano) model. Head to the Training Center to launch your first training run, but watch that learning rate dial!";
    } else if (gameState.models.length === 1 && gameState.contracts.length === 0 && activeRun === null) {
      msg = "Success! You have trained your first model. Now go to the Contract Marketplace tab, select your new model, and click 'DEPLOY' to start earning monthly recurring revenue!";
    } else {
      // Check if player is close to AGI
      const bestAvg = gameState.models.reduce((max, m) => {
        const avg = (m.capabilities.reasoning + m.capabilities.coding + m.capabilities.math) / 3;
        return avg > max ? avg : max;
      }, 0);
      if (bestAvg >= 90) {
        msg = "We are on the verge of history! An average capability score of 90+ means AGI is near. Unlock the 7.0B parameter checkpoint, build a massive cluster, and train the final frontier model!";
      } else if (activeRun && activeRun.status === "running") {
        const progress = Math.round((activeRun.tokensProcessed / activeRun.tokensTotal) * 100);
        msg = `Active training: "${activeRun.modelName}" is at ${progress}% progress. I am keeping a close eye on the gradient metrics. No exploding weights detected yet.`;
      }
    }

    setDialogue(msg);
  }, [
    gameState.tick,
    gameState.subtick,
    gameState.cash,
    gameState.webTokens,
    gameState.models.length,
    gameState.contracts.length,
    gameState.defaultModeDaysRemaining,
    activeRun?.status,
    activeRun?.tokensProcessed
  ]);

  // Typing effect
  useEffect(() => {
    setTypedText("");
    let i = 0;
    const interval = setInterval(() => {
      if (i < dialogue.length) {
        setTypedText((prev) => prev + dialogue.charAt(i));
        i++;
      } else {
        clearInterval(interval);
      }
    }, 12); // Fast typing speed

    return () => clearInterval(interval);
  }, [dialogue]);

  if (!isOpen) {
    return (
      <button
        onClick={() => setIsOpen(true)}
        className="fixed bottom-6 right-6 p-3 bg-neon-cyan text-black rounded-full shadow-[0_0_15px_rgba(0,243,255,0.5)] z-50 hover:scale-105 transition"
        title="Open Gippy Assistant"
      >
        <Bot className="w-6 h-6" />
      </button>
    );
  }

  return (
    <div className="fixed bottom-6 right-6 w-80 glass-panel-neon border-cyan-500/30 p-4 z-50 flex flex-col gap-3 font-mono text-[11px] shadow-[0_4px_30px_rgba(0,0,0,0.6)]">
      <div className="flex items-center justify-between border-b border-white/10 pb-2">
        <div className="flex items-center gap-1.5 text-neon-cyan">
          <Bot className="w-4 h-4 animate-bounce" />
          <span className="font-cyber font-bold text-[10px] tracking-wider uppercase">GIPPY_SYSTEM_V1</span>
        </div>
        <button
          onClick={() => setIsOpen(false)}
          className="text-text-muted hover:text-text-primary transition"
        >
          [MINIMIZE]
        </button>
      </div>

      <div className="bg-black/60 p-3 rounded border border-white/5 min-h-[70px] text-neon-cyan font-bold leading-relaxed select-text">
        {typedText}
        <span className="cursor-blink">_</span>
      </div>
    </div>
  );
}
