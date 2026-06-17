import { Component, type ErrorInfo, type ReactNode } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";

interface Props {
  children?: ReactNode;
  name: string;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class PanelErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error(`[PanelErrorBoundary:${this.props.name}] Error caught:`, error, errorInfo);
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: null });
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="w-full h-full flex flex-col items-center justify-center p-8 glass-panel-neon border-red-500/30 text-center gap-4">
          <div className="p-3 bg-red-500/10 rounded-full border border-red-500/20 text-red-500 glow-text-red">
            <AlertTriangle className="w-8 h-8" />
          </div>
          <div className="flex flex-col gap-2">
            <h2 className="font-cyber font-bold text-lg text-red-500 tracking-wider">
              COMPONENT CRASH DETECTED
            </h2>
            <p className="font-mono text-xs text-text-secondary">
              [Fault at neural boundary: {this.props.name.toUpperCase()}]
            </p>
            <p className="font-mono text-xs text-red-400 bg-black/40 px-4 py-2 rounded border border-red-950/20 max-w-md overflow-x-auto select-text">
              {this.state.error?.message || "Segmentation Fault in Neural Bus"}
            </p>
          </div>
          <button onClick={this.handleReset} className="btn-cyber btn-cyber-red flex items-center gap-2 mt-2">
            <RefreshCw className="w-4 h-4" />
            Reset Neural Path
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
