import { type FC } from 'react';
import { CountertopConfiguration, GeometryResult } from '../api';

interface SpecificationControlsProps {
  config: CountertopConfiguration;
  geometry: GeometryResult;
  onChange: (updates: Partial<CountertopConfiguration>) => void;
  onToggleEdge: (index: number) => void;
}

export const SpecificationControls: FC<SpecificationControlsProps> = ({
  config,
  geometry,
  onChange,
  onToggleEdge,
}) => {
  const materials = [
    {
      id: 'Granite',
      name: 'Granite',
      rate: 55,
      type: 'Natural Stone',
      description: 'Durable, heat-resistant natural igneous stone. Unique veining and patterns.',
    },
    {
      id: 'Quartz',
      name: 'Quartz',
      rate: 70,
      type: 'Engineered Stone',
      description: 'Non-porous, stain-resistant blend of 93% natural quartz and polymer resins.',
    },
    {
      id: 'Marble',
      name: 'Marble',
      rate: 85,
      type: 'Premium Natural Stone',
      description: 'Classic luxury metamorphic stone with distinct soft grey veining. Requires sealing.',
    },
  ];

  const edgeProfiles = [
    { id: 'Eased', name: 'Eased', upgradeRate: 0, tag: 'Standard Included', desc: 'Flat polished face with softened 1/8" top & bottom bevels.' },
    { id: 'Beveled', name: 'Beveled', upgradeRate: 12, tag: '+$12 / lin ft', desc: 'Crisp 45-degree angle along the upper countertop edge.' },
    { id: 'Half Bullnose', name: 'Half Bullnose', upgradeRate: 15, tag: '+$15 / lin ft', desc: 'Smooth rounded upper curve with flat vertical lower edge.' },
    { id: 'Full Bullnose', name: 'Full Bullnose', upgradeRate: 20, tag: '+$20 / lin ft', desc: 'Complete 180-degree semicircular rounded edge.' },
    { id: 'Ogee', name: 'Ogee', upgradeRate: 28, tag: '+$28 / lin ft', desc: 'Elegant classical double-curve S-shaped architectural profile.' },
  ];

  const cornerTreatments = [
    { id: 'Standard', name: 'Standard 90°', rate: 0, desc: 'Clean square 90° corner with softened eased edge.' },
    { id: 'Radius', name: 'Radius Round', rate: 25, desc: 'Machined and polished rounded corner (1" to 3" radius).' },
    { id: 'Clipped', name: 'Clipped Chamfer', rate: 20, desc: 'Clean 45° diagonal clipped corner.' },
  ];

  const sinkTypes = [
    { id: 'None', name: 'No Sink Cutout', fee: 0, desc: 'Solid uninterrupted surface.' },
    { id: 'Undermount', name: 'Undermount Sink', fee: 225, desc: 'Machine cutout with hand-polished exposed inner stone rim.' },
    { id: 'DropIn', name: 'Drop-In / Top Mount', fee: 120, desc: 'Rough-cut opening for rimmed drop-in sink.' },
    { id: 'Cooktop', name: 'Cooktop Cutout', fee: 150, desc: 'Precision appliance cutout with stress-relief corners.' },
    { id: 'Farmhouse', name: 'Apron / Farmhouse', fee: 275, desc: 'Front apron notch with polished return side faces.' },
  ];

  return (
    <div className="specifications-container">
      {/* 2. Material Selection */}
      <div className="control-section">
        <div className="section-header">
          <h3>2. Material Selection</h3>
          <span className="section-subtitle">Includes templating, cutting & standard eased edge</span>
        </div>

        <div className="material-card-grid">
          {materials.map((mat) => {
            const isSelected = config.material.toLowerCase() === mat.id.toLowerCase();
            return (
              <div
                key={mat.id}
                className={`selection-card material-card ${isSelected ? 'selected' : ''}`}
                onClick={() => onChange({ material: mat.id })}
              >
                <div className="card-top">
                  <div className="card-title-group">
                    <span className="card-title">{mat.name}</span>
                    <span className="card-sub">{mat.type}</span>
                  </div>
                  <span className="card-price">${mat.rate} <small>/ sq ft</small></span>
                </div>
                <p className="card-description">{mat.description}</p>
              </div>
            );
          })}
        </div>

        {/* Slab Yield & Waste Allowance */}
        <div className="waste-allowance-box">
          <div className="waste-header">
            <div>
              <label htmlFor="waste-input" className="waste-label">Slab Yield & Waste Factor</label>
              <p className="hint-text">
                Countertops are cut from rectangular slabs. Standard allowance for cuts, seams, and kerf: 10% for rectangles, 15% for L-shapes, 20% for U-shapes.
              </p>
            </div>
            <div className="waste-value-display">
              <input
                id="waste-input"
                type="number"
                min="0"
                max="35"
                step="1"
                value={config.wastePercentage}
                onChange={(e) => onChange({ wastePercentage: parseFloat(e.target.value) || 0 })}
                className="waste-input"
              />
              <span className="percent-sign">%</span>
            </div>
          </div>
          <input
            type="range"
            min="0"
            max="30"
            step="1"
            value={config.wastePercentage}
            onChange={(e) => onChange({ wastePercentage: parseFloat(e.target.value) || 0 })}
            className="waste-slider"
          />
        </div>
      </div>

      {/* 3. Edge Profile */}
      <div className="control-section">
        <div className="section-header">
          <h3>3. Edge Profile Treatment</h3>
          <span className="section-subtitle">Applies to all exposed/finished edges</span>
        </div>

        <div className="edge-profile-grid">
          {edgeProfiles.map((edge) => {
            const isSelected = config.edgeProfile.toLowerCase() === edge.id.toLowerCase();
            return (
              <div
                key={edge.id}
                className={`selection-card edge-card ${isSelected ? 'selected' : ''}`}
                onClick={() => onChange({ edgeProfile: edge.id })}
              >
                <div className="card-top">
                  <span className="card-title">{edge.name}</span>
                  <span className={`badge ${edge.upgradeRate === 0 ? 'badge-neutral' : 'badge-accent'}`}>
                    {edge.tag}
                  </span>
                </div>
                <p className="card-description">{edge.desc}</p>
              </div>
            );
          })}
        </div>

        {/* Edge-by-Edge Exposed vs Wall Configurator */}
        <div className="edges-detail-table">
          <h4>Edge Configuration ({geometry.edges.length} Edges)</h4>
          <p className="hint-text">Click any edge below or directly on the 2D drawing to toggle Finished vs Wall.</p>
          <div className="edge-list-grid">
            {geometry.edges.map((edge) => (
              <div
                key={edge.index}
                className={`edge-row-card ${edge.isExposed ? 'is-exposed' : 'is-wall'}`}
                onClick={() => onToggleEdge(edge.index)}
              >
                <div className="edge-row-info">
                  <span className="edge-row-badge">{edge.isExposed ? 'Finished' : 'Wall'}</span>
                  <span className="edge-row-label">{edge.label}</span>
                </div>
                <div className="edge-row-measure">
                  <span>{edge.lengthInches.toFixed(1)}"</span>
                  <button type="button" className="edge-toggle-btn">
                    {edge.isExposed ? 'Set as Wall' : 'Set as Finished'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 4. Corners & Sink Cutouts */}
      <div className="control-section">
        <div className="section-header">
          <h3>4. Corners & Sink Cutout</h3>
        </div>

        {/* Corners */}
        <div className="sub-section">
          <h4>Corner Treatment</h4>
          <div className="corner-grid">
            {cornerTreatments.map((ct) => {
              const isSelected = config.cornerTreatment.toLowerCase() === ct.id.toLowerCase();
              return (
                <div
                  key={ct.id}
                  className={`selection-card corner-card ${isSelected ? 'selected' : ''}`}
                  onClick={() => onChange({ cornerTreatment: ct.id })}
                >
                  <div className="card-top">
                    <span className="card-title">{ct.name}</span>
                    <span className="card-price">{ct.rate === 0 ? 'Included' : `+$${ct.rate} / corner`}</span>
                  </div>
                  <p className="card-description">{ct.desc}</p>
                </div>
              );
            })}
          </div>

          <div className="corner-count-row">
            <div>
              <label htmlFor="corner-count">Treated Corners (0 to {geometry.detectedExposedCorners}):</label>
              <span className="input-hint block">
                Topologically detected {geometry.detectedExposedCorners} eligible corner{geometry.detectedExposedCorners === 1 ? '' : 's'} where finished edges meet.
              </span>
            </div>
            <div className="stepper-group">
              <button
                type="button"
                className="step-btn"
                onClick={() => {
                  const current = config.cornerCount ?? geometry.detectedExposedCorners;
                  onChange({ cornerCount: Math.max(0, current - 1) });
                }}
                disabled={(config.cornerCount ?? geometry.detectedExposedCorners) <= 0}
              >
                −
              </button>
              <input
                id="corner-count"
                type="number"
                min="0"
                max={geometry.detectedExposedCorners}
                value={config.cornerCount ?? geometry.detectedExposedCorners}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10) || 0;
                  onChange({ cornerCount: Math.min(Math.max(0, val), geometry.detectedExposedCorners) });
                }}
                className="stepper-input"
              />
              <button
                type="button"
                className="step-btn"
                onClick={() => {
                  const current = config.cornerCount ?? geometry.detectedExposedCorners;
                  onChange({ cornerCount: Math.min(geometry.detectedExposedCorners, current + 1) });
                }}
                disabled={(config.cornerCount ?? geometry.detectedExposedCorners) >= geometry.detectedExposedCorners}
              >
                +
              </button>
            </div>
          </div>
        </div>

        {/* Sink Cutout */}
        <div className="sub-section">
          <h4>Sink & Appliance Cutout</h4>
          <div className="sink-grid">
            {sinkTypes.map((sinkOption) => {
              const isSelected = (config.sink?.sinkType || 'None').toLowerCase() === sinkOption.id.toLowerCase();
              return (
                <div
                  key={sinkOption.id}
                  className={`selection-card sink-card ${isSelected ? 'selected' : ''}`}
                  onClick={() =>
                    onChange({
                      sink: {
                        ...config.sink,
                        sinkType: sinkOption.id,
                        widthInches: config.sink?.widthInches || 30,
                        depthInches: config.sink?.depthInches || 18,
                        faucetHoles: config.sink?.faucetHoles || 1,
                        centerX: 0, // Recalculates to center
                        centerY: 0,
                      },
                    })
                  }
                >
                  <div className="card-top">
                    <span className="card-title">{sinkOption.name}</span>
                    <span className="card-price">{sinkOption.fee === 0 ? 'None' : `+$${sinkOption.fee}`}</span>
                  </div>
                  <p className="card-description">{sinkOption.desc}</p>
                </div>
              );
            })}
          </div>

          {config.sink?.sinkType && config.sink.sinkType.toLowerCase() !== 'none' && (
            <div className="sink-details-panel">
              <div className="grid-3-col">
                <div className="input-field">
                  <label htmlFor="sink-width">Cutout Width (in)</label>
                  <input
                    id="sink-width"
                    type="number"
                    min="10"
                    max="48"
                    step="0.5"
                    value={config.sink.widthInches}
                    onChange={(e) =>
                      onChange({
                        sink: { ...config.sink, widthInches: parseFloat(e.target.value) || 30 },
                      })
                    }
                  />
                </div>
                <div className="input-field">
                  <label htmlFor="sink-depth">Cutout Depth (in)</label>
                  <input
                    id="sink-depth"
                    type="number"
                    min="10"
                    max="28"
                    step="0.5"
                    value={config.sink.depthInches}
                    onChange={(e) =>
                      onChange({
                        sink: { ...config.sink, depthInches: parseFloat(e.target.value) || 18 },
                      })
                    }
                  />
                </div>
                <div className="input-field">
                  <label htmlFor="faucet-holes">Faucet / Accessory Holes</label>
                  <select
                    id="faucet-holes"
                    value={config.sink.faucetHoles || 1}
                    onChange={(e) =>
                      onChange({
                        sink: { ...config.sink, faucetHoles: parseInt(e.target.value, 10) || 1 },
                      })
                    }
                  >
                    <option value={1}>1 Hole (Included)</option>
                    <option value={2}>2 Holes (+$15.00)</option>
                    <option value={3}>3 Holes (+$30.00)</option>
                    <option value={4}>4 Holes (+$45.00)</option>
                  </select>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
