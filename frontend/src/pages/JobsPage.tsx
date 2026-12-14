import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type MouseEvent } from 'react';
import { Link } from 'react-router-dom';
import { deleteJob, getJobs, Job } from '../api';

export function JobsPage() {
  const queryClient = useQueryClient();
  const { data: jobs, isLoading, error } = useQuery<Job[]>({
    queryKey: ['jobs'],
    queryFn: getJobs,
  });

  const [searchTerm, setSearchTerm] = useState('');
  const [materialFilter, setMaterialFilter] = useState('All');

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteJob(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['jobs'] });
    },
  });

  const handleDelete = (e: MouseEvent, job: Job) => {
    e.preventDefault();
    e.stopPropagation();
    if (window.confirm(`Are you sure you want to delete job #${job.id} for "${job.customerName}"?`)) {
      deleteMutation.mutate(job.id);
    }
  };

  if (error) {
    return (
      <div className="card error-box">
        <h2>Failed to load jobs</h2>
        <p className="errors">{error.message}</p>
      </div>
    );
  }

  if (isLoading || !jobs) {
    return (
      <div className="workspace-loading">
        <div className="spinner" />
        <p>Loading jobs...</p>
      </div>
    );
  }

  // Filter jobs
  const filteredJobs = jobs.filter((job) => {
    const matchesSearch =
      job.customerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (job.projectAddress && job.projectAddress.toLowerCase().includes(searchTerm.toLowerCase())) ||
      job.shapeType.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesMaterial =
      materialFilter === 'All' || job.material.toLowerCase() === materialFilter.toLowerCase();

    return matchesSearch && matchesMaterial;
  });

  // Calculate KPIs
  const totalPipelineValue = jobs.reduce((sum, j) => sum + (j.estimatedTotal || 0), 0);
  const avgJobValue = jobs.length > 0 ? totalPipelineValue / jobs.length : 0;
  const totalSqFt = jobs.reduce((sum, j) => sum + (j.billableAreaSqFt || 0), 0);

  const formatCurrency = (amt: number) =>
    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2 }).format(amt);

  return (
    <div className="dashboard-container">
      {/* Dashboard Header */}
      <div className="dashboard-header">
        <div>
          <h1>Countertop Quoting Dashboard</h1>
          <p className="subtitle">Fabrication Estimates & Production Jobs</p>
        </div>
        <Link to="/jobs/new" className="button button-primary">
          + New Countertop Quote
        </Link>
      </div>

      {/* KPI Summary Cards */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <span className="kpi-label">Active Quotes & Jobs</span>
          <span className="kpi-value">{jobs.length}</span>
          <span className="kpi-sub">{totalSqFt.toFixed(1)} billable sq ft in pipeline</span>
        </div>
        <div className="kpi-card highlight">
          <span className="kpi-label">Total Pipeline Value</span>
          <span className="kpi-value">{formatCurrency(totalPipelineValue)}</span>
          <span className="kpi-sub">Across all fabrication designs</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Average Quote Value</span>
          <span className="kpi-value">{formatCurrency(avgJobValue)}</span>
          <span className="kpi-sub">Includes stone, edging & cutouts</span>
        </div>
      </div>

      {/* Filters & Search Toolbar */}
      <div className="toolbar-row">
        <div className="search-box">
          <input
            type="text"
            placeholder="Search by customer, address, or shape..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="search-input"
          />
        </div>

        <div className="filter-group">
          <label htmlFor="material-filter">Filter Material:</label>
          <select
            id="material-filter"
            value={materialFilter}
            onChange={(e) => setMaterialFilter(e.target.value)}
            className="filter-select"
          >
            <option value="All">All Materials</option>
            <option value="Granite">Granite</option>
            <option value="Quartz">Quartz</option>
            <option value="Marble">Marble</option>
          </select>
        </div>
      </div>

      {/* Jobs Table */}
      {filteredJobs.length === 0 ? (
        <div className="card empty-dashboard-state">
          <h3>No jobs found matching your criteria</h3>
          <p className="muted">Try adjusting your search terms or create a new countertop quote.</p>
          <Link to="/jobs/new" className="button button-primary mt-3">Create New Job</Link>
        </div>
      ) : (
        <div className="table-responsive card no-padding">
          <table className="jobs-table">
            <thead>
              <tr>
                <th className="col-id">#</th>
                <th className="col-customer">Customer & Project</th>
                <th className="col-shape">Layout & Dimensions</th>
                <th className="col-material">Material & Edging</th>
                <th className="col-area">Billable Area</th>
                <th className="col-total">Estimated Total</th>
                <th className="col-date">Date</th>
                <th className="col-actions">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredJobs.map((job) => (
                <tr key={job.id} className="job-row">
                  <td className="col-id font-mono font-semibold">#{job.id}</td>
                  <td className="col-customer">
                    <Link to={`/jobs/${job.id}`} className="customer-link">
                      <span className="customer-name-text">{job.customerName}</span>
                    </Link>
                    {job.projectAddress && <span className="customer-addr">{job.projectAddress}</span>}
                  </td>
                  <td className="col-shape">
                    <div className="shape-summary-cell">
                      <span className="shape-badge">{job.shapeType || 'Rectangle'}</span>
                      <span className="dims-text">{job.dimensionsSummary || '—'}</span>
                    </div>
                  </td>
                  <td className="col-material">
                    <div className="material-summary-cell">
                      <span className="material-text font-semibold">{job.material || 'Granite'}</span>
                      <span className="edge-text">{job.edgeProfile || 'Eased'} • {job.sinkType && job.sinkType !== 'None' ? `${job.sinkType} Sink` : 'No sink'}</span>
                    </div>
                  </td>
                  <td className="col-area">
                    <span className="area-value">{job.billableAreaSqFt ? `${job.billableAreaSqFt.toFixed(1)} sq ft` : '—'}</span>
                    <small className="muted block">{job.exposedLinearFt ? `${job.exposedLinearFt.toFixed(1)} lf edge` : ''}</small>
                  </td>
                  <td className="col-total font-semibold text-lg">
                    {formatCurrency(job.estimatedTotal || 0)}
                  </td>
                  <td className="col-date text-muted text-sm">
                    {job.createdDate ? new Date(job.createdDate).toLocaleDateString() : '—'}
                  </td>
                  <td className="col-actions">
                    <div className="action-buttons-group">
                      <Link to={`/jobs/${job.id}`} className="button button-sm button-secondary">
                        Open Studio
                      </Link>
                      <button
                        type="button"
                        className="button button-sm button-ghost-danger"
                        onClick={(e) => handleDelete(e, job)}
                        title="Delete Job"
                      >
                        ✕
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
