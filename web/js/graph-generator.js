/* ==========================================================================
   graph-generator.js — Connected Random Graph & Layout Generator
   Builds a shared connected undirected topology for all four tabs:
     - weightedMatrix: symmetric n x n matrix with positive integer weights 1..20
     - unweightedMatrix: derived from weightedMatrix (non-zero -> 1, zero -> 0)
     - positions: clean multi-ring SVG coordinates designed for 6, 12, 20, 30 nodes
   ========================================================================== */

const GraphGenerator = (function () {
    const VIEWBOX_WIDTH = 960;
    const VIEWBOX_HEIGHT = 600;
    const CENTER_X = VIEWBOX_WIDTH / 2;
    const CENTER_Y = VIEWBOX_HEIGHT / 2;
    const MIN_WEIGHT = 1;
    const MAX_WEIGHT = 20;

    function randomInt(min, max) {
        return Math.floor(Math.random() * (max - min + 1)) + min;
    }

    function distanceBetween(a, b) {
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        return Math.sqrt(dx * dx + dy * dy);
    }

    /**
     * Shortest distance from point P to line segment AB.
     * Used to avoid drawing edges that pass directly through another vertex.
     */
    function pointToSegmentDistance(p, a, b) {
        const vx = b.x - a.x;
        const vy = b.y - a.y;
        const wx = p.x - a.x;
        const wy = p.y - a.y;
        const lenSq = vx * vx + vy * vy;

        if (lenSq === 0) {
            return distanceBetween(p, a);
        }

        let t = (wx * vx + wy * vy) / lenSq;
        if (t < 0) {
            t = 0;
        } else if (t > 1) {
            t = 1;
        }

        const projX = a.x + t * vx;
        const projY = a.y + t * vy;
        const dx = p.x - projX;
        const dy = p.y - projY;
        return Math.sqrt(dx * dx + dy * dy);
    }

    /**
     * Checks whether segment (u, v) passes too close to any third vertex.
     */
    function passesNearOtherNode(u, v, positions, clearance) {
        const a = positions[u];
        const b = positions[v];
        for (let w = 0; w < positions.length; w++) {
            if (w === u || w === v) {
                continue;
            }
            if (pointToSegmentDistance(positions[w], a, b) < clearance) {
                return true;
            }
        }
        return false;
    }

    /**
     * Returns an appropriate SVG circle radius for the given graph size.
     */
    function getNodeRadius(n) {
        if (n <= 6) {
            return 23;
        }
        if (n <= 12) {
            return 20;
        }
        if (n <= 20) {
            return 17;
        }
        return 15;
    }

    /**
     * Places vertices on one or more staggered concentric ellipses so that
     * vertices never overlap and remain legible even for 20 and 30 nodes.
     */
    function computePositions(n) {
        const positions = [];
        let rings;

        if (n <= 6) {
            rings = [
                { count: n, rx: 285, ry: 190, angleOffset: -Math.PI / 2 }
            ];
        } else if (n <= 12) {
            const inner = 4;
            const outer = n - inner;
            rings = [
                { count: inner, rx: 138, ry: 94, angleOffset: -Math.PI / 4 },
                { count: outer, rx: 350, ry: 222, angleOffset: -Math.PI / 2 + Math.PI / outer }
            ];
        } else if (n <= 20) {
            const inner = 7;
            const outer = n - inner;
            rings = [
                { count: inner, rx: 170, ry: 110, angleOffset: -Math.PI / 2 },
                { count: outer, rx: 386, ry: 235, angleOffset: -Math.PI / 2 + Math.PI / outer }
            ];
        } else {
            const inner = 5;
            const middle = 10;
            const outer = n - inner - middle;
            rings = [
                { count: inner, rx: 112, ry: 72, angleOffset: -Math.PI / 2 },
                { count: middle, rx: 258, ry: 162, angleOffset: -Math.PI / 2 + Math.PI / middle },
                { count: outer, rx: 416, ry: 250, angleOffset: -Math.PI / 2 + Math.PI / (outer * 2) }
            ];
        }

        for (let r = 0; r < rings.length; r++) {
            const ring = rings[r];
            for (let i = 0; i < ring.count; i++) {
                const angle = ring.angleOffset + (2 * Math.PI * i) / ring.count;
                positions.push({
                    x: Math.round((CENTER_X + ring.rx * Math.cos(angle)) * 10) / 10,
                    y: Math.round((CENTER_Y + ring.ry * Math.sin(angle)) * 10) / 10
                });
            }
        }

        return positions;
    }

    /**
     * Picks how many extra edges (beyond the n - 1 spanning tree edges) to add
     * so every graph contains cycles and alternate paths without becoming cluttered.
     */
    function getExtraEdgeCount(n) {
        if (n <= 6) {
            return randomInt(3, 4);
        }
        if (n <= 12) {
            return randomInt(6, 8);
        }
        if (n <= 20) {
            return randomInt(9, 12);
        }
        return randomInt(12, 16);
    }

    /**
     * Selects a random item from a sorted candidate array, biased toward the
     * cleaner/shorter top slice so layouts stay visually readable while remaining
     * genuinely random across generations.
     */
    function pickFromTopPool(candidates, poolSize) {
        const limit = Math.min(candidates.length, Math.max(1, poolSize));
        const idx = randomInt(0, limit - 1);
        return candidates[idx];
    }

    /**
     * Generates a connected, simple, undirected random graph with positive
     * integer weights and its corresponding unweighted adjacency matrix.
     *
     * @param {number} n - Number of vertices (6, 12, 20, or 30)
     * @returns {{
     *   n: number,
     *   weightedMatrix: number[][],
     *   unweightedMatrix: number[][],
     *   positions: Array<{x: number, y: number}>,
     *   edges: Array<{u: number, v: number, weight: number}>,
     *   nodeRadius: number,
     *   viewBox: {width: number, height: number}
     * }}
     */
    function generate(n) {
        const positions = computePositions(n);
        const nodeRadius = getNodeRadius(n);
        const clearance = nodeRadius + 12;
        const weightedMatrix = createEmptyMatrix(n);

        function addEdge(u, v) {
            if (u === v || weightedMatrix[u][v] !== 0) {
                return false;
            }
            const weight = randomInt(MIN_WEIGHT, MAX_WEIGHT);
            weightedMatrix[u][v] = weight;
            weightedMatrix[v][u] = weight;
            return true;
        }

        // Step 1: Build a random spanning tree to guarantee full connectivity.
        const inTree = [];
        for (let i = 0; i < n; i++) {
            inTree.push(false);
        }

        const firstNode = randomInt(0, n - 1);
        inTree[firstNode] = true;
        let treeCount = 1;

        while (treeCount < n) {
            const candidates = [];
            for (let u = 0; u < n; u++) {
                if (!inTree[u]) {
                    continue;
                }
                for (let v = 0; v < n; v++) {
                    if (inTree[v]) {
                        continue;
                    }
                    const dist = distanceBetween(positions[u], positions[v]);
                    const obstructed = passesNearOtherNode(u, v, positions, clearance);
                    // Penalize edges that cut through another vertex circle
                    const score = dist + (obstructed ? 650 : 0) + Math.random() * 65;
                    candidates.push({ u: u, v: v, score: score });
                }
            }

            candidates.sort(function (a, b) {
                return a.score - b.score;
            });

            const poolSize = n <= 6 ? 4 : n <= 12 ? 6 : 8;
            const chosen = pickFromTopPool(candidates, poolSize);
            addEdge(chosen.u, chosen.v);
            inTree[chosen.v] = true;
            treeCount++;
        }

        // Step 2: Add a controlled number of extra random edges for cycles & alternate paths.
        const extraTarget = getExtraEdgeCount(n);
        const extraCandidates = [];

        for (let u = 0; u < n; u++) {
            for (let v = u + 1; v < n; v++) {
                if (weightedMatrix[u][v] !== 0) {
                    continue;
                }
                const dist = distanceBetween(positions[u], positions[v]);
                const obstructed = passesNearOtherNode(u, v, positions, clearance);
                const score = dist + (obstructed ? 700 : 0) + Math.random() * 110;
                extraCandidates.push({ u: u, v: v, score: score });
            }
        }

        extraCandidates.sort(function (a, b) {
            return a.score - b.score;
        });

        let addedExtra = 0;
        const poolLimit = Math.min(extraCandidates.length, extraTarget * 3 + 4);
        const usablePool = extraCandidates.slice(0, poolLimit);

        // Shuffle the usable pool (Fisher-Yates) for genuine randomness
        for (let i = usablePool.length - 1; i > 0; i--) {
            const j = randomInt(0, i);
            const temp = usablePool[i];
            usablePool[i] = usablePool[j];
            usablePool[j] = temp;
        }

        for (let i = 0; i < usablePool.length && addedExtra < extraTarget; i++) {
            if (addEdge(usablePool[i].u, usablePool[i].v)) {
                addedExtra++;
            }
        }

        // Step 3: Derive the unweighted adjacency matrix from the exact same topology.
        const unweightedMatrix = createEmptyMatrix(n);
        for (let i = 0; i < n; i++) {
            for (let j = 0; j < n; j++) {
                unweightedMatrix[i][j] = weightedMatrix[i][j] > 0 ? 1 : 0;
            }
        }

        const edges = getSortedEdges(weightedMatrix);

        return {
            n: n,
            weightedMatrix: weightedMatrix,
            unweightedMatrix: unweightedMatrix,
            positions: positions,
            edges: edges,
            nodeRadius: nodeRadius,
            viewBox: { width: VIEWBOX_WIDTH, height: VIEWBOX_HEIGHT }
        };
    }

    return {
        generate: generate
    };
})();
