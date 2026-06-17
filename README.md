# AI Startup Simulator (GPU Tycoon)

[![Play Game ->](https://img.shields.io/badge/Play%20Game%20-%3E-2ea44f?style=for-the-badge)](https://blazeaxel99.github.io/ai-startup-simulator/)

An interactive, offline-playable web simulation game where the player runs an AI startup training frontier models. Manage cash flow, buy/sell hardware GPUs, hire researchers, scrape data, configure training runs, negotiate corporate API contracts, and race against competitor labs to build AGI (Artificial General Intelligence).

---

## 🎮 Play Locally

The application is built as a self-contained, offline-compatible Single Page Application (SPA).

### Prerequisites
- [Node.js](https://nodejs.org/) (v18+ recommended)
- [npm](https://www.npmjs.com/)

### Installation & Run
1. Clone the repository and navigate into the folder:
   ```bash
   cd ai-startup-simulator
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Launch the development server:
   ```bash
   npm run dev
   ```
4. Open your browser and navigate to `http://localhost:5173`.

### Production Build
To build the application into a compiled, minified bundle that can run fully offline from any static server:
```bash
npm run build
```
The compiled files will be located in the `dist/` directory.

### Running Tests
Execute the unit tests verifying state transitions, Chinchilla scaling law compliance, billing, and local persistence:
```bash
npx vitest run
```

---

## 🚀 Game Mechanics & Systems

### 1. Economy & GPU Procurement
- **Starting Cash:** $60,000.
- **Hardware Catalog:**
  - **RTX 4090:** $2,500 buy, 80 TFLOPS compute, 0.5 kW active power, $50/mo maintenance.
  - **H100:** $35,000 buy, 700 TFLOPS compute, 0.7 kW active power, $300/mo maintenance.
  - **B200:** $60,000 buy, 1,800 TFLOPS compute, 1.0 kW active power, $600/mo maintenance.
- **Facilities:** Upgrade from a **Garage** (max 8 GPUs) to an **Office Suite** (max 32 GPUs), or a **Data Room** (max 128 GPUs). Watch out for cooling capacities—overheating throttles compute speeds by 50%!

### 2. Dataset Management
- **Scraping:** Hired researchers scrape public web data (+0.5B tokens/day per staff).
- **Licensing:** Purchase high-quality text datasets in mini, medium, or enterprise packages.
- **Synthetic Data Generation:** Assign idle GPUs to generate high-fidelity synthetic tokens (+0.05B tokens/day per staff).

### 3. Model Training (Chinchilla Laws)
- Select your target base model (from 125M Nano up to 7.0B Frontier).
- Allocate dataset composition ratios (Web, Licensed, Synthetic).
- Configure the learning rate. Note: setting the learning rate above double the optimal ($0.001 \times N^{-0.3}$) risks gradient explosions ("Divergence") which immediately aborts the run!
- **Chinchilla Scaling Formula:** Evaluates target loss dynamically:
  $$L_{\text{min}}(N, D) = 1.69 + \frac{406.4}{N^{0.34}} + \frac{410.7}{D^{0.28}}$$
- **Capabilities (Reasoning, Coding, Math):** Evaluated separately at completion based on model loss and dataset affinity weights (e.g., Synthetic data gives a massive boost to Coding capabilities).

### 4. Marketplace & Contracts
- Deploy trained models to host API endpoints for recurring monthly revenue.
- Models degrade in effective capability scores by 3% every month for matching *new* contract specifications.
- **Chapter 11 Bankruptcy:** If your cash falls below zero, you enter Default Mode and have a 15-day grace period to restore solvent status.

### 5. Win Condition (AGI)
- Train a model that scores $\ge 95$ across all three benchmarks (Reasoning, Coding, Math) while remaining solvent.

---

## 🛠️ Technology Stack
- **Frontend Core:** React 19, Vite, TypeScript
- **State Management:** Zustand with custom localStorage serialization
- **Styling:** Tailwind CSS v4, custom obsidian-black/glassmorphic styling
- **Sound Design:** Procedural audio synthesis via the Web Audio API
- **Testing Suite:** Vitest

---

## 📄 License
This project is licensed under the terms of the MIT license. See [LICENSE](./LICENSE) for details.
