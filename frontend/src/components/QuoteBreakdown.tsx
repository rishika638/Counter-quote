import { type FC } from 'react';
import { QuoteResultDto } from '../api';

interface QuoteBreakdownProps {
  quote: QuoteResultDto | null;
  isLoading?: boolean;
}

export const QuoteBreakdown: FC<QuoteBreakdownProps> = ({ quote, isLoading }) => {
  if (isLoading && !quote) {
    return (
      <div className="quote-summary-card loading-state">
        <div className="spinner" />
        <p>Calculating quote...</p>
      </div>
    );
  }

  if (!quote) {
    return (
      <div className="quote-summary-card empty-state">
        <p className="muted">Enter valid dimensions to generate a fabrication quote.</p>
      </div>
    );
  }

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
    }).format(amount);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="quote-summary-card" id="printable-quote">
      <div className="quote-card-header">
        <div>
          <h2>Itemized Fabrication Estimate</h2>
          <span className="quote-id-tag">Professional Fabricator Pricing Model</span>
        </div>
        <button type="button" className="print-btn" onClick={handlePrint} title="Print or Save as PDF">
          🖨️ Print Quote
        </button>
      </div>

      {/* Metrics Banner */}
      <div className="quote-metrics-grid">
        <div className="metric-cell">
          <span className="metric-label">Net Surface Area</span>
          <span className="metric-val">{quote.netAreaSqFt.toFixed(2)} <small>sq ft</small></span>
        </div>
        <div className="metric-cell">
          <span className="metric-label">Slab Waste Allowance</span>
          <span className="metric-val">{quote.wastePercentage}%</span>
        </div>
        <div className="metric-cell highlight">
          <span className="metric-label">Billable Area</span>
          <span className="metric-val">{quote.billableAreaSqFt.toFixed(2)} <small>sq ft</small></span>
        </div>
        <div className="metric-cell">
          <span className="metric-label">Finished Edge Perimeter</span>
          <span className="metric-val">{quote.exposedLinearFt.toFixed(2)} <small>lin ft</small></span>
        </div>
      </div>

      {/* Line Items Table */}
      <div className="quote-table-wrapper">
        <table className="quote-item-table">
          <thead>
            <tr>
              <th className="col-desc">Description & Scope</th>
              <th className="col-qty">Quantity</th>
              <th className="col-rate">Unit Rate</th>
              <th className="col-subtotal">Subtotal</th>
            </tr>
          </thead>
          <tbody>
            {quote.lineItems.map((item) => (
              <tr key={item.id} className="quote-line-row">
                <td className="col-desc">
                  <div className="line-item-desc">
                    <span className="item-title">{item.description}</span>
                    {item.note && <span className="item-note">{item.note}</span>}
                  </div>
                </td>
                <td className="col-qty">
                  {item.quantity.toFixed(item.unit === 'corners' || item.unit === 'holes' || item.unit === 'unit' ? 0 : 2)} {item.unit}
                </td>
                <td className="col-rate">{formatCurrency(item.unitPrice)}</td>
                <td className="col-subtotal font-semibold">{formatCurrency(item.subtotal)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Grand Total & Summary */}
      <div className="quote-totals-section">
        <div className="subtotals-list">
          <div className="subtotal-row">
            <span>Material & Base Fabrication:</span>
            <span>{formatCurrency(quote.materialSubtotal)}</span>
          </div>
          {quote.edgeSubtotal > 0 && (
            <div className="subtotal-row">
              <span>Edge Profile Upgrades:</span>
              <span>{formatCurrency(quote.edgeSubtotal)}</span>
            </div>
          )}
          {quote.cornerSubtotal > 0 && (
            <div className="subtotal-row">
              <span>Corner Treatments:</span>
              <span>{formatCurrency(quote.cornerSubtotal)}</span>
            </div>
          )}
          {quote.sinkSubtotal > 0 && (
            <div className="subtotal-row">
              <span>Sink Cutout & Core Drilling:</span>
              <span>{formatCurrency(quote.sinkSubtotal)}</span>
            </div>
          )}
        </div>

        <div className="grand-total-banner">
          <div className="total-label-group">
            <span className="total-title">Total Estimated Price</span>
            <span className="total-tax-note">USD • Fabrication, Edging & Cutouts Included</span>
          </div>
          <span className="grand-total-amount">{formatCurrency(quote.totalEstimatedPrice)}</span>
        </div>
      </div>

      {/* Fabrication Policy & Assumptions Footnote */}
      <div className="quote-assumptions-box">
        <strong>Fabricator Assumptions & Pricing Model:</strong>
        <p>
          Base fabrication includes digital laser templating, CNC bridge-saw precision cutting, standard eased edge polish, and area-based slab yield allowance. Unit rates and add-on charges shown are configurable prototype estimates based on industry reference models. Actual shop rates depend on supplier slab invoice costs, stone grade, tooling wear, regional labor, and physical slab inventory nesting. Plumber disconnect/reconnect and sink plumbing fixtures excluded.
        </p>
      </div>
    </div>
  );
};
