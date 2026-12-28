/* ==========================================================================
   graph-renderer.js — Pure SVG Graph Renderer
   Renders undirected edges, optional weight badges, and vertex circles,
   and updates visual states declaratively during step-by-step animation.
   ========================================================================== */

const GraphRenderer = (function () {
    const SVG_NS = "http://www.w3.org/2000/svg";

    let svgElement = null;
    let edgeElements = {};
    let weightElements = {};
    let nodeElements = {};
    let nodeTagElements = {};
    let currentGraph = null;
    let weightsLayer = null;

    function createSvgEl(tag, attrs) {
        const el = document.createElementNS(SVG_NS, tag);
        if (attrs) {
            const keys = Object.keys(attrs);
            for (let i = 0; i < keys.length; i++) {
                el.setAttribute(keys[i], String(attrs[keys[i]]));
            }
        }
        return el;
    }

    function init(svgEl) {
        svgElement = svgEl;
    }

    /**
     * Computes slightly nudged positions for edge weight labels so neighboring
     * badges avoid overlapping one another or sitting on top of node circles.
     */
    function computeWeightLabelPositions(graph) {
        const labels = [];
        for (let i = 0; i < graph.edges.length; i++) {
            const edge = graph.edges[i];
            const p1 = graph.positions[edge.u];
            const p2 = graph.positions[edge.v];
            labels.push({
                key: edgeKey(edge.u, edge.v),
                x: (p1.x + p2.x) / 2,
                y: (p1.y + p2.y) / 2,
                ax: p1.x,
                ay: p1.y,
                bx: p2.x,
                by: p2.y
            });
        }

        // Light relaxation pass to separate colliding weight pills
        const minLabelDist = 26;
        const minNodeDist = graph.nodeRadius + 16;

        for (let iter = 0; iter < 12; iter++) {
            // Separate pairs of overlapping weight badges
            for (let i = 0; i < labels.length; i++) {
                for (let j = i + 1; j < labels.length; j++) {
                    const dx = labels[j].x - labels[i].x;
                    const dy = labels[j].y - labels[i].y;
                    const dist = Math.sqrt(dx * dx + dy * dy);
                    if (dist < minLabelDist) {
                        const nx = dist > 0.01 ? dx / dist : 1;
                        const ny = dist > 0.01 ? dy / dist : 0;
                        const push = (minLabelDist - dist) * 0.35;
                        labels[i].x -= nx * push;
                        labels[i].y -= ny * push;
                        labels[j].x += nx * push;
                        labels[j].y += ny * push;
                    }
                }
            }

            // Keep weight badges clear of vertex circles and within SVG bounds
            for (let i = 0; i < labels.length; i++) {
                const lbl = labels[i];
                for (let v = 0; v < graph.positions.length; v++) {
                    const node = graph.positions[v];
                    const dx = lbl.x - node.x;
                    const dy = lbl.y - node.y;
                    const dist = Math.sqrt(dx * dx + dy * dy);
                    if (dist < minNodeDist) {
                        const nx = dist > 0.01 ? dx / dist : 0;
                        const ny = dist > 0.01 ? dy / dist : -1;
                        const push = (minNodeDist - dist) * 0.5;
                        lbl.x += nx * push;
                        lbl.y += ny * push;
                    }
                }
                // Softly pull back toward edge midpoint so label stays associated with its edge
                const midX = (lbl.ax + lbl.bx) / 2;
                const midY = (lbl.ay + lbl.by) / 2;
                lbl.x = lbl.x * 0.88 + midX * 0.12;
                lbl.y = lbl.y * 0.88 + midY * 0.12;

                // Keep inside viewBox
                lbl.x = Math.max(24, Math.min(graph.viewBox.width - 24, lbl.x));
                lbl.y = Math.max(20, Math.min(graph.viewBox.height - 20, lbl.y));
            }
        }

        const posMap = {};
        for (let i = 0; i < labels.length; i++) {
            posMap[labels[i].key] = { x: labels[i].x, y: labels[i].y };
        }
        return posMap;
    }

    /**
     * Renders the complete SVG graph for the provided graph object.
     *
     * @param {Object} graph - Output from GraphGenerator.generate()
     * @param {{showWeights: boolean, startVertex: number|null, destVertex: number|null}} options
     */
    function render(graph, options) {
        if (!svgElement || !graph) {
            return;
        }

        currentGraph = graph;
        edgeElements = {};
        weightElements = {};
        nodeElements = {};
        nodeTagElements = {};

        while (svgElement.firstChild) {
            svgElement.removeChild(svgElement.firstChild);
        }

        svgElement.setAttribute(
            "viewBox",
            "0 0 " + graph.viewBox.width + " " + graph.viewBox.height
        );

        const edgesLayer = createSvgEl("g", { id: "layer-edges" });
        weightsLayer = createSvgEl("g", { id: "layer-weights" });
        const nodesLayer = createSvgEl("g", { id: "layer-nodes" });

        const weightPositions = computeWeightLabelPositions(graph);

        // 1. Render undirected edges (no arrowheads) and their weight badges
        for (let i = 0; i < graph.edges.length; i++) {
            const edge = graph.edges[i];
            const key = edgeKey(edge.u, edge.v);
            const p1 = graph.positions[edge.u];
            const p2 = graph.positions[edge.v];

            const line = createSvgEl("line", {
                x1: p1.x,
                y1: p1.y,
                x2: p2.x,
                y2: p2.y,
                class: "graph-edge-line",
                "data-edge": key
            });
            edgesLayer.appendChild(line);
            edgeElements[key] = line;

            const wPos = weightPositions[key];
            const wGroup = createSvgEl("g", {
                class: "edge-weight-group",
                "data-edge": key,
                transform: "translate(" + wPos.x.toFixed(1) + "," + wPos.y.toFixed(1) + ")"
            });

            const textStr = String(edge.weight);
            const rectWidth = textStr.length > 1 ? 24 : 20;
            const rectHeight = 18;

            const bg = createSvgEl("rect", {
                x: -rectWidth / 2,
                y: -rectHeight / 2,
                width: rectWidth,
                height: rectHeight,
                rx: 5,
                class: "edge-weight-bg"
            });

            const text = createSvgEl("text", {
                x: 0,
                y: 0.5,
                class: "edge-weight-text"
            });
            text.textContent = textStr;

            wGroup.appendChild(bg);
            wGroup.appendChild(text);
            weightsLayer.appendChild(wGroup);
            weightElements[key] = wGroup;
        }

        // 2. Render vertex circles, labels, and optional S/D marker badges
        const r = graph.nodeRadius;
        const fontSize = r <= 15 ? 11 : r <= 17 ? 12 : 13.5;

        for (let v = 0; v < graph.n; v++) {
            const pos = graph.positions[v];
            const group = createSvgEl("g", {
                class: "graph-node",
                "data-node": v,
                transform: "translate(" + pos.x + "," + pos.y + ")"
            });

            const ring = createSvgEl("circle", {
                cx: 0,
                cy: 0,
                r: r + 4.5,
                class: "graph-node-ring"
            });

            const circle = createSvgEl("circle", {
                cx: 0,
                cy: 0,
                r: r,
                class: "graph-node-circle"
            });

            const label = createSvgEl("text", {
                x: 0,
                y: 0.5,
                "font-size": fontSize,
                class: "graph-node-label"
            });
            label.textContent = String(v);

            // Corner tag badge (used to indicate Start/Source or Destination vertex)
            const tagGroup = createSvgEl("g", {
                class: "graph-node-tag hidden",
                transform: "translate(" + (r * 0.78).toFixed(1) + "," + (-r * 0.85).toFixed(1) + ")"
            });
            const tagBg = createSvgEl("rect", {
                x: -9,
                y: -8,
                width: 18,
                height: 16,
                rx: 4,
                class: "graph-node-tag-bg"
            });
            const tagText = createSvgEl("text", {
                x: 0,
                y: 0.5,
                class: "graph-node-tag-text"
            });
            tagGroup.appendChild(tagBg);
            tagGroup.appendChild(tagText);

            group.appendChild(ring);
            group.appendChild(circle);
            group.appendChild(label);
            group.appendChild(tagGroup);
            nodesLayer.appendChild(group);

            nodeElements[v] = group;
            nodeTagElements[v] = { group: tagGroup, text: tagText, bg: tagBg };
        }

        svgElement.appendChild(edgesLayer);
        svgElement.appendChild(weightsLayer);
        svgElement.appendChild(nodesLayer);

        setWeightsVisible(Boolean(options && options.showWeights));
        updateVertexBadges(options || {});
    }

    /**
     * Toggles visibility of edge weights (hidden for BFS/DFS, visible for Dijkstra/Kruskal).
     */
    function setWeightsVisible(visible) {
        if (!weightsLayer) {
            return;
        }
        if (visible) {
            weightsLayer.classList.remove("hidden");
        } else {
            weightsLayer.classList.add("hidden");
        }
    }

    /**
     * Marks Start/Source ("S") and Destination ("D") vertices cleanly on the graph.
     */
    function updateVertexBadges(options) {
        if (!currentGraph) {
            return;
        }
        const startVertex = options && options.startVertex !== undefined ? options.startVertex : null;
        const destVertex = options && options.destVertex !== undefined ? options.destVertex : null;

        for (let v = 0; v < currentGraph.n; v++) {
            const tag = nodeTagElements[v];
            if (!tag) {
                continue;
            }
            const isStart = startVertex !== null && v === startVertex;
            const isDest = destVertex !== null && v === destVertex;

            if (isStart && isDest) {
                tag.text.textContent = "S/D";
                tag.bg.setAttribute("x", "-13");
                tag.bg.setAttribute("width", "26");
                tag.group.classList.remove("hidden");
            } else if (isStart) {
                tag.text.textContent = "S";
                tag.bg.setAttribute("x", "-9");
                tag.bg.setAttribute("width", "18");
                tag.group.classList.remove("hidden");
            } else if (isDest) {
                tag.text.textContent = "D";
                tag.bg.setAttribute("x", "-9");
                tag.bg.setAttribute("width", "18");
                tag.group.classList.remove("hidden");
            } else {
                tag.group.classList.add("hidden");
            }
        }
    }

    /**
     * Clears all algorithm highlight classes on nodes, edges, and weight pills.
     */
    function resetHighlights() {
        const edgeKeys = Object.keys(edgeElements);
        for (let i = 0; i < edgeKeys.length; i++) {
            edgeElements[edgeKeys[i]].setAttribute("class", "graph-edge-line");
        }

        const weightKeys = Object.keys(weightElements);
        for (let i = 0; i < weightKeys.length; i++) {
            weightElements[weightKeys[i]].setAttribute("class", "edge-weight-group");
        }

        const nodeKeys = Object.keys(nodeElements);
        for (let i = 0; i < nodeKeys.length; i++) {
            nodeElements[nodeKeys[i]].setAttribute("class", "graph-node");
        }
    }

    /**
     * Applies a declarative set of CSS classes to nodes, edges, and weight badges.
     *
     * @param {{
     *   nodeClasses?: Object.<number, string>,
     *   edgeClasses?: Object.<string, string>,
     *   weightClasses?: Object.<string, string>
     * }} visualState
     */
    function applyVisualState(visualState) {
        resetHighlights();
        if (!visualState) {
            return;
        }

        if (visualState.edgeClasses) {
            const keys = Object.keys(visualState.edgeClasses);
            for (let i = 0; i < keys.length; i++) {
                const key = keys[i];
                if (edgeElements[key] && visualState.edgeClasses[key]) {
                    edgeElements[key].setAttribute("class", "graph-edge-line " + visualState.edgeClasses[key]);
                }
            }
        }

        if (visualState.weightClasses) {
            const keys = Object.keys(visualState.weightClasses);
            for (let i = 0; i < keys.length; i++) {
                const key = keys[i];
                if (weightElements[key] && visualState.weightClasses[key]) {
                    weightElements[key].setAttribute("class", "edge-weight-group " + visualState.weightClasses[key]);
                }
            }
        }

        if (visualState.nodeClasses) {
            const keys = Object.keys(visualState.nodeClasses);
            for (let i = 0; i < keys.length; i++) {
                const key = keys[i];
                if (nodeElements[key] && visualState.nodeClasses[key]) {
                    nodeElements[key].setAttribute("class", "graph-node " + visualState.nodeClasses[key]);
                }
            }
        }
    }

    return {
        init: init,
        render: render,
        setWeightsVisible: setWeightsVisible,
        updateVertexBadges: updateVertexBadges,
        resetHighlights: resetHighlights,
        applyVisualState: applyVisualState
    };
})();
