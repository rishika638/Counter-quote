# CounterQuote — Countertop Drawing & Quoting Studio

A professional 2D CAD countertop drawing and fabrication quoting application built for countertop fabrication shops, contractors, and kitchen designers.

**Candidate:** Rishika Kumari  
**Email:** rishika82871@gmail.com  
**Built with:** ASP.NET Core 8, Entity Framework Core, SQLite, React 18, TypeScript, and Vite.

![CounterQuote Studio](screenshots/02-design-studio-rectangle.png)

---

## Key Features

### 1. Interactive 2D CAD Drawing Canvas
- **Parametric Geometric Shapes:** Full support for **Rectangle**, **L-Shaped**, and **U-Shaped** countertops.
- **Accurate Architectural Annotations:** Real-time extension dimension lines, leader arrows, and technical measurement badges.
- **Finished vs. Wall Edge Distinctions:**
  - **Finished/Exposed Edges:** Bold polished edge styling (`F` badge).
  - **Wall-Facing Edges:** Architectural 45-degree wall hatching pattern (`W` badge).
  - **Interactive Toggles:** Click any edge directly on the canvas or table to toggle between Finished and Wall.
  - **Island Mode:** One-click toggle to finish all 4 edges for freestanding islands.
- **Sink Cutout Visualization & Exact Euclidean Clearance Safety:**
  - Real-time visualization of Undermount, Drop-In, Cooktop, and Farmhouse sink cutouts.
  - Automatic centering, inner bowl outline, drain circle, and faucet drill holes.
  - Mathematical Euclidean distance calculation between boundary segments and cutout box.
  - Two-tier safety evaluation: **Critical Structural Hazard** ($< 1.5"$, blocking quote approval) vs. **Fabricator Advisory Warning** ($1.5" \le \text{clearance} < 3.0"$, prototype threshold).

### 2. Fabricator Pricing Engine
- **Transparent Prototype Rates (Configurable):**
  - **Granite:** $55.00 / sq ft
  - **Quartz:** $70.00 / sq ft
  - **Marble:** $85.00 / sq ft
- **Slab Yield & Scrap Allowance:** Configurable scrap factor (10% Rectangle, 15% L-Shape, 20% U-Shape; slider adjustable from 0% to 30%).
- **Edge Profile Upgrades:**
  - Standard Eased edge included ($0.00 / lin ft)
  - Beveled (+$12.00 / lin ft), Half Bullnose (+$15.00 / lin ft), Full Bullnose (+$20.00 / lin ft), Ogee (+$28.00 / lin ft).
  - Charged **strictly on exposed perimeter**, never on wall seams.
- **Topologically Eligible Corner Treatments:** Eased 90° ($0), Radius ($25 / corner), Clipped Chamfer ($20 / corner), clamped to dynamically detected eligible corners where finished edges meet.
- **Sink & Hole Services:** Cutout fees with inner edge wet-polishing and accessory drill holes ($15 / hole after 1st free).
- **Printable Quote:** Itemized breakdown with line items, subtotals, and print-ready proposal view.

### 3. Persistence & Architecture
- **EF Core & SQLite:** Schema evolved strictly via EF Core migrations (`ExtendedCounterQuote`).
- **Complete Fidelity:** Saved jobs preserve customer information, geometric parameters, exposed edges, and itemized line items across application restarts.
- **62 Automated Tests:** xUnit coverage for geometry, Euclidean distance calculations, topological corner eligibility, pricing validation, edge profiles, sink clearances, invalid quote handling, and CRUD persistence.

---

## Quick Start

### Prerequisites
- [.NET SDK 8.0](https://dotnet.microsoft.com/download/dotnet/8.0) or newer
- [Node.js](https://nodejs.org/) (v20+ or v22+)

### Running the Application

In two separate terminals:

```bash
# Terminal 1: Backend API (runs at http://localhost:5080)
cd backend/CounterQuote.Api
dotnet run
```

```bash
# Terminal 2: Frontend Web App (runs at http://localhost:5173)
cd frontend
npm install
npm run dev
```

Then open **`http://localhost:5173`** in your browser.

Swagger API documentation is available at **`http://localhost:5080/swagger`**.

### Running with Docker

```bash
docker compose up --build
```

---

## Verification & Testing

### Run Backend Unit & Integration Tests
```bash
dotnet test backend
```
*(Runs 62 automated tests covering geometry, exact Euclidean distance calculations, topological corners, pricing validation, edge upgrades, sink clearances, invalid quote handling, and SQLite persistence.)*

### Run Frontend Production Build
```bash
cd frontend
npm run build
```

---

## Documentation

- **[ANSWERS.md](ANSWERS.md):** Detailed responses on domain research (Stonify, Slabwise), pricing methodology, AI collaboration, and expert checks.
- **[DEVELOPMENT.md](DEVELOPMENT.md):** Development guidelines and migration workflows.
