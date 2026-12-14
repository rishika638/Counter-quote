# Answers

- **Name:** Rishika Kumari
- **Email** (the one you applied with): rishika82871@gmail.com
- **Phone** (optional): 

## 1. What did you need to research, and how did you do it?

I hadn't worked with countertop quoting before, so I looked into how fabricators actually break down estimates. Material area is only one part of it — edge finishing, cutouts, corners and waste also affect the quote.

I referred to:

- [Stonify – Countertop Pricing Methods](https://www.stonify.io/resources/industry-knowledge/pricing-methods)
- [SlabWise – Contractor Pricing Sheet](https://slabwise.com/checklist/contractor-pricing-sheet)

These helped me understand the different pricing approaches. I treated the rates in my app as prototype assumptions, not actual industry-standard prices.

## 2. How did you decide what to charge for, and how?

I went with itemized pricing instead of putting everything into one per-sq-ft rate.

Material is charged by billable area, upgraded edges by exposed linear feet, corners by eligible corner count, and sink/cooktop cutouts separately. Faucet holes are charged individually too.

I used configurable prototype rates: Granite $55, Quartz $70 and Marble $85 per sq ft. Waste is currently estimated using shape-based percentages (10%, 15% and 20% for rectangle, L and U respectively). It's an area-based estimate, not actual slab nesting.

Real pricing would need to be calibrated against supplier invoices, material grade, labour, tooling and the shop's overhead.

## 3. How did you use AI? Where did it help, and how did you lead it?

I used Antigravity throughout the build for scaffolding, code analysis and implementation. The useful part was directing it towards specific problems rather than accepting the first output.

For example, I caught a hardcoded `5.0` fallback in sink-clearance geometry and asked for actual Euclidean distance calculations, including corner and edge cases. I also pushed for dynamic corner eligibility based on adjacent exposed edges, consistent sink configuration, and proper NaN/Infinity validation for L and U shapes.

I reviewed the changes and used regression tests to check them. The latest reported backend run had 62 passing tests, and the frontend type-check and production build passed.

## 4. What would you ask an industry expert to check or improve this?

I'd ask a fabricator to review the waste assumptions and sink-clearance rules first. In particular, how they handle remnants, seams on L/U layouts, and edge and corner charges.

The 1.5-inch blocking threshold and 3-inch advisory threshold are configurable prototype assumptions, not universal fabrication rules. I'd want these checked against actual material, thickness, sink manufacturer requirements and shop practices.

## 5. What did you leave out, and what would you work on next?

I kept the scope to rectangle, L-shape and U-shape countertops with a single-sink configuration.

Actual slab nesting, remnant inventory, angled geometry and multiple sinks are outside the current scope. My next priority would be slab utilisation: using real slab dimensions and cut placement instead of estimating waste through a fixed percentage.

## How to run it

**Requirements:** Docker Desktop with Docker Compose.

1. Extract the project ZIP.
2. Open a terminal in the extracted project root (the folder containing `docker-compose.yml`).
3. Run:

   ```bash
   docker compose up --build
   ```

4. Open:
   - Frontend: http://localhost:5173
   - API Swagger: http://localhost:5080/swagger

5. To stop, press `Ctrl+C` and run `docker compose down`.

No separate Node.js or .NET installation is needed when using Docker.

## What we should know to evaluate it

I'd start by creating a rectangular quote, then try an L/U shape and change some edges between wall-facing and finished. Check how the corner count and price respond.

Also try moving the sink closer to an edge to see the clearance validation and warnings. The quote breakdown shows the separate material and fabrication charges.

A few limitations worth knowing:
- Waste is percentage-based, not slab-nesting optimisation.
- Pricing is illustrative and configurable.
- Clearance thresholds are prototype assumptions.
- The current configuration supports one sink.

## Screenshots

- `screenshots/01-dashboard.png` – Dashboard
- `screenshots/02-design-studio-rectangle.png` – Countertop design and quote
- `screenshots/03-l-shape-countertop.png` – L-shaped layout