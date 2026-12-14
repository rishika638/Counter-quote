import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  CountertopConfiguration,
  deleteJob,
  getJob,
  QuoteResultDto,
  updateJob,
  calculateQuote,
} from '../api';
import { CountertopCanvas } from '../components/CountertopCanvas';
import { QuoteBreakdown } from '../components/QuoteBreakdown';
import { ShapeControls } from '../components/ShapeControls';
import { SpecificationControls } from '../components/SpecificationControls';
import { calculateClientGeometry } from '../services/geometry';

export function JobPage() {
  const { id } = useParams<{ id: string }>();
  const jobId = Number(id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  // Load Job
  const { data: job, isLoading, error } = useQuery({
    queryKey: ['jobs', jobId],
    queryFn: () => getJob(jobId),
  });

  // Local State
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [projectAddress, setProjectAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [status, setStatus] = useState('Quoted');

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
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [saveSuccessMessage, setSaveSuccessMessage] = useState<string | null>(null);

  // Initialize state when job loads
  useEffect(() => {
    if (job) {
      setCustomerName(job.customerName || '');
      setCustomerEmail(job.customerEmail || '');
      setCustomerPhone(job.customerPhone || '');
      setProjectAddress(job.projectAddress || '');
      setNotes(job.notes || '');
      setStatus(job.status || 'Quoted');

      if (job.configurationJson) {
        try {
          const parsed = JSON.parse(job.configurationJson) as CountertopConfiguration;
          setConfig(parsed);
        } catch {
          // Keep default
        }
      } else {
        // Construct from job fields
        setConfig((prev) => ({
          ...prev,
          material: job.material || 'Granite',
          shapeType: job.shapeType || 'Rectangle',
          edgeProfile: job.edgeProfile || 'Eased',
          cornerTreatment: job.cornerTreatment || 'Standard',
          cornerCount: job.cornerCount,
          sink: {
            ...prev.sink,
            sinkType: job.sinkType || 'None',
            faucetHoles: job.faucetHoleCount || 1,
          },
          wastePercentage: job.wastePercentage || 10,
        }));
      }
      setHasUnsavedChanges(false);
    }
  }, [job]);

  // Client Geometry for immediate responsive redraw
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

  // Mutation to save changes
  const saveMutation = useMutation({
    mutationFn: () => {
      if (!job) throw new Error('Job not loaded');
      return updateJob({
        ...job,
        customerName,
        customerEmail,
        customerPhone,
        projectAddress,
        notes,
        status,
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
    onSuccess: (updated) => {
      queryClient.setQueryData(['jobs', jobId], updated);
      queryClient.invalidateQueries({ queryKey: ['jobs'] });
      setHasUnsavedChanges(false);
      setSaveSuccessMessage('Job saved successfully.');
      setTimeout(() => setSaveSuccessMessage(null), 3000);
    },
  });

  // Mutation to delete job
  const deleteMutation = useMutation({
    mutationFn: () => deleteJob(jobId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['jobs'] });
      navigate('/');
    },
  });

  const handleConfigChange = (updates: Partial<CountertopConfiguration>) => {
    setConfig((prev) => ({ ...prev, ...updates }));
    setHasUnsavedChanges(true);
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
      // Restore default
      handleConfigChange({ exposedEdges: undefined });
    }
  };

  const handleDelete = () => {
    if (window.confirm(`Are you sure you want to delete job #${jobId} (${customerName})? This cannot be undone.`)) {
      deleteMutation.mutate();
    }
  };

  if (isLoading) {
    return (
      <div className="workspace-loading">
        <div className="spinner" />
        <p>Loading countertop workspace...</p>
      </div>
    );
  }

  if (error || !job) {
    return (
      <div className="card error-box">
        <h2>Job Not Found</h2>
        <p className="errors">{error?.message || 'Unable to locate job record.'}</p>
        <Link to="/" className="button">Back to Jobs</Link>
      </div>
    );
  }

  return (
    <div className="workspace-layout">
      {/* Top Action Bar */}
      <div className="workspace-top-bar">
        <div className="top-bar-left">
          <Link to="/" className="back-link">← All Jobs</Link>
          <div className="job-title-wrapper">
            <h1>{customerName || `Job #${job.id}`}</h1>
            <span className="job-badge">Job #{job.id}</span>
            <span className={`status-pill status-${status.toLowerCase()}`}>{status}</span>
            {hasUnsavedChanges && <span className="unsaved-badge">• Unsaved changes</span>}
          </div>
        </div>

        <div className="top-bar-actions">
          {saveSuccessMessage && <span className="success-toast">{saveSuccessMessage}</span>}
          <button
            type="button"
            className="button button-danger"
            onClick={handleDelete}
            disabled={deleteMutation.isPending}
          >
            Delete
          </button>
          <button
            type="button"
            className="button button-primary"
            onClick={() => saveMutation.mutate()}
            disabled={saveMutation.isPending}
          >
            {saveMutation.isPending ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </div>

      {saveMutation.error && (
        <div className="errors mb-4">{saveMutation.error.message}</div>
      )}

      {/* Main Studio Grid: Left (Controls), Center/Right (Drawing & Quote) */}
      <div className="workspace-grid">
        {/* Left Column: Customer Details & Configuration Controls */}
        <div className="workspace-left-panel">
          {/* Customer Details Accordion/Card */}
          <section className="card customer-info-card">
            <div className="card-header-sm">
              <h3>Customer & Project Information</h3>
            </div>
            <div className="form-grid">
              <div className="input-field">
                <label htmlFor="customer-name">Customer Name</label>
                <input
                  id="customer-name"
                  value={customerName}
                  onChange={(e) => {
                    setCustomerName(e.target.value);
                    setHasUnsavedChanges(true);
                  }}
                  required
                />
              </div>

              <div className="grid-2-col">
                <div className="input-field">
                  <label htmlFor="customer-email">Email</label>
                  <input
                    id="customer-email"
                    type="email"
                    value={customerEmail}
                    onChange={(e) => {
                      setCustomerEmail(e.target.value);
                      setHasUnsavedChanges(true);
                    }}
                    placeholder="client@example.com"
                  />
                </div>
                <div className="input-field">
                  <label htmlFor="customer-phone">Phone</label>
                  <input
                    id="customer-phone"
                    value={customerPhone}
                    onChange={(e) => {
                      setCustomerPhone(e.target.value);
                      setHasUnsavedChanges(true);
                    }}
                    placeholder="(555) 000-0000"
                  />
                </div>
              </div>

              <div className="input-field">
                <label htmlFor="project-address">Project Address / Location</label>
                <input
                  id="project-address"
                  value={projectAddress}
                  onChange={(e) => {
                    setProjectAddress(e.target.value);
                    setHasUnsavedChanges(true);
                  }}
                  placeholder="Street, City, State"
                />
              </div>

              <div className="input-field">
                <label htmlFor="job-notes">Job Notes / Special Requirements</label>
                <textarea
                  id="job-notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => {
                    setNotes(e.target.value);
                    setHasUnsavedChanges(true);
                  }}
                  placeholder="Seam placement preferences, slab lot, radius instructions..."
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

        {/* Right Column: Visual Drawing Canvas & Itemized Quote Breakdown */}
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
