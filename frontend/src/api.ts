export interface Point2D {
  x: number;
  y: number;
}

export interface EdgeSegment {
  index: number;
  label: string;
  start: Point2D;
  end: Point2D;
  lengthInches: number;
  isExposed: boolean;
  orientation: string;
}

export interface BoundingBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
}

export interface SinkSpecification {
  sinkType: string; // 'None' | 'Undermount' | 'DropIn' | 'Cooktop' | 'Farmhouse'
  widthInches: number;
  depthInches: number;
  centerX: number;
  centerY: number;
  faucetHoles: number;
}

export interface SinkPlacementResult {
  isValid: boolean;
  isClearanceWarning: boolean;
  message?: string;
  x: number;
  y: number;
  width: number;
  depth: number;
  minObservedClearance: number;
  nearestEdgeLabel?: string;
}

export interface GeometryResult {
  isValid: boolean;
  validationErrors: string[];
  validationWarnings: string[];
  vertices: Point2D[];
  edges: EdgeSegment[];
  boundingBox: BoundingBox;
  netAreaSqInches: number;
  netAreaSqFt: number;
  totalPerimeterInches: number;
  exposedPerimeterInches: number;
  exposedLinearFeet: number;
  wallLinearFeet: number;
  detectedExposedCorners: number;
  eligibleCornerIndices: number[];
  sinkPlacement?: SinkPlacementResult;
}

export interface QuoteLineItem {
  id: string;
  category: string;
  description: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  subtotal: number;
  note?: string;
}

export interface CountertopConfiguration {
  shapeType: string; // 'Rectangle' | 'LShape' | 'UShape'
  // Rectangle
  length: number;
  depth: number;
  // L-Shape
  lengthA: number;
  depthA: number;
  lengthB: number;
  depthB: number;
  returnSide: string; // 'Right' | 'Left'
  // U-Shape
  backWidth: number;
  backDepth: number;
  leftLength: number;
  leftDepth: number;
  rightLength: number;
  rightDepth: number;
  // Edges
  exposedEdges?: boolean[];
  // Materials & Specs
  material: string;
  edgeProfile: string;
  cornerTreatment: string;
  cornerCount?: number | null;
  sink: SinkSpecification;
  wastePercentage: number;
}

export interface QuoteResultDto {
  isValid: boolean;
  validationErrors: string[];
  validationWarnings: string[];
  geometry: GeometryResult;
  material: string;
  materialPricePerSqFt: number;
  edgeProfile: string;
  edgePricePerLinearFt: number;
  cornerTreatment: string;
  cornerPricePerUnit: number;
  cornerCount: number;
  eligibleCornerCount: number;
  sinkType: string;
  sinkCutoutPrice: number;
  sinkCount: number;
  faucetHoleCount: number;
  faucetHolePrice: number;
  wastePercentage: number;
  netAreaSqFt: number;
  billableAreaSqFt: number;
  exposedLinearFt: number;
  wallLinearFt: number;
  materialSubtotal: number;
  edgeSubtotal: number;
  cornerSubtotal: number;
  sinkSubtotal: number;
  totalEstimatedPrice: number;
  lineItems: QuoteLineItem[];
}

export interface PricingCatalog {
  materials: Record<string, number>;
  edgeProfiles: Record<string, number>;
  cornerTreatments: Record<string, number>;
  sinkCutouts: Record<string, number>;
  extraFaucetHolePrice: number;
  defaultWastePercentages: Record<string, number>;
}

export interface Job {
  id: number;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  projectAddress: string;
  notes: string;
  material: string;
  shapeType: string;
  dimensionsSummary: string;
  configurationJson: string;
  edgeProfile: string;
  cornerTreatment: string;
  cornerCount: number;
  sinkType: string;
  sinkCount: number;
  faucetHoleCount: number;
  wastePercentage: number;
  netAreaSqFt: number;
  billableAreaSqFt: number;
  exposedLinearFt: number;
  estimatedTotal: number;
  quoteBreakdownJson: string;
  status: string;
  createdDate: string;
  updatedDate: string;
}

export type NewJob = Partial<Job> & {
  customerName: string;
  material: string;
};

async function request<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const response = await fetch(path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) {
    const problem = await response.json().catch(() => null);
    const reasons = problem?.errors ? Object.values(problem.errors).flat().join(' ') : '';
    throw new Error(reasons || `Request failed (${response.status})`);
  }
  if (response.status === 204) {
    return {} as T;
  }
  return response.json();
}

export const getJobs = () => request<Job[]>('/api/jobs');
export const getJob = (id: number) => request<Job>(`/api/jobs/${id}`);
export const createJob = (job: NewJob) => request<Job>('/api/jobs', 'POST', job);
export const updateJob = (job: Job) => request<Job>(`/api/jobs/${job.id}`, 'PUT', job);
export const deleteJob = (id: number) => request<void>(`/api/jobs/${id}`, 'DELETE');

export const calculateQuote = (config: CountertopConfiguration) =>
  request<QuoteResultDto>('/api/quote/calculate', 'POST', config);

export const getPricingCatalog = () => request<PricingCatalog>('/api/quote/catalog');
