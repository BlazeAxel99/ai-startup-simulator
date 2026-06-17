import { useState, type FormEvent } from "react";
import { useGameStore } from "../store.js";
import { playBeep } from "../audio.js";
import { Save, Upload, RotateCcw } from "lucide-react";

export function SaveManager() {
  const isMuted = useGameStore((state) => state.isMuted);
  const dispatch = useGameStore((state) => state.dispatch);
  const exportSave = useGameStore((state) => state.exportSave);
  const importSave = useGameStore((state) => state.importSave);

  const [importText, setImportText] = useState("");
  const [showStatus, setShowStatus] = useState<"success" | "error" | null>(null);

  const handleExport = () => {
    playBeep(isMuted);
    const json = exportSave();
    
    // Create direct download file link
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ai-startup-save-${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleImport = (e: FormEvent) => {
    e.preventDefault();
    playBeep(isMuted);
    
    if (!importText.trim()) return;
    const success = importSave(importText);
    if (success) {
      setShowStatus("success");
      setImportText("");
    } else {
      setShowStatus("error");
    }

    setTimeout(() => setShowStatus(null), 3000);
  };

  const handleReset = () => {
    playBeep(isMuted);
    if (confirm("CRITICAL WARNING: This will wipe all local data and saves. Are you sure you want to start a completely fresh game?")) {
      dispatch({ type: "RestartGame" });
    }
  };

  return (
    <div className="glass-panel p-6 border-white/5 flex flex-col gap-5 max-w-md mx-auto my-6 font-mono text-xs">
      <div className="flex items-center gap-2 border-b border-white/10 pb-3">
        <Save className="w-5 h-5 text-neon-cyan" />
        <h2 className="font-cyber font-bold tracking-wider text-sm uppercase">
          SAVE ENGINE BACKUP
        </h2>
      </div>

      <p className="text-text-secondary leading-relaxed text-[11px]">
        Saves are automatically stored in your browser's localStorage. Download a JSON backup to transfer your game or preserve it.
      </p>

      {/* Export Button */}
      <button
        onClick={handleExport}
        className="btn-cyber w-full py-2 flex items-center justify-center gap-2"
      >
        <Upload className="w-4 h-4" /> EXPORT BACKUP FILE
      </button>

      {/* Import Form */}
      <form onSubmit={handleImport} className="flex flex-col gap-2.5 border-t border-white/5 pt-4">
        <label className="font-cyber text-[9px] text-text-secondary uppercase">
          Import Backup String
        </label>
        <textarea
          value={importText}
          onChange={(e) => setImportText(e.target.value)}
          placeholder="Paste JSON save string here..."
          className="bg-black/40 border border-white/10 p-2 rounded h-20 text-[10px] text-neon-cyan font-mono outline-none focus:border-neon-cyan transition resize-none"
        />
        <button type="submit" className="btn-cyber btn-cyber-purple w-full py-2 flex items-center justify-center gap-2">
          <Save className="w-4 h-4" /> IMPORT SAVE DATA
        </button>

        {showStatus === "success" && (
          <div className="text-center font-bold text-neon-green mt-1 animate-pulse">
            SAVE INTEGRATION SUCCESSFUL!
          </div>
        )}
        {showStatus === "error" && (
          <div className="text-center font-bold text-neon-red mt-1 animate-pulse">
            INVALID SAVE FILE STRUCTURE
          </div>
        )}
      </form>

      {/* Hard Reset */}
      <div className="border-t border-white/5 pt-4">
        <button
          onClick={handleReset}
          className="btn-cyber btn-cyber-red w-full py-2 flex items-center justify-center gap-2"
        >
          <RotateCcw className="w-4 h-4" /> HARD RESET GAME STATE
        </button>
      </div>
    </div>
  );
}
