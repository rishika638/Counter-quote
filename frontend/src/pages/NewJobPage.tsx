import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState, useEffect, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  calculateQuote,
  CountertopConfiguration,
  createJob,
  QuoteResultDto,
} from '../api';
import { CountertopCanvas } from '../components/CountertopCanvas';
import { QuoteBreakdown } from '../components/QuoteBreakdown';
import { ShapeControls } from '../components/ShapeControls';
import { SpecificationControls } from '../components/SpecificationControls';
import { calculateClientGeometry } from '../services/geometry';

export function NewJobPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  // Customer Details
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [projectAddress, setProjectAddress] = useState('');
  const [notes, setNotes] = useState('');

  // Countertop Configuration
  const [config, setConfig] = useState<CountertopConfiguration>({
    shapeType: 'Rectangle',
    length: 96,
    depth: 25.5,
    lengthA: 108,
    depthA: 25.5,
    lengthB: 72,
    depthB: 25.5,
    returnSide: 'Right',
    backWidth: 120,
    backDepth: 25.5,
    leftLength: 84,
    leftDepth: 25.5,
    rightLength: 84,
    rightDepth: 25.5,
    material: 'Granite',
    edgeProfile: 'Eased',
    cornerTreatment: 'Standard',
    cornerCount: 2,
    sink: {
      sinkType: 'None',
      widthInches: 30,
      depthInches: 18,
      centerX: 0,
      centerY: 0,
      faucetHoles: 1,
    },
    wastePercentage: 10,
  });

  const [serverQuote, setServerQuote] = useState<QuoteResultDto | null>(null);
  const [isCalculating, setIsCalculating] = useState(false);

  // Client Geometry for responsive 60fps redraw
  const clientGeometry = useMemo(() => {
    return calculateClientGeometry(config);
  }, [config]);

  // Debounced server calculation
  useEffect(() => {
    const timer = setTimeout(async () => {
      try {
        setIsCalculating(true);
        const res = await calculateQuote(config);
        setServerQuote(res);
      } catch (err) {
        console.error('Failed to calculate server quote:', err);
      } finally {
        setIsCalculating(false);
      }
    }, 200);

    return () => clearTimeout(timer);
  }, [config]);

  const saveMutation = useMutation({
    mutationFn: () => {
      return createJob({
        customerName: customerName.trim() || 'Untitled Countertop Job',
        customerEmail,
        customerPhone,
        projectAddress,
        notes,
        status: 'Quoted',
        material: config.material,
        shapeType: config.shapeType,
        edgeProfile: config.edgeProfile,
        cornerTreatment: config.cornerTreatment,
        cornerCount: config.cornerCount ?? clientGeometry.detectedExposedCorners,
        sinkType: config.sink?.sinkType || 'None',
        sinkCount: config.sink?.sinkType && config.sink.sinkType.toLowerCase() !== 'none' ? 1 : 0,
        faucetHoleCount: config.sink?.faucetHoles || 1,
        wastePercentage: config.wastePercentage,
        configurationJson: JSON.stringify(config),
      });
    },
    onSuccess: (job) => {
      queryClient.invalidateQueries({ queryKey: ['jobs'] });
      navigate(`/jobs/${job.id}`);
    },
  });

  const handleConfigChange = (updates: Partial<CountertopConfiguration>) => {
    setConfig((prev) => ({ ...prev, ...updates }));
  };

  const handleToggleEdge = (edgeIndex: number) => {
    const totalEdges = clientGeometry.edges.length;
    const currentExposed = config.exposedEdges
      ? [...config.exposedEdges]
      : clientGeometry.edges.map((e) => e.isExposed);

    while (currentExposed.length < totalEdges) {
      currentExposed.push(true);
    }

    currentExposed[edgeIndex] = !currentExposed[edgeIndex];
    handleConfigChange({ exposedEdges: currentExposed });
  };

  const handleSetAllEdgesExposed = (allExposed: boolean) => {
    if (allExposed) {
      const allTrue = clientGeometry.edges.map(() => true);
      handleConfigChange({ exposedEdges: allTrue });
    } else {
      handleConfigChange({ exposedEdges: undefined });
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!customerName.trim()) {
      alert('Please enter a customer or project name.');
      return;
    }
    saveMutation.mutate();
  };

  return (
    <div className="workspace-layout">
      {/* Top Header */}
      <div className="workspace-top-bar">
        <div className="top-bar-left">
          <Link to="/" className="back-link">← All Jobs</Link>
          <div className="job-title-wrapper">
            <h1>New Countertop Estimate</h1>
            <span className="badge badge-accent">Draft Design</span>
          </div>
        </div>

        <div className="top-bar-actions">
          <button
            type="button"
            className="button button-primary"
            onClick={handleSubmit}
            disabled={saveMutation.isPending}
          >
            {saveMutation.isPending ? 'Creating Job...' : 'Save & Create Job'}
          </button>
        </div>
      </div>

      {saveMutation.error && (
        <div className="errors mb-4">{saveMutation.error.message}</div>
      )}

      {/* Main Studio Grid */}
      <div className="workspace-grid">
        {/* Left Column: Form & Controls */}
        <div className="workspace-left-panel">
          {/* Customer Form */}
          <section className="card customer-info-card">
            <div className="card-header-sm">
              <h3>Customer & Project Information</h3>
            </div>
            <div className="form-grid">
              <div className="input-field">
                <label htmlFor="new-customer-name">
                  Customer / Project Name <span className="text-danger">*</span>
                </label>
                <input
                  id="new-customer-name"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g. Smith - Kitchen Remodel"
                  required
                />
              </div>

              <div className="grid-2-col">
                <div className="input-field">
                  <label htmlFor="new-customer-email">Email</label>
                  <input
                    id="new-customer-email"
                    type="email"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="client@example.com"
                  />
                </div>
                <div className="input-field">
                  <label htmlFor="new-customer-phone">Phone</label>
                  <input
                    id="new-customer-phone"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="(555) 000-0000"
                  />
                </div>
              </div>

              <div className="input-field">
                <label htmlFor="new-project-address">Project Address / Location</label>
                <input
                  id="new-project-address"
                  value={projectAddress}
                  onChange={(e) => setProjectAddress(e.target.value)}
                  placeholder="Street address, city"
                />
              </div>

              <div className="input-field">
                <label htmlFor="new-job-notes">Job Notes</label>
                <textarea
                  id="new-job-notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Specific requirements, seam locations, slab preferences..."
                />
              </div>
            </div>
          </section>

          {/* Step 1: Shape & Dimensions */}
          <ShapeControls config={config} onChange={handleConfigChange} />

          {/* Steps 2-4: Materials, Edges, Corners, Sinks */}
          <SpecificationControls
            config={config}
            geometry={clientGeometry}
            onChange={handleConfigChange}
            onToggleEdge={handleToggleEdge}
          />
        </div>

        {/* Right Column: Visual Canvas & Quote */}
        <div className="workspace-right-panel">
          <div className="sticky-canvas-wrapper">
            <CountertopCanvas
              geometry={clientGeometry}
              material={config.material}
              sink={config.sink}
              onToggleEdge={handleToggleEdge}
              onSetAllEdgesExposed={handleSetAllEdgesExposed}
            />

            <QuoteBreakdown
              quote={serverQuote}
              isLoading={isCalculating}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
