import { useState, type FC } from 'react';
import { EdgeSegment, GeometryResult, SinkSpecification } from '../api';

interface CountertopCanvasProps {
  geometry: GeometryResult;
  material: string;
  sink: SinkSpecification;
  onToggleEdge: (index: number) => void;
  onSetAllEdgesExposed?: (allExposed: boolean) => void;
}

export const CountertopCanvas: FC<CountertopCanvasProps> = ({
  geometry,
  material,
  sink,
  onToggleEdge,
  onSetAllEdgesExposed,
}) => {
  const [hoveredEdge, setHoveredEdge] = useState<number | null>(null);

  if (!geometry.isValid || geometry.vertices.length < 3) {
    return (
      <div className="canvas-error-box">
        <div className="canvas-error-icon">⚠️</div>
        <h4>Invalid Countertop Geometry</h4>
        <ul>
          {geometry.validationErrors.map((err, idx) => (
            <li key={idx}>{err}</li>
          ))}
        </ul>
        <p className="muted">Please adjust the dimensions to physically valid measurements.</p>
      </div>
    );
  }

  const { boundingBox, vertices, edges, sinkPlacement } = geometry;

  // Compute viewBox with comfortable padding for dimension annotations
  const paddingX = Math.max(28, boundingBox.width * 0.18);
  const paddingY = Math.max(28, boundingBox.height * 0.22);
  const minX = boundingBox.minX - paddingX;
  const minY = boundingBox.minY - paddingY;
  const width = boundingBox.width + paddingX * 2;
  const height = boundingBox.height + paddingY * 2;
  const viewBox = `${minX} ${minY} ${width} ${height}`;

  // Polygon points string
  const polygonPoints = vertices.map((v) => `${v.x},${v.y}`).join(' ');

  // Material visual colors
  const materialStyles = {
    granite: {
      fill: 'url(#granitePattern)',
      border: '#334155',
    },
    quartz: {
      fill: 'url(#quartzPattern)',
      border: '#475569',
    },
    marble: {
      fill: 'url(#marblePattern)',
      border: '#64748b',
    },
  }[material.toLowerCase()] || {
    fill: '#e2e8f0',
    border: '#475569',
  };

  return (
    <div className="drawing-canvas-container">
      <div className="canvas-header-bar">
        <div className="canvas-title">
          <span className="cad-badge">2D CAD DRAWING</span>
          <span className="scale-indicator">1" : 1" Scale Model • Top-Down Plan</span>
        </div>
        <div className="canvas-quick-actions">
          {onSetAllEdgesExposed && (
            <>
              <button
                type="button"
                className="canvas-btn"
                onClick={() => onSetAllEdgesExposed(true)}
                title="Finish all 4 sides for a freestanding island"
              >
                Island Mode (All Exposed)
              </button>
              <button
                type="button"
                className="canvas-btn"
                onClick={() => onSetAllEdgesExposed(false)}
                title="Restore default wall configuration"
              >
                Standard Wall Layout
              </button>
            </>
          )}
        </div>
      </div>

      <div className="svg-wrapper">
        <svg
          viewBox={viewBox}
          className="countertop-svg"
          preserveAspectRatio="xMidYMid meet"
          role="img"
          aria-label="Countertop CAD Drawing"
        >
          <defs>
            {/* Grid Pattern */}
            <pattern id="cadGrid" width="12" height="12" patternUnits="userSpaceOnUse">
              <path d="M 12 0 L 0 0 0 12" fill="none" stroke="#e2e8f0" strokeWidth="0.5" />
            </pattern>

            {/* Wall Hatch Pattern */}
            <pattern id="wallHatch" width="8" height="8" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
              <line x1="0" y1="0" x2="0" y2="8" stroke="#94a3b8" strokeWidth="1.5" />
            </pattern>

            {/* Granite Pattern */}
            <radialGradient id="granitePattern" cx="50%" cy="50%" r="75%">
              <stop offset="0%" stopColor="#475569" />
              <stop offset="50%" stopColor="#334155" />
              <stop offset="100%" stopColor="#1e293b" />
            </radialGradient>

            {/* Quartz Pattern */}
            <linearGradient id="quartzPattern" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#f8fafc" />
              <stop offset="50%" stopColor="#f1f5f9" />
              <stop offset="100%" stopColor="#e2e8f0" />
            </linearGradient>

            {/* Marble Pattern */}
            <linearGradient id="marblePattern" x1="20%" y1="0%" x2="80%" y2="100%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="35%" stopColor="#f8fafc" />
              <stop offset="65%" stopColor="#eef2f6" />
              <stop offset="100%" stopColor="#f1f5f9" />
            </linearGradient>

            {/* Dimension Line Marker Arrowhead */}
            <marker id="dimensionTick" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6">
              <circle cx="5" cy="5" r="2.5" fill="#475569" />
            </marker>
          </defs>

          {/* Background Grid */}
          <rect x={minX} y={minY} width={width} height={height} fill="url(#cadGrid)" />

          {/* Wall Hatching for Wall-Facing Edges */}
          {edges
            .filter((e) => !e.isExposed)
            .map((edge) => {
              const dx = edge.end.x - edge.start.x;
              const dy = edge.end.y - edge.start.y;
              const len = Math.sqrt(dx * dx + dy * dy);
              if (len < 0.001) return null;
              // Normal pointing outward
              const nx = -dy / len;
              const ny = dx / len;
              const hatchDepth = 6.0;

              const h1 = `${edge.start.x},${edge.start.y}`;
              const h2 = `${edge.end.x},${edge.end.y}`;
              const h3 = `${edge.end.x + nx * hatchDepth},${edge.end.y + ny * hatchDepth}`;
              const h4 = `${edge.start.x + nx * hatchDepth},${edge.start.y + ny * hatchDepth}`;

              return (
                <polygon
                  key={`hatch-${edge.index}`}
                  points={`${h1} ${h2} ${h3} ${h4}`}
                  fill="url(#wallHatch)"
                  opacity="0.6"
                />
              );
            })}

          {/* Countertop Main Slab Polygon */}
          <polygon
            points={polygonPoints}
            fill={materialStyles.fill}
            stroke="#1e293b"
            strokeWidth="1.5"
            strokeLinejoin="round"
            className="counter-slab-polygon"
          />

          {/* Dimension Annotations and Dimension Lines */}
          {edges.map((edge) => renderDimensionLine(edge, geometry))}

          {/* Individual Interactive Edges */}
          {edges.map((edge) => {
            const isHovered = hoveredEdge === edge.index;
            const strokeColor = edge.isExposed ? '#0284c7' : '#64748b';
            const strokeWidth = edge.isExposed ? 4.5 : 2.5;

            return (
              <g
                key={`edge-${edge.index}`}
                className="interactive-edge-group"
                onClick={() => onToggleEdge(edge.index)}
                onMouseEnter={() => setHoveredEdge(edge.index)}
                onMouseLeave={() => setHoveredEdge(null)}
                style={{ cursor: 'pointer' }}
              >
                {/* Thick invisible hit area for easy clicking */}
                <line
                  x1={edge.start.x}
                  y1={edge.start.y}
                  x2={edge.end.x}
                  y2={edge.end.y}
                  stroke="transparent"
                  strokeWidth="14"
                />

                {/* Visible Edge Line */}
                <line
                  x1={edge.start.x}
                  y1={edge.start.y}
                  x2={edge.end.x}
                  y2={edge.end.y}
                  stroke={isHovered ? '#f59e0b' : strokeColor}
                  strokeWidth={isHovered ? 6 : strokeWidth}
                  strokeDasharray={edge.isExposed ? undefined : '6 3'}
                  strokeLinecap="round"
                />

                {/* Edge Center Tag / Indicator Pill */}
                {renderEdgeTag(edge, isHovered)}
              </g>
            );
          })}

          {/* Corner Indicators for Vertices */}
          {vertices.map((v, idx) => (
            <circle
              key={`vertex-${idx}`}
              cx={v.x}
              cy={v.y}
              r="2.5"
              fill="#0f172a"
              stroke="#ffffff"
              strokeWidth="1"
            />
          ))}

          {/* Sink Cutout Visualization */}
          {sinkPlacement && sink.sinkType && sink.sinkType.toLowerCase() !== 'none' && (
            <g className="sink-cutout-group">
              {/* Sink Cutout Hole */}
              <rect
                x={sinkPlacement.x}
                y={sinkPlacement.y}
                width={sinkPlacement.width}
                height={sinkPlacement.depth}
                rx="2"
                ry="2"
                fill="#ffffff"
                stroke={!sinkPlacement.isValid ? '#dc2626' : sinkPlacement.isClearanceWarning ? '#d97706' : '#0284c7'}
                strokeWidth={!sinkPlacement.isValid ? '2.8' : '2'}
                strokeDasharray={sinkPlacement.isValid ? '4 2' : undefined}
              />

              {/* Inner Bowl Outline */}
              <rect
                x={sinkPlacement.x + 1.5}
                y={sinkPlacement.y + 1.5}
                width={sinkPlacement.width - 3}
                height={sinkPlacement.depth - 3}
                rx="1.5"
                ry="1.5"
                fill="#f8fafc"
                stroke={!sinkPlacement.isValid ? '#fca5a5' : '#94a3b8'}
                strokeWidth="1"
              />

              {/* Drain Circle */}
              <circle
                cx={sinkPlacement.x + sinkPlacement.width / 2}
                cy={sinkPlacement.y + sinkPlacement.depth / 2}
                r="1.8"
                fill="#cbd5e1"
                stroke="#64748b"
                strokeWidth="0.8"
              />

              {/* Faucet Holes */}
              {Array.from({ length: Math.min(4, sink.faucetHoles || 1) }).map((_, fIdx, arr) => {
                const totalHoles = arr.length;
                const spacing = 4.0;
                const startX = sinkPlacement.x + sinkPlacement.width / 2 - ((totalHoles - 1) * spacing) / 2;
                const holeX = startX + fIdx * spacing;
                const holeY = sinkPlacement.y - 1.6;

                return (
                  <circle
                    key={`faucet-hole-${fIdx}`}
                    cx={holeX}
                    cy={holeY}
                    r="0.8"
                    fill="#3b82f6"
                    stroke="#1e293b"
                    strokeWidth="0.5"
                  />
                );
              })}

              {/* Sink Tag */}
              <text
                x={sinkPlacement.x + sinkPlacement.width / 2}
                y={sinkPlacement.y + sinkPlacement.depth / 2 - 4}
                textAnchor="middle"
                fontSize="3.2"
                fontWeight="600"
                fill="#334155"
              >
                {sink.sinkType} Sink ({sinkPlacement.width}" × {sinkPlacement.depth}")
              </text>

              {!sinkPlacement.isValid && (
                <text
                  x={sinkPlacement.x + sinkPlacement.width / 2}
                  y={sinkPlacement.y + sinkPlacement.depth / 2 + 5}
                  textAnchor="middle"
                  fontSize="2.8"
                  fontWeight="700"
                  fill="#dc2626"
                >
                  ⛔ Critical Rail Hazard (&lt;1.5")
                </text>
              )}

              {sinkPlacement.isValid && sinkPlacement.isClearanceWarning && (
                <text
                  x={sinkPlacement.x + sinkPlacement.width / 2}
                  y={sinkPlacement.y + sinkPlacement.depth / 2 + 5}
                  textAnchor="middle"
                  fontSize="2.6"
                  fontWeight="700"
                  fill="#d97706"
                >
                  ⚠️ Rail Clearance: {sinkPlacement.minObservedClearance}"
                </text>
              )}
            </g>
          )}
        </svg>
      </div>

      {/* Advisory Warnings Banner */}
      {geometry.validationWarnings && geometry.validationWarnings.length > 0 && (
        <div className="canvas-warning-banner">
          <span className="warning-icon">⚠️</span>
          <div className="warning-content">
            {geometry.validationWarnings.map((warn, wIdx) => (
              <p key={wIdx} className="warning-text">{warn}</p>
            ))}
          </div>
        </div>
      )}

      {/* Drawing Legend & Information Bar */}
      <div className="canvas-legend-bar">
        <div className="legend-items">
          <div className="legend-item">
            <span className="legend-swatch exposed-swatch" />
            <span><strong>Finished/Exposed Edge</strong> (Click to toggle)</span>
          </div>
          <div className="legend-item">
            <span className="legend-swatch wall-swatch" />
            <span><strong>Wall Edge</strong> (Rough / Butt seam)</span>
          </div>
          {sink.sinkType && sink.sinkType.toLowerCase() !== 'none' && (
            <div className="legend-item">
              <span className="legend-swatch sink-swatch" />
              <span><strong>{sink.sinkType} Cutout</strong> (Configurable clearance, 3" prototype default)</span>
            </div>
          )}
        </div>
        <div className="canvas-stats">
          <span>Net Area: <strong>{geometry.netAreaSqFt} sq ft</strong></span>
          <span>Finished Edges: <strong>{geometry.exposedLinearFeet} lin ft</strong></span>
        </div>
      </div>
    </div>
  );
};

function renderDimensionLine(edge: EdgeSegment, geometry: GeometryResult) {
  const dx = edge.end.x - edge.start.x;
  const dy = edge.end.y - edge.start.y;
  const len = Math.sqrt(dx * dx + dy * dy);
  if (len < 0.001) return null;

  // Normal vector pointing outward from geometry centroid
  const nx = -dy / len;
  const ny = dx / len;

  // Check outward direction relative to bounding box center
  const midX = (edge.start.x + edge.end.x) / 2;
  const midY = (edge.start.y + edge.end.y) / 2;
  const centerX = geometry.boundingBox.minX + geometry.boundingBox.width / 2;
  const centerY = geometry.boundingBox.minY + geometry.boundingBox.height / 2;

  const toCenterX = centerX - midX;
  const toCenterY = centerY - midY;
  const dot = nx * toCenterX + ny * toCenterY;
  const sign = dot > 0 ? -1 : 1;

  const offset = 9.0 * sign;
  const extStart = 2.0 * sign;
  const extEnd = 11.0 * sign;

  const p1x = edge.start.x + nx * offset;
  const p1y = edge.start.y + ny * offset;
  const p2x = edge.end.x + nx * offset;
  const p2y = edge.end.y + ny * offset;

  const dimMidX = (p1x + p2x) / 2;
  const dimMidY = (p1y + p2y) / 2;

  return (
    <g key={`dim-${edge.index}`} className="dimension-group" opacity="0.9">
      {/* Extension Line 1 */}
      <line
        x1={edge.start.x + nx * extStart}
        y1={edge.start.y + ny * extStart}
        x2={edge.start.x + nx * extEnd}
        y2={edge.start.y + ny * extEnd}
        stroke="#94a3b8"
        strokeWidth="0.6"
        strokeDasharray="2 1"
      />
      {/* Extension Line 2 */}
      <line
        x1={edge.end.x + nx * extStart}
        y1={edge.end.y + ny * extStart}
        x2={edge.end.x + nx * extEnd}
        y2={edge.end.y + ny * extEnd}
        stroke="#94a3b8"
        strokeWidth="0.6"
        strokeDasharray="2 1"
      />

      {/* Dimension Line */}
      <line
        x1={p1x}
        y1={p1y}
        x2={p2x}
        y2={p2y}
        stroke="#475569"
        strokeWidth="0.8"
        markerStart="url(#dimensionTick)"
        markerEnd="url(#dimensionTick)"
      />

      {/* Dimension Value Pill */}
      <g transform={`translate(${dimMidX}, ${dimMidY})`}>
        <rect
          x="-9"
          y="-3.5"
          width="18"
          height="7"
          rx="2"
          ry="2"
          fill="#ffffff"
          stroke="#cbd5e1"
          strokeWidth="0.6"
        />
        <text
          x="0"
          y="1.2"
          textAnchor="middle"
          fontSize="3.2"
          fontWeight="700"
          fill="#1e293b"
          fontFamily="system-ui, -apple-system, sans-serif"
        >
          {edge.lengthInches.toFixed(1)}"
        </text>
      </g>
    </g>
  );
}

function renderEdgeTag(edge: EdgeSegment, isHovered: boolean) {
  const midX = (edge.start.x + edge.end.x) / 2;
  const midY = (edge.start.y + edge.end.y) / 2;

  return (
    <g transform={`translate(${midX}, ${midY})`} className="edge-tag">
      <circle
        r={isHovered ? '3.5' : '2.8'}
        fill={edge.isExposed ? '#0284c7' : '#64748b'}
        stroke="#ffffff"
        strokeWidth="0.8"
      />
      <text
        y="0.9"
        textAnchor="middle"
        fontSize="2.4"
        fontWeight="800"
        fill="#ffffff"
      >
        {edge.isExposed ? 'F' : 'W'}
      </text>
    </g>
  );
}
