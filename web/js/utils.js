/* ==========================================================================
   utils.js — Lightweight Frontend Graph Utilities (Python Edition)
   Used only by graph-generator.js, graph-renderer.js, and main.js.
   ========================================================================== */

function createEmptyMatrix(n) {
    const matrix = [];
    for (let i = 0; i < n; i++) {
        const row = [];
        for (let j = 0; j < n; j++) {
            row.push(0);
        }
        matrix.push(row);
    }
    return matrix;
}

function getSortedEdges(matrix) {
    const edges = [];
    const n = matrix.length;
    for (let u = 0; u < n; u++) {
        for (let v = u + 1; v < n; v++) {
            const weight = matrix[u][v];
            if (weight > 0) {
                edges.push({ u: u, v: v, weight: weight });
            }
        }
    }
    edges.sort(function (a, b) {
        if (a.weight !== b.weight) {
            return a.weight - b.weight;
        }
        if (a.u !== b.u) {
            return a.u - b.u;
        }
        return a.v - b.v;
    });
    return edges;
}

function edgeKey(u, v) {
    return u < v ? u + "-" + v : v + "-" + u;
}

function formatDistance(value) {
    if (value === Infinity || value === "Infinity" || value === null || value === undefined || Number.isNaN(value)) {
        return "\u221E";
    }
    return String(value);
}

/**
 * Restores JSON-safe "Infinity" sentinel strings from the Python backend
 * back into real JavaScript Infinity numbers.
 */
function restoreInfinity(value) {
    if (value === "Infinity") {
        return Infinity;
    }
    if (Array.isArray(value)) {
        const out = [];
        for (let i = 0; i < value.length; i++) {
            out.push(restoreInfinity(value[i]));
        }
        return out;
    }
    if (value !== null && typeof value === "object") {
        const outObj = {};
        const keys = Object.keys(value);
        for (let i = 0; i < keys.length; i++) {
            const k = keys[i];
            outObj[k] = restoreInfinity(value[k]);
        }
        return outObj;
    }
    return value;
}
