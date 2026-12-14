import {
  CountertopConfiguration,
  GeometryResult,
  Point2D,
} from '../api';

const MinLegDimension = 12.0;
const MinInnerOpening = 12.0;
export const RecommendedClearance = 3.0; // Configurable prototype clearance threshold
export const CriticalMinClearance = 1.5; // Prototype blocking clearance threshold

export function calculateClientGeometry(config: CountertopConfiguration): GeometryResult {
  const result: GeometryResult = {
    isValid: true,
    validationErrors: [],
    validationWarnings: [],
    vertices: [],
    edges: [],
    boundingBox: { minX: 0, minY: 0, maxX: 0, maxY: 0, width: 0, height: 0 },
    netAreaSqInches: 0,
    netAreaSqFt: 0,
    totalPerimeterInches: 0,
    exposedPerimeterInches: 0,
    exposedLinearFeet: 0,
    wallLinearFeet: 0,
    detectedExposedCorners: 0,
    eligibleCornerIndices: [],
  };

  switch (config.shapeType.toLowerCase()) {
    case 'rectangle':
      buildRectangle(config, result);
      break;
    case 'lshape':
    case 'l-shape':
      buildLShape(config, result);
      break;
    case 'ushape':
    case 'u-shape':
      buildUShape(config, result);
      break;
    default:
      result.isValid = false;
      result.validationErrors.push(`Unsupported shape type: ${config.shapeType}`);
      return result;
  }

  if (!result.isValid) return result;

  // Apply exposed edges if specified
  if (config.exposedEdges && config.exposedEdges.length > 0) {
    for (let i = 0; i < result.edges.length; i++) {
      if (i < config.exposedEdges.length) {
        result.edges[i].isExposed = config.exposedEdges[i];
      }
    }
  }

  // Dynamically compute corner eligibility topologically
  computeCornerEligibility(result);

  computeMetrics(result);

  if (config.sink && config.sink.sinkType && config.sink.sinkType.toLowerCase() !== 'none') {
    evaluateSinkPlacement(config, result);
  }

  return result;
}

function buildRectangle(config: CountertopConfiguration, result: GeometryResult) {
  const length = config.length;
  const depth = config.depth;

  if (!Number.isFinite(length)) result.validationErrors.push('Length must be a finite number.');
  if (!Number.isFinite(depth)) result.validationErrors.push('Depth must be a finite number.');

  if (result.validationErrors.length > 0) {
    result.isValid = false;
    return;
  }

  if (length < MinLegDimension) result.validationErrors.push(`Length must be at least ${MinLegDimension} inches.`);
  if (depth < MinLegDimension) result.validationErrors.push(`Depth must be at least ${MinLegDimension} inches.`);
  if (length > 360.0) result.validationErrors.push('Length cannot exceed 360 inches (30 ft).');
  if (depth > 120.0) result.validationErrors.push('Depth cannot exceed 120 inches (10 ft).');

  if (result.validationErrors.length > 0) {
    result.isValid = false;
    return;
  }

  const v0: Point2D = { x: 0, y: 0 };
  const v1: Point2D = { x: length, y: 0 };
  const v2: Point2D = { x: length, y: depth };
  const v3: Point2D = { x: 0, y: depth };

  result.vertices = [v0, v1, v2, v3];

  result.edges = [
    { index: 0, label: 'Back Wall', start: v0, end: v1, lengthInches: length, isExposed: false, orientation: 'Horizontal' },
    { index: 1, label: 'Right Edge', start: v1, end: v2, lengthInches: depth, isExposed: true, orientation: 'Vertical' },
    { index: 2, label: 'Front Edge', start: v2, end: v3, lengthInches: length, isExposed: true, orientation: 'Horizontal' },
    { index: 3, label: 'Left Edge', start: v3, end: v0, lengthInches: depth, isExposed: true, orientation: 'Vertical' },
  ];

  result.boundingBox = { minX: 0, minY: 0, maxX: length, maxY: depth, width: length, height: depth };
}

function buildLShape(config: CountertopConfiguration, result: GeometryResult) {
  const la = config.lengthA;
  const da = config.depthA;
  const lb = config.lengthB;
  const db = config.depthB;
  const isRight = config.returnSide.toLowerCase() !== 'left';

  if (!Number.isFinite(la)) result.validationErrors.push('Main run length (Length A) must be a finite number.');
  if (!Number.isFinite(da)) result.validationErrors.push('Main run depth (Depth A) must be a finite number.');
  if (!Number.isFinite(lb)) result.validationErrors.push('Return run length (Length B) must be a finite number.');
  if (!Number.isFinite(db)) result.validationErrors.push('Return run depth (Depth B) must be a finite number.');

  if (result.validationErrors.length > 0) {
    result.isValid = false;
    return;
  }

  if (la < MinLegDimension * 2) result.validationErrors.push(`Main run length must be at least ${MinLegDimension * 2}".`);
  if (lb < MinLegDimension * 2) result.validationErrors.push(`Return run length must be at least ${MinLegDimension * 2}".`);
  if (da < MinLegDimension) result.validationErrors.push(`Main run depth must be at least ${MinLegDimension}".`);
  if (db < MinLegDimension) result.validationErrors.push(`Return run depth must be at least ${MinLegDimension}".`);

  if (la <= db + 6.0) result.validationErrors.push(`Main run length (${la}") must exceed return depth (${db}") by at least 6".`);
  if (lb <= da + 6.0) result.validationErrors.push(`Return run length (${lb}") must exceed main run depth (${da}") by at least 6".`);

  if (result.validationErrors.length > 0) {
    result.isValid = false;
    return;
  }

  if (isRight) {
    const v0: Point2D = { x: 0, y: 0 };
    const v1: Point2D = { x: la, y: 0 };
    const v2: Point2D = { x: la, y: lb };
    const v3: Point2D = { x: la - db, y: lb };
    const v4: Point2D = { x: la - db, y: da };
    const v5: Point2D = { x: 0, y: da };

    result.vertices = [v0, v1, v2, v3, v4, v5];

    result.edges = [
      { index: 0, label: 'Main Back Wall', start: v0, end: v1, lengthInches: la, isExposed: false, orientation: 'Horizontal' },
      { index: 1, label: 'Return Outer Wall', start: v1, end: v2, lengthInches: lb, isExposed: false, orientation: 'Vertical' },
      { index: 2, label: 'Return End Cap', start: v2, end: v3, lengthInches: db, isExposed: true, orientation: 'Horizontal' },
      { index: 3, label: 'Return Inside Edge', start: v3, end: v4, lengthInches: Math.round((lb - da) * 100) / 100, isExposed: true, orientation: 'Vertical' },
      { index: 4, label: 'Main Inside Edge', start: v4, end: v5, lengthInches: Math.round((la - db) * 100) / 100, isExposed: true, orientation: 'Horizontal' },
      { index: 5, label: 'Main End Cap', start: v5, end: v0, lengthInches: da, isExposed: true, orientation: 'Vertical' },
    ];

    result.boundingBox = { minX: 0, minY: 0, maxX: la, maxY: lb, width: la, height: lb };
  } else {
    const v0: Point2D = { x: 0, y: lb };
    const v1: Point2D = { x: 0, y: 0 };
    const v2: Point2D = { x: la, y: 0 };
    const v3: Point2D = { x: la, y: da };
    const v4: Point2D = { x: db, y: da };
    const v5: Point2D = { x: db, y: lb };

    result.vertices = [v0, v1, v2, v3, v4, v5];

    result.edges = [
      { index: 0, label: 'Return Outer Wall', start: v0, end: v1, lengthInches: lb, isExposed: false, orientation: 'Vertical' },
      { index: 1, label: 'Main Back Wall', start: v1, end: v2, lengthInches: la, isExposed: false, orientation: 'Horizontal' },
      { index: 2, label: 'Main End Cap', start: v2, end: v3, lengthInches: da, isExposed: true, orientation: 'Vertical' },
      { index: 3, label: 'Main Inside Edge', start: v3, end: v4, lengthInches: Math.round((la - db) * 100) / 100, isExposed: true, orientation: 'Horizontal' },
      { index: 4, label: 'Return Inside Edge', start: v4, end: v5, lengthInches: Math.round((lb - da) * 100) / 100, isExposed: true, orientation: 'Vertical' },
      { index: 5, label: 'Return End Cap', start: v5, end: v0, lengthInches: db, isExposed: true, orientation: 'Horizontal' },
    ];

    result.boundingBox = { minX: 0, minY: 0, maxX: la, maxY: lb, width: la, height: lb };
  }
}

function buildUShape(config: CountertopConfiguration, result: GeometryResult) {
  const bw = config.backWidth;
  const bd = config.backDepth;
  const ll = config.leftLength;
  const ld = config.leftDepth;
  const rl = config.rightLength;
  const rd = config.rightDepth;

  if (!Number.isFinite(bw)) result.validationErrors.push('Back width must be a finite number.');
  if (!Number.isFinite(bd)) result.validationErrors.push('Back depth must be a finite number.');
  if (!Number.isFinite(ll)) result.validationErrors.push('Left wing length must be a finite number.');
  if (!Number.isFinite(ld)) result.validationErrors.push('Left wing depth must be a finite number.');
  if (!Number.isFinite(rl)) result.validationErrors.push('Right wing length must be a finite number.');
  if (!Number.isFinite(rd)) result.validationErrors.push('Right wing depth must be a finite number.');

  if (result.validationErrors.length > 0) {
    result.isValid = false;
    return;
  }

  if (bw < MinLegDimension * 2) result.validationErrors.push(`Back width must be at least ${MinLegDimension * 2}".`);
  if (ll < MinLegDimension * 2) result.validationErrors.push(`Left wing length must be at least ${MinLegDimension * 2}".`);
  if (rl < MinLegDimension * 2) result.validationErrors.push(`Right wing length must be at least ${MinLegDimension * 2}".`);
  if (bd < MinLegDimension || ld < MinLegDimension || rd < MinLegDimension) {
    result.validationErrors.push(`Depths must be at least ${MinLegDimension}".`);
  }

  if (bw <= ld + rd + MinInnerOpening) {
    result.validationErrors.push(`Back width (${bw}") must exceed combined wing depths (${ld + rd}") plus at least ${MinInnerOpening}" opening.`);
  }

  if (ll <= bd + 6.0) result.validationErrors.push(`Left wing length (${ll}") must exceed back depth (${bd}") by at least 6".`);
  if (rl <= bd + 6.0) result.validationErrors.push(`Right wing length (${rl}") must exceed back depth (${bd}") by at least 6".`);

  if (result.validationErrors.length > 0) {
    result.isValid = false;
    return;
  }

  const v0: Point2D = { x: 0, y: ll };
  const v1: Point2D = { x: 0, y: 0 };
  const v2: Point2D = { x: bw, y: 0 };
  const v3: Point2D = { x: bw, y: rl };
  const v4: Point2D = { x: bw - rd, y: rl };
  const v5: Point2D = { x: bw - rd, y: bd };
  const v6: Point2D = { x: ld, y: bd };
  const v7: Point2D = { x: ld, y: ll };

  result.vertices = [v0, v1, v2, v3, v4, v5, v6, v7];

  result.edges = [
    { index: 0, label: 'Left Outer Wall', start: v0, end: v1, lengthInches: ll, isExposed: false, orientation: 'Vertical' },
    { index: 1, label: 'Back Center Wall', start: v1, end: v2, lengthInches: bw, isExposed: false, orientation: 'Horizontal' },
    { index: 2, label: 'Right Outer Wall', start: v2, end: v3, lengthInches: rl, isExposed: false, orientation: 'Vertical' },
    { index: 3, label: 'Right Wing Cap', start: v3, end: v4, lengthInches: rd, isExposed: true, orientation: 'Horizontal' },
    { index: 4, label: 'Right Inside Edge', start: v4, end: v5, lengthInches: Math.round((rl - bd) * 100) / 100, isExposed: true, orientation: 'Vertical' },
    { index: 5, label: 'Back Inside Edge', start: v5, end: v6, lengthInches: Math.round((bw - ld - rd) * 100) / 100, isExposed: true, orientation: 'Horizontal' },
    { index: 6, label: 'Left Inside Edge', start: v6, end: v7, lengthInches: Math.round((ll - bd) * 100) / 100, isExposed: true, orientation: 'Vertical' },
    { index: 7, label: 'Left Wing Cap', start: v7, end: v0, lengthInches: ld, isExposed: true, orientation: 'Horizontal' },
  ];

  result.boundingBox = { minX: 0, minY: 0, maxX: bw, maxY: Math.max(ll, rl), width: bw, height: Math.max(ll, rl) };
}

function computeCornerEligibility(result: GeometryResult) {
  result.eligibleCornerIndices = [];
  const n = result.vertices.length;
  if (n < 3 || result.edges.length < n) {
    result.detectedExposedCorners = 0;
    return;
  }

  for (let i = 0; i < n; i++) {
    const incomingIndex = (i - 1 + n) % n;
    const outgoingIndex = i;

    const inEdge = result.edges[incomingIndex];
    const outEdge = result.edges[outgoingIndex];

    if (inEdge.isExposed && outEdge.isExposed) {
      result.eligibleCornerIndices.push(i);
    }
  }

  result.detectedExposedCorners = result.eligibleCornerIndices.length;
}

function computeMetrics(result: GeometryResult) {
  let areaInches = 0;
  const n = result.vertices.length;
  for (let i = 0; i < n; i++) {
    const p1 = result.vertices[i];
    const p2 = result.vertices[(i + 1) % n];
    areaInches += p1.x * p2.y - p2.x * p1.y;
  }
  result.netAreaSqInches = Math.abs(areaInches) / 2.0;
  result.netAreaSqFt = Math.round((result.netAreaSqInches / 144.0) * 100) / 100;

  let totalPerimeter = 0;
  let exposedPerimeter = 0;
  let wallPerimeter = 0;

  for (const edge of result.edges) {
    totalPerimeter += edge.lengthInches;
    if (edge.isExposed) {
      exposedPerimeter += edge.lengthInches;
    } else {
      wallPerimeter += edge.lengthInches;
    }
  }

  result.totalPerimeterInches = Math.round(totalPerimeter * 100) / 100;
  result.exposedPerimeterInches = Math.round(exposedPerimeter * 100) / 100;
  result.exposedLinearFeet = Math.round((exposedPerimeter / 12.0) * 100) / 100;
  result.wallLinearFeet = Math.round((wallPerimeter / 12.0) * 100) / 100;
}

function evaluateSinkPlacement(config: CountertopConfiguration, result: GeometryResult) {
  const sink = config.sink;
  const sw = sink.widthInches > 0 ? sink.widthInches : 30.0;
  const sd = sink.depthInches > 0 ? sink.depthInches : 18.0;

  let cx = sink.centerX;
  let cy = sink.centerY;

  if (Math.abs(cx) < 0.001 && Math.abs(cy) < 0.001) {
    switch (config.shapeType.toLowerCase()) {
      case 'rectangle':
        cx = config.length / 2.0;
        cy = config.depth / 2.0;
        break;
      case 'lshape':
      case 'l-shape': {
        const isRight = config.returnSide.toLowerCase() !== 'left';
        cx = isRight ? (config.lengthA - config.depthB) / 2.0 : config.depthB + (config.lengthA - config.depthB) / 2.0;
        cy = config.depthA / 2.0;
        break;
      }
      case 'ushape':
      case 'u-shape':
        cx = config.backWidth / 2.0;
        cy = config.backDepth / 2.0;
        break;
    }
    sink.centerX = cx;
    sink.centerY = cy;
  }

  const sinkLeft = cx - sw / 2.0;
  const sinkRight = cx + sw / 2.0;
  const sinkTop = cy - sd / 2.0;
  const sinkBottom = cy + sd / 2.0;

  const corners: Point2D[] = [
    { x: sinkLeft, y: sinkTop },
    { x: sinkRight, y: sinkTop },
    { x: sinkRight, y: sinkBottom },
    { x: sinkLeft, y: sinkBottom },
  ];

  const allInside = corners.every((p) => isPointInsidePolygon(p, result.vertices));
  let minObservedDist = Number.MAX_VALUE;
  let closestEdgeLabel: string | undefined = undefined;

  if (allInside) {
    for (const edge of result.edges) {
      const dist = distanceFromOrthogonalSegmentToBox(edge.start, edge.end, sinkLeft, sinkTop, sinkRight, sinkBottom);
      if (dist < minObservedDist) {
        minObservedDist = dist;
        closestEdgeLabel = edge.label;
      }
    }
  } else {
    minObservedDist = 0;
  }

  const isStructurallyViable = allInside && minObservedDist >= CriticalMinClearance;
  const meetsRecommendedClearance = isStructurallyViable && minObservedDist >= RecommendedClearance;

  let message: string | undefined = undefined;

  if (!allInside) {
    message = 'Sink cutout extends outside the countertop boundaries.';
    result.validationErrors.push(message);
    result.isValid = false;
  } else if (minObservedDist < CriticalMinClearance) {
    message = `CRITICAL HAZARD: Sink clearance from '${closestEdgeLabel}' is only ${minObservedDist.toFixed(1)}" (less than prototype blocking threshold of ${CriticalMinClearance}"). Risk of stone fracture.`;
    result.validationErrors.push(message);
    result.isValid = false;
  } else if (!meetsRecommendedClearance) {
    message = `ADVISORY: Sink clearance from '${closestEdgeLabel}' is ${minObservedDist.toFixed(1)}" (recommended prototype threshold is ${RecommendedClearance}"). Fabricator review advised for undermount clip clearance.`;
    result.validationWarnings.push(message);
  }

  result.sinkPlacement = {
    isValid: isStructurallyViable,
    isClearanceWarning: isStructurallyViable && !meetsRecommendedClearance,
    message,
    x: sinkLeft,
    y: sinkTop,
    width: sw,
    depth: sd,
    minObservedClearance: Math.round(minObservedDist * 100) / 100,
    nearestEdgeLabel: closestEdgeLabel,
  };
}

function isPointInsidePolygon(point: Point2D, polygon: Point2D[]): boolean {
  let inside = false;
  const n = polygon.length;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    if (
      polygon[i].y > point.y !== polygon[j].y > point.y &&
      point.x <
        ((polygon[j].x - polygon[i].x) * (point.y - polygon[i].y)) / (polygon[j].y - polygon[i].y) +
          polygon[i].x
    ) {
      inside = !inside;
    }
  }
  return inside;
}

export function distanceFromOrthogonalSegmentToBox(
  p1: Point2D,
  p2: Point2D,
  minX: number,
  minY: number,
  maxX: number,
  maxY: number,
): number {
  const isHorizontal = Math.abs(p1.y - p2.y) < 0.0001;

  if (isHorizontal) {
    const y = p1.y;
    const segMinX = Math.min(p1.x, p2.x);
    const segMaxX = Math.max(p1.x, p2.x);

    let dy: number;
    if (y < minY) dy = minY - y;
    else if (y > maxY) dy = y - maxY;
    else dy = 0;

    let dx: number;
    if (segMaxX < minX) dx = minX - segMaxX;
    else if (segMinX > maxX) dx = segMinX - maxX;
    else dx = 0;

    return Math.sqrt(dx * dx + dy * dy);
  } else {
    const x = p1.x;
    const segMinY = Math.min(p1.y, p2.y);
    const segMaxY = Math.max(p1.y, p2.y);

    let dx: number;
    if (x < minX) dx = minX - x;
    else if (x > maxX) dx = x - maxX;
    else dx = 0;

    let dy: number;
    if (segMaxY < minY) dy = minY - segMaxY;
    else if (segMinY > maxY) dy = segMinY - maxY;
    else dy = 0;

    return Math.sqrt(dx * dx + dy * dy);
  }
}
