import { type FC } from 'react';
import { CountertopConfiguration } from '../api';

interface ShapeControlsProps {
  config: CountertopConfiguration;
  onChange: (updates: Partial<CountertopConfiguration>) => void;
}

export const ShapeControls: FC<ShapeControlsProps> = ({ config, onChange }) => {
  const handleShapeSelect = (shape: string) => {
    let defaultWaste = 10;
    if (shape === 'LShape') defaultWaste = 15;
    if (shape === 'UShape') defaultWaste = 20;

    onChange({
      shapeType: shape,
      exposedEdges: undefined, // Reset custom edges to shape defaults
      wastePercentage: defaultWaste,
    });
  };

  return (
    <div className="control-section">
      <div className="section-header">
        <h3>1. Countertop Shape & Dimensions</h3>
      </div>

      {/* Shape Selector Tabs */}
      <div className="shape-tab-group">
        <button
          type="button"
          className={`shape-tab ${config.shapeType === 'Rectangle' ? 'active' : ''}`}
          onClick={() => handleShapeSelect('Rectangle')}
        >
          <svg viewBox="0 0 40 24" className="shape-icon">
            <rect x="2" y="4" width="36" height="16" rx="2" fill="none" stroke="currentColor" strokeWidth="2.5" />
          </svg>
          <span>Rectangle</span>
        </button>

        <button
          type="button"
          className={`shape-tab ${config.shapeType === 'LShape' ? 'active' : ''}`}
          onClick={() => handleShapeSelect('LShape')}
        >
          <svg viewBox="0 0 40 24" className="shape-icon">
            <path d="M 2 4 L 38 4 L 38 12 L 18 12 L 18 22 L 2 22 Z" fill="none" stroke="currentColor" strokeWidth="2.5" />
          </svg>
          <span>L-Shape</span>
        </button>

        <button
          type="button"
          className={`shape-tab ${config.shapeType === 'UShape' ? 'active' : ''}`}
          onClick={() => handleShapeSelect('UShape')}
        >
          <svg viewBox="0 0 40 24" className="shape-icon">
            <path d="M 2 22 L 2 4 L 38 4 L 38 22 L 26 22 L 26 14 L 14 14 L 14 22 Z" fill="none" stroke="currentColor" strokeWidth="2.5" />
          </svg>
          <span>U-Shape</span>
        </button>
      </div>

      {/* Dimensions Form by Shape */}
      <div className="dimension-inputs-container">
        {config.shapeType === 'Rectangle' && (
          <div className="grid-2-col">
            <div className="input-field">
              <label htmlFor="rect-length">
                <span>Length (Width)</span>
                <span className="unit-tag">inches</span>
              </label>
              <div className="number-input-row">
                <input
                  id="rect-length"
                  type="number"
                  min="12"
                  max="360"
                  step="0.5"
                  value={config.length}
                  onChange={(e) => onChange({ length: parseFloat(e.target.value) || 12 })}
                />
              </div>
              <span className="input-hint">Standard run: 72" to 120"</span>
            </div>

            <div className="input-field">
              <label htmlFor="rect-depth">
                <span>Depth</span>
                <span className="unit-tag">inches</span>
              </label>
              <div className="number-input-row">
                <input
                  id="rect-depth"
                  type="number"
                  min="12"
                  max="120"
                  step="0.5"
                  value={config.depth}
                  onChange={(e) => onChange({ depth: parseFloat(e.target.value) || 12 })}
                />
              </div>
              <span className="input-hint">Standard depth: 25.5" (Island: 36" - 48")</span>
            </div>
          </div>
        )}

        {config.shapeType === 'LShape' && (
          <>
            <div className="grid-2-col">
              <div className="input-field">
                <label htmlFor="l-length-a">
                  <span>Main Run Length (A)</span>
                  <span className="unit-tag">inches</span>
                </label>
                <input
                  id="l-length-a"
                  type="number"
                  min="24"
                  max="360"
                  step="0.5"
                  value={config.lengthA}
                  onChange={(e) => onChange({ lengthA: parseFloat(e.target.value) || 24 })}
                />
              </div>

              <div className="input-field">
                <label htmlFor="l-depth-a">
                  <span>Main Run Depth (A)</span>
                  <span className="unit-tag">inches</span>
                </label>
                <input
                  id="l-depth-a"
                  type="number"
                  min="12"
                  max="120"
                  step="0.5"
                  value={config.depthA}
                  onChange={(e) => onChange({ depthA: parseFloat(e.target.value) || 12 })}
                />
              </div>
            </div>

            <div className="grid-2-col">
              <div className="input-field">
                <label htmlFor="l-length-b">
                  <span>Return Run Length (B)</span>
                  <span className="unit-tag">inches</span>
                </label>
                <input
                  id="l-length-b"
                  type="number"
                  min="24"
                  max="360"
                  step="0.5"
                  value={config.lengthB}
                  onChange={(e) => onChange({ lengthB: parseFloat(e.target.value) || 24 })}
                />
              </div>

              <div className="input-field">
                <label htmlFor="l-depth-b">
                  <span>Return Run Depth (B)</span>
                  <span className="unit-tag">inches</span>
                </label>
                <input
                  id="l-depth-b"
                  type="number"
                  min="12"
                  max="120"
                  step="0.5"
                  value={config.depthB}
                  onChange={(e) => onChange({ depthB: parseFloat(e.target.value) || 12 })}
                />
              </div>
            </div>

            <div className="input-field">
              <label>Return Leg Orientation</label>
              <div className="button-toggle-group">
                <button
                  type="button"
                  className={`toggle-btn ${config.returnSide !== 'Left' ? 'active' : ''}`}
                  onClick={() => onChange({ returnSide: 'Right' })}
                >
                  Return on Right
                </button>
                <button
                  type="button"
                  className={`toggle-btn ${config.returnSide === 'Left' ? 'active' : ''}`}
                  onClick={() => onChange({ returnSide: 'Left' })}
                >
                  Return on Left
                </button>
              </div>
            </div>
          </>
        )}

        {config.shapeType === 'UShape' && (
          <>
            <div className="grid-2-col">
              <div className="input-field">
                <label htmlFor="u-back-width">
                  <span>Back Center Width</span>
                  <span className="unit-tag">inches</span>
                </label>
                <input
                  id="u-back-width"
                  type="number"
                  min="48"
                  max="360"
                  step="0.5"
                  value={config.backWidth}
                  onChange={(e) => onChange({ backWidth: parseFloat(e.target.value) || 48 })}
                />
              </div>

              <div className="input-field">
                <label htmlFor="u-back-depth">
                  <span>Back Center Depth</span>
                  <span className="unit-tag">inches</span>
                </label>
                <input
                  id="u-back-depth"
                  type="number"
                  min="12"
                  max="120"
                  step="0.5"
                  value={config.backDepth}
                  onChange={(e) => onChange({ backDepth: parseFloat(e.target.value) || 12 })}
                />
              </div>
            </div>

            <div className="grid-2-col">
              <div className="input-field">
                <label htmlFor="u-left-length">
                  <span>Left Wing Length</span>
                  <span className="unit-tag">inches</span>
                </label>
                <input
                  id="u-left-length"
                  type="number"
                  min="24"
                  max="360"
                  step="0.5"
                  value={config.leftLength}
                  onChange={(e) => onChange({ leftLength: parseFloat(e.target.value) || 24 })}
                />
              </div>

              <div className="input-field">
                <label htmlFor="u-left-depth">
                  <span>Left Wing Depth</span>
                  <span className="unit-tag">inches</span>
                </label>
                <input
                  id="u-left-depth"
                  type="number"
                  min="12"
                  max="120"
                  step="0.5"
                  value={config.leftDepth}
                  onChange={(e) => onChange({ leftDepth: parseFloat(e.target.value) || 12 })}
                />
              </div>
            </div>

            <div className="grid-2-col">
              <div className="input-field">
                <label htmlFor="u-right-length">
                  <span>Right Wing Length</span>
                  <span className="unit-tag">inches</span>
                </label>
                <input
                  id="u-right-length"
                  type="number"
                  min="24"
                  max="360"
                  step="0.5"
                  value={config.rightLength}
                  onChange={(e) => onChange({ rightLength: parseFloat(e.target.value) || 24 })}
                />
              </div>

              <div className="input-field">
                <label htmlFor="u-right-depth">
                  <span>Right Wing Depth</span>
                  <span className="unit-tag">inches</span>
                </label>
                <input
                  id="u-right-depth"
                  type="number"
                  min="12"
                  max="120"
                  step="0.5"
                  value={config.rightDepth}
                  onChange={(e) => onChange({ rightDepth: parseFloat(e.target.value) || 12 })}
                />
              </div>
            </div>
          </>
        )}
      </div>

      {/* Quick Layout Presets */}
      <div className="preset-chips-row">
        <span className="preset-label">Standard Presets:</span>
        {config.shapeType === 'Rectangle' && (
          <>
            <button
              type="button"
              className="chip-btn"
              onClick={() => onChange({ length: 96, depth: 25.5 })}
            >
              Standard 8' Wall Run (96" × 25.5")
            </button>
            <button
              type="button"
              className="chip-btn"
              onClick={() => onChange({ length: 72, depth: 36 })}
            >
              Island Counter (72" × 36")
            </button>
            <button
              type="button"
              className="chip-btn"
              onClick={() => onChange({ length: 48, depth: 22 })}
            >
              Bathroom Vanity (48" × 22")
            </button>
          </>
        )}
        {config.shapeType === 'LShape' && (
          <>
            <button
              type="button"
              className="chip-btn"
              onClick={() => onChange({ lengthA: 108, depthA: 25.5, lengthB: 72, depthB: 25.5 })}
            >
              Standard L-Kitchen (108" × 72")
            </button>
            <button
              type="button"
              className="chip-btn"
              onClick={() => onChange({ lengthA: 120, depthA: 25.5, lengthB: 96, depthB: 25.5 })}
            >
              Large L-Kitchen (120" × 96")
            </button>
          </>
        )}
        {config.shapeType === 'UShape' && (
          <>
            <button
              type="button"
              className="chip-btn"
              onClick={() => onChange({ backWidth: 120, backDepth: 25.5, leftLength: 84, leftDepth: 25.5, rightLength: 84, rightDepth: 25.5 })}
            >
              Chef's U-Kitchen (120" × 84" × 84")
            </button>
          </>
        )}
      </div>
    </div>
  );
};
