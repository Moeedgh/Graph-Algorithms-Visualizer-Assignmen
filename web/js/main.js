/* ==========================================================================
   main.js — Application Controller
   Connects top controls, tabs, vertex selectors, SVG renderer, inspector
   panels, student algorithms, and the step-by-step animation engine.
   ========================================================================== */

(function () {
    "use strict";

    // Application state
    let graph = null;
    let activeAlgo = "bfs"; // "bfs" | "dfs" | "dijkstra" | "kruskal"
    let startVertex = 0;
    let destVertex = 5;

    // Cached DOM elements
    const el = {};

    const ALGO_META = {
        bfs: {
            title: "Undirected Unweighted Graph",
            weighted: false,
            needsStart: true,
            needsDest: false,
            startLabel: "Start Vertex",
            legend: [
                { type: "dot", color: "#334155", border: "#64748b", label: "Unvisited" },
                { type: "dot", color: "#4c3108", border: "#f59e0b", label: "Current" },
                { type: "dot", color: "#0c354c", border: "#38bdf8", label: "In Queue" },
                { type: "dot", color: "#0c3b2e", border: "#10b981", label: "Visited" }
            ]
        },
        dfs: {
            title: "Undirected Unweighted Graph",
            weighted: false,
            needsStart: true,
            needsDest: false,
            startLabel: "Start Vertex",
            legend: [
                { type: "dot", color: "#334155", border: "#64748b", label: "Unvisited" },
                { type: "dot", color: "#4c3108", border: "#f59e0b", label: "Current / Backtrack" },
                { type: "dot", color: "#0c354c", border: "#38bdf8", label: "In Stack" },
                { type: "dot", color: "#0c3b2e", border: "#10b981", label: "Visited" }
            ]
        },
        dijkstra: {
            title: "Undirected Weighted Graph",
            weighted: true,
            needsStart: true,
            needsDest: true,
            startLabel: "Source Vertex",
            legend: [
                { type: "dot", color: "#334155", border: "#64748b", label: "Unsettled" },
                { type: "dot", color: "#4c3108", border: "#f59e0b", label: "Current / Examining" },
                { type: "dot", color: "#0d3a54", border: "#38bdf8", label: "Relaxed (Updated)" },
                { type: "dot", color: "#0c3b2e", border: "#10b981", label: "Settled" },
                { type: "line", color: "#a78bfa", dashed: false, label: "Shortest Path" }
            ]
        },
        kruskal: {
            title: "Undirected Weighted Graph",
            weighted: true,
            needsStart: false,
            needsDest: false,
            startLabel: "Start Vertex",
            legend: [
                { type: "line", color: "#475569", dashed: false, label: "Unprocessed Edge" },
                { type: "dot", color: "#4c3108", border: "#f59e0b", label: "Considering Endpoints" },
                { type: "line", color: "#10b981", dashed: false, label: "Accepted (MST)" },
                { type: "line", color: "#ef4444", dashed: true, label: "Rejected (Cycle)" }
            ]
        }
    };

    function cacheDom() {
        el.nodeCountSelect = document.getElementById("node-count-select");
        el.btnGenerateGraph = document.getElementById("btn-generate-graph");
        el.speedButtons = document.querySelectorAll(".segment-btn[data-speed]");
        el.tabButtons = document.querySelectorAll(".tab-btn[data-algo]");

        el.startVertexField = document.getElementById("start-vertex-field");
        el.startVertexLabel = document.getElementById("start-vertex-label");
        el.startVertexSelect = document.getElementById("start-vertex-select");
        el.destVertexField = document.getElementById("dest-vertex-field");
        el.destVertexSelect = document.getElementById("dest-vertex-select");
        el.kruskalHint = document.getElementById("kruskal-hint");

        el.btnStart = document.getElementById("btn-start");
        el.btnPause = document.getElementById("btn-pause");
        el.btnResume = document.getElementById("btn-resume");
        el.btnStep = document.getElementById("btn-step");
        el.btnReset = document.getElementById("btn-reset");

        el.statusPill = document.getElementById("status-pill");
        el.stepCounter = document.getElementById("step-counter");

        el.messageBanner = document.getElementById("message-banner");
        el.messageTitle = document.getElementById("message-title");
        el.messageText = document.getElementById("message-text");
        el.btnCloseBanner = document.getElementById("btn-close-banner");

        el.graphPanelTitle = document.getElementById("graph-panel-title");
        el.graphStats = document.getElementById("graph-stats");
        el.stepCaption = document.getElementById("step-caption");
        el.graphSvg = document.getElementById("graph-svg");
        el.legendBar = document.getElementById("legend-bar");

        // Side panels
        el.panelBfs = document.getElementById("panel-bfs");
        el.panelDfs = document.getElementById("panel-dfs");
        el.panelDijkstra = document.getElementById("panel-dijkstra");
        el.panelKruskal = document.getElementById("panel-kruskal");

        el.bfsQueueContainer = document.getElementById("bfs-queue-container");
        el.bfsCurrentVal = document.getElementById("bfs-current-val");
        el.bfsVisitedCount = document.getElementById("bfs-visited-count");

        el.dfsStackContainer = document.getElementById("dfs-stack-container");
        el.dfsCurrentVal = document.getElementById("dfs-current-val");
        el.dfsVisitedCount = document.getElementById("dfs-visited-count");

        el.dijkstraSourceBadge = document.getElementById("dijkstra-source-badge");
        el.dijkstraTableBody = document.getElementById("dijkstra-table-body");

        el.kruskalEdgeCount = document.getElementById("kruskal-edge-count");
        el.kruskalTotalWeight = document.getElementById("kruskal-total-weight");
        el.kruskalEdgeList = document.getElementById("kruskal-edge-list");

        // Bottom panels
        el.bottomTraversal = document.getElementById("bottom-traversal");
        el.traversalAlgoBadge = document.getElementById("traversal-algo-badge");
        el.visitedOrderList = document.getElementById("visited-order-list");

        el.bottomDijkstra = document.getElementById("bottom-dijkstra");
        el.dijkstraWeightBadge = document.getElementById("dijkstra-weight-badge");
        el.dijkstraPathDisplay = document.getElementById("dijkstra-path-display");

        el.bottomKruskal = document.getElementById("bottom-kruskal");
        el.kruskalSummaryBadge = document.getElementById("kruskal-summary-badge");
        el.kruskalMstDisplay = document.getElementById("kruskal-mst-display");
    }

    /* ======================================================================
       Banner Notifications
       ====================================================================== */

    function showBanner(title, text, variant) {
        el.messageTitle.textContent = title;
        el.messageText.textContent = text;
        el.messageBanner.classList.remove("hidden", "banner-error", "banner-info");
        if (variant === "error") {
            el.messageBanner.classList.add("banner-error");
        } else if (variant === "info") {
            el.messageBanner.classList.add("banner-info");
        }
    }

    function hideBanner() {
        el.messageBanner.classList.add("hidden");
    }

    /* ======================================================================
       Graph Generation & Vertex Selectors
       ====================================================================== */

    function populateVertexSelectors(n) {
        el.startVertexSelect.innerHTML = "";
        el.destVertexSelect.innerHTML = "";

        for (let i = 0; i < n; i++) {
            const optStart = document.createElement("option");
            optStart.value = String(i);
            optStart.textContent = "Vertex " + i;
            el.startVertexSelect.appendChild(optStart);

            const optDest = document.createElement("option");
            optDest.value = String(i);
            optDest.textContent = "Vertex " + i;
            el.destVertexSelect.appendChild(optDest);
        }

        startVertex = 0;
        destVertex = n - 1;
        el.startVertexSelect.value = String(startVertex);
        el.destVertexSelect.value = String(destVertex);
    }

    function getCurrentBadgeOptions() {
        const meta = ALGO_META[activeAlgo];
        return {
            showWeights: meta.weighted,
            startVertex: meta.needsStart ? startVertex : null,
            destVertex: meta.needsDest ? destVertex : null
        };
    }

    function generateNewGraph(n) {
        AnimationEngine.reset();
        hideBanner();

        graph = GraphGenerator.generate(n);
        populateVertexSelectors(graph.n);

        GraphRenderer.render(graph, getCurrentBadgeOptions());
        el.graphStats.textContent = graph.n + " Vertices \u00B7 " + graph.edges.length + " Edges";
        resetAlgorithmPanels();
    }

    /* ======================================================================
       Tabs & Panel Layout
       ====================================================================== */

    function renderLegend(algo) {
        const items = ALGO_META[algo].legend;
        el.legendBar.innerHTML = "";

        for (let i = 0; i < items.length; i++) {
            const item = items[i];
            const wrapper = document.createElement("div");
            wrapper.className = "legend-item";

            if (item.type === "dot") {
                const dot = document.createElement("span");
                dot.className = "legend-dot";
                dot.style.backgroundColor = item.color;
                dot.style.borderColor = item.border;
                wrapper.appendChild(dot);
            } else {
                const line = document.createElement("span");
                line.className = "legend-line" + (item.dashed ? " dashed" : "");
                line.style.borderTopColor = item.color;
                wrapper.appendChild(line);
            }

            const label = document.createElement("span");
            label.textContent = item.label;
            wrapper.appendChild(label);
            el.legendBar.appendChild(wrapper);
        }
    }

    function switchTab(newAlgo) {
        if (!ALGO_META[newAlgo]) {
            return;
        }
        // Stop any running animation cleanly; keep the EXACT same graph!
        AnimationEngine.reset();
        hideBanner();
        activeAlgo = newAlgo;

        // Update active tab styling
        for (let i = 0; i < el.tabButtons.length; i++) {
            const btn = el.tabButtons[i];
            const isActive = btn.getAttribute("data-algo") === activeAlgo;
            btn.classList.toggle("active", isActive);
            btn.setAttribute("aria-selected", isActive ? "true" : "false");
        }

        const meta = ALGO_META[activeAlgo];
        el.graphPanelTitle.textContent = meta.title;

        // Toggle Start / Destination / Kruskal inputs
        el.startVertexField.classList.toggle("hidden", !meta.needsStart);
        el.startVertexLabel.textContent = meta.startLabel;
        el.destVertexField.classList.toggle("hidden", !meta.needsDest);
        el.kruskalHint.classList.toggle("hidden", activeAlgo !== "kruskal");

        // Toggle side panels
        el.panelBfs.classList.toggle("hidden", activeAlgo !== "bfs");
        el.panelDfs.classList.toggle("hidden", activeAlgo !== "dfs");
        el.panelDijkstra.classList.toggle("hidden", activeAlgo !== "dijkstra");
        el.panelKruskal.classList.toggle("hidden", activeAlgo !== "kruskal");

        // Toggle bottom panels
        el.bottomTraversal.classList.toggle("hidden", activeAlgo !== "bfs" && activeAlgo !== "dfs");
        el.bottomDijkstra.classList.toggle("hidden", activeAlgo !== "dijkstra");
        el.bottomKruskal.classList.toggle("hidden", activeAlgo !== "kruskal");

        if (activeAlgo === "bfs") {
            el.traversalAlgoBadge.textContent = "BFS Traversal Sequence";
        } else if (activeAlgo === "dfs") {
            el.traversalAlgoBadge.textContent = "DFS Traversal Sequence";
        }

        // Update SVG weight visibility and S/D badges without regenerating the graph
        GraphRenderer.resetHighlights();
        GraphRenderer.setWeightsVisible(meta.weighted);
        GraphRenderer.updateVertexBadges(getCurrentBadgeOptions());
        renderLegend(activeAlgo);
        resetAlgorithmPanels();
    }

    /* ======================================================================
       Resetting Inspector Panels to Initial State
       ====================================================================== */

    function resetAlgorithmPanels() {
        GraphRenderer.resetHighlights();
        el.stepCaption.innerHTML = "Press <strong>Start</strong> or <strong>Step</strong> to run the algorithm.";

        // BFS
        el.bfsQueueContainer.innerHTML = '<div class="empty-state">Queue is empty</div>';
        el.bfsCurrentVal.textContent = "\u2014";
        el.bfsVisitedCount.textContent = "0 / " + (graph ? graph.n : 0);

        // DFS
        el.dfsStackContainer.innerHTML = '<div class="empty-state">Stack is empty</div>';
        el.dfsCurrentVal.textContent = "\u2014";
        el.dfsVisitedCount.textContent = "0 / " + (graph ? graph.n : 0);

        // Visited Order
        el.visitedOrderList.innerHTML = '<span class="empty-inline">Run the algorithm to see the visited sequence.</span>';

        // Dijkstra
        el.dijkstraSourceBadge.textContent = "From Vertex " + startVertex;
        renderInitialDijkstraTable();
        el.dijkstraWeightBadge.textContent = "Total Weight: \u2014";
        el.dijkstraPathDisplay.innerHTML = '<span class="empty-inline">Run Dijkstra to highlight the shortest path to the selected destination.</span>';

        // Kruskal
        const targetEdges = graph ? Math.max(0, graph.n - 1) : 0;
        el.kruskalEdgeCount.textContent = "0 / " + targetEdges;
        el.kruskalTotalWeight.textContent = "0";
        el.kruskalEdgeList.innerHTML = '<div class="empty-state">No edges processed yet</div>';
        el.kruskalSummaryBadge.textContent = "Total Weight: 0";
        el.kruskalMstDisplay.innerHTML = '<span class="empty-inline">Run Kruskal to build the Minimum Spanning Tree.</span>';
    }

    function renderInitialDijkstraTable() {
        if (!graph) {
            return;
        }
        const distances = [];
        const previous = [];
        const settled = [];
        for (let i = 0; i < graph.n; i++) {
            distances.push(i === startVertex ? 0 : Infinity);
            previous.push(-1);
            settled.push(false);
        }
        renderDijkstraTable(distances, previous, settled, null, null, null);
    }

    /* ======================================================================
       Executing Student Python Functions via Local run.py Backend (/api/run)
       ====================================================================== */

    let isRequestInFlight = false;

    async function runActiveAlgorithm() {
        hideBanner();

        if (!graph || isRequestInFlight) {
            return null;
        }

        if (window.location.protocol === "file:") {
            showBanner(
                "Python Server Not Running",
                "Do not open web/index.html directly. Double-click run.bat or run `python run.py` from the project folder.",
                "warning"
            );
            return null;
        }

        const matrix = ALGO_META[activeAlgo].weighted ? graph.weightedMatrix : graph.unweightedMatrix;
        isRequestInFlight = true;
        el.btnStart.disabled = true;
        el.btnStep.disabled = true;

        try {
            const response = await fetch("/api/run", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    algo: activeAlgo,
                    matrix: matrix,
                    start: startVertex
                })
            });

            const rawData = await response.json();
            const data = restoreInfinity(rawData);

            if (!data.ok) {
                showBanner(data.title || "Error", data.message || "Failed to execute algorithm.", data.variant || "error");
                return null;
            }
            return data.result;
        } catch (err) {
            showBanner(
                "Connection Error",
                "Could not reach the local Python server. Make sure `python run.py` (or run.bat) is running.",
                "error"
            );
            return null;
        } finally {
            isRequestInFlight = false;
            if (AnimationEngine.getState() === "idle") {
                el.btnStart.disabled = false;
                el.btnStep.disabled = false;
            }
        }
    }

    /* ======================================================================
       Step Rendering — BFS & DFS
       ====================================================================== */

    function renderFrontierStructure(container, items, mode) {
        container.innerHTML = "";
        if (!Array.isArray(items) || items.length === 0) {
            container.innerHTML = '<div class="empty-state">' + (mode === "queue" ? "Queue is empty" : "Stack is empty") + "</div>";
            return;
        }

        if (mode === "queue") {
            // Queue displayed from FRONT (index 0) to REAR (last index)
            for (let i = 0; i < items.length; i++) {
                const row = document.createElement("div");
                row.className = "structure-item" + (i === 0 ? " is-primary" : "");

                const val = document.createElement("span");
                val.textContent = "Vertex " + items[i];
                row.appendChild(val);

                if (i === 0) {
                    const badge = document.createElement("span");
                    badge.className = "pointer-badge pointer-front";
                    badge.textContent = "FRONT";
                    row.appendChild(badge);
                } else if (i === items.length - 1) {
                    const badge = document.createElement("span");
                    badge.className = "pointer-badge pointer-rear";
                    badge.textContent = "REAR";
                    row.appendChild(badge);
                }
                container.appendChild(row);
            }
        } else {
            // Stack displayed top-down: TOP is items[items.length - 1], bottom is items[0]
            for (let i = items.length - 1; i >= 0; i--) {
                const isTop = i === items.length - 1;
                const isBottom = i === 0 && items.length > 1;
                const row = document.createElement("div");
                row.className = "structure-item" + (isTop ? " is-primary" : "");

                const val = document.createElement("span");
                val.textContent = "Vertex " + items[i];
                row.appendChild(val);

                if (isTop) {
                    const badge = document.createElement("span");
                    badge.className = "pointer-badge pointer-top";
                    badge.textContent = "TOP";
                    row.appendChild(badge);
                } else if (isBottom) {
                    const badge = document.createElement("span");
                    badge.className = "pointer-badge pointer-bottom";
                    badge.textContent = "BOTTOM";
                    row.appendChild(badge);
                }
                container.appendChild(row);
            }
        }
    }

    function renderVisitedOrder(order, highlightLast) {
        el.visitedOrderList.innerHTML = "";
        if (!Array.isArray(order) || order.length === 0) {
            el.visitedOrderList.innerHTML = '<span class="empty-inline">No vertices visited yet.</span>';
            return;
        }

        for (let i = 0; i < order.length; i++) {
            if (i > 0) {
                const arrow = document.createElement("span");
                arrow.className = "order-arrow";
                arrow.textContent = "\u2192";
                el.visitedOrderList.appendChild(arrow);
            }
            const chip = document.createElement("span");
            chip.className = "order-chip" + (highlightLast && i === order.length - 1 ? " chip-latest" : "");
            chip.textContent = String(order[i]);
            el.visitedOrderList.appendChild(chip);
        }
    }

    function applyTraversalStep(step, isBfs) {
        const visited = Array.isArray(step.visited) ? step.visited : [];
        const frontier = Array.isArray(step.frontier) ? step.frontier : [];
        const order = Array.isArray(step.order) ? step.order : [];
        const current = step.current !== undefined ? step.current : null;
        const action = step.action || "visit";

        const nodeClasses = {};
        const edgeClasses = {};
        const inOrder = {};
        const inFrontier = {};

        for (let i = 0; i < order.length; i++) {
            inOrder[order[i]] = true;
        }
        for (let i = 0; i < frontier.length; i++) {
            inFrontier[frontier[i]] = true;
        }

        // Mark already-visited vertices first
        for (let v = 0; v < visited.length; v++) {
            if (visited[v]) {
                nodeClasses[v] = "node-visited";
            }
        }
        // Vertices waiting in the Queue/Stack that have not yet been visited in `order`
        // should clearly appear as Frontier (blue), even when BFS marks visited[] on enqueue.
        for (let i = 0; i < frontier.length; i++) {
            const v = frontier[i];
            if (!inOrder[v]) {
                nodeClasses[v] = "node-frontier";
            }
        }
        if (current !== null && current >= 0 && current < graph.n) {
            nodeClasses[current] = "node-current";
        }

        // Subtle edge highlights based on visited vertices & frontier neighbors of current
        for (let i = 0; i < graph.edges.length; i++) {
            const edge = graph.edges[i];
            const key = edgeKey(edge.u, edge.v);
            const uDone = inOrder[edge.u] || (visited[edge.u] && !inFrontier[edge.u]);
            const vDone = inOrder[edge.v] || (visited[edge.v] && !inFrontier[edge.v]);
            if (uDone && vDone) {
                edgeClasses[key] = "edge-visited";
            }
            if (current !== null) {
                if ((edge.u === current && inFrontier[edge.v]) || (edge.v === current && inFrontier[edge.u])) {
                    edgeClasses[key] = "edge-frontier";
                }
            }
        }

        GraphRenderer.applyVisualState({ nodeClasses: nodeClasses, edgeClasses: edgeClasses });

        const visitedCount = order.length;
        if (isBfs) {
            renderFrontierStructure(el.bfsQueueContainer, frontier, "queue");
            el.bfsCurrentVal.textContent = current !== null ? "Vertex " + current : "\u2014";
            el.bfsVisitedCount.textContent = visitedCount + " / " + graph.n;
        } else {
            renderFrontierStructure(el.dfsStackContainer, frontier, "stack");
            el.dfsCurrentVal.textContent = current !== null ? "Vertex " + current : "\u2014";
            el.dfsVisitedCount.textContent = visitedCount + " / " + graph.n;
        }

        renderVisitedOrder(order, action !== "backtrack");

        // Descriptive caption
        if (action === "start") {
            el.stepCaption.textContent = (isBfs ? "BFS" : "DFS") + " initialized at Vertex " + (current !== null ? current : startVertex) + ".";
        } else if (action === "backtrack") {
            el.stepCaption.textContent = current !== null
                ? "Backtracking at Vertex " + current + " (no unvisited neighbors remain)."
                : "Backtracking along the stack.";
        } else {
            el.stepCaption.textContent = current !== null
                ? "Visiting Vertex " + current + " (" + (isBfs ? "Queue" : "Stack") + " size: " + frontier.length + ")."
                : "Traversal step updated.";
        }
    }

    function applyTraversalComplete(result, isBfs) {
        const order = Array.isArray(result.order) ? result.order : [];
        const nodeClasses = {};
        const edgeClasses = {};
        const visitedSet = {};

        for (let i = 0; i < order.length; i++) {
            nodeClasses[order[i]] = "node-visited";
            visitedSet[order[i]] = true;
        }
        for (let i = 0; i < graph.edges.length; i++) {
            const e = graph.edges[i];
            if (visitedSet[e.u] && visitedSet[e.v]) {
                edgeClasses[edgeKey(e.u, e.v)] = "edge-visited";
            }
        }

        GraphRenderer.applyVisualState({ nodeClasses: nodeClasses, edgeClasses: edgeClasses });

        if (isBfs) {
            renderFrontierStructure(el.bfsQueueContainer, [], "queue");
            el.bfsCurrentVal.textContent = "Done";
            el.bfsVisitedCount.textContent = order.length + " / " + graph.n;
        } else {
            renderFrontierStructure(el.dfsStackContainer, [], "stack");
            el.dfsCurrentVal.textContent = "Done";
            el.dfsVisitedCount.textContent = order.length + " / " + graph.n;
        }

        renderVisitedOrder(order, false);
        el.stepCaption.textContent = (isBfs ? "BFS" : "DFS") + " completed. Visited " + order.length + " of " + graph.n + " vertices.";
    }

    /* ======================================================================
       Step Rendering — Dijkstra
       ====================================================================== */

    function renderDijkstraTable(distances, previous, settled, currentVertex, updatedVertex, pathSet) {
        el.dijkstraTableBody.innerHTML = "";
        const n = graph ? graph.n : distances.length;

        for (let v = 0; v < n; v++) {
            const tr = document.createElement("tr");
            if (pathSet && pathSet[v]) {
                tr.classList.add("row-path");
            } else if (updatedVertex !== null && v === updatedVertex) {
                tr.classList.add("row-updated");
            } else if (currentVertex !== null && v === currentVertex) {
                tr.classList.add("row-current");
            }

            if (settled && settled[v]) {
                tr.classList.add("row-settled");
            }

            const tdVertex = document.createElement("td");
            let label = String(v);
            if (v === startVertex && v === destVertex) {
                label += " (S/D)";
            } else if (v === startVertex) {
                label += " (S)";
            } else if (v === destVertex) {
                label += " (D)";
            }
            tdVertex.textContent = label;

            const tdDist = document.createElement("td");
            tdDist.textContent = formatDistance(distances[v]);

            const tdPrev = document.createElement("td");
            const prevVal = previous[v];
            tdPrev.textContent = (prevVal === -1 || prevVal === null || prevVal === undefined) ? "\u2014" : String(prevVal);

            const tdState = document.createElement("td");
            const pill = document.createElement("span");
            const isSettled = Boolean(settled && settled[v]);
            pill.className = "state-tag " + (isSettled ? "state-settled" : "state-open");
            pill.textContent = isSettled ? "Settled" : "Open";
            tdState.appendChild(pill);

            tr.appendChild(tdVertex);
            tr.appendChild(tdDist);
            tr.appendChild(tdPrev);
            tr.appendChild(tdState);
            el.dijkstraTableBody.appendChild(tr);
        }
    }

    function applyDijkstraStep(step) {
        const distances = Array.isArray(step.distances) ? step.distances : [];
        const previous = Array.isArray(step.previous) ? step.previous : [];
        const settled = Array.isArray(step.settled) ? step.settled : [];
        const action = step.action || "select";
        const current = step.current !== undefined ? step.current : null;
        const from = step.from !== undefined ? step.from : current;
        const to = step.to !== undefined ? step.to : null;
        const updated = Boolean(step.updated);

        const nodeClasses = {};
        const edgeClasses = {};
        const weightClasses = {};

        // Shortest-path tree edges discovered so far
        for (let v = 0; v < previous.length; v++) {
            const p = previous[v];
            if (p !== -1 && p !== null && p !== undefined && p >= 0 && p < graph.n) {
                edgeClasses[edgeKey(p, v)] = "edge-visited";
            }
        }

        for (let v = 0; v < settled.length; v++) {
            if (settled[v]) {
                nodeClasses[v] = "node-visited";
            }
        }

        if (current !== null && current >= 0 && current < graph.n) {
            nodeClasses[current] = "node-current";
        }

        if (action === "relax" && from !== null && to !== null && from >= 0 && to >= 0) {
            const key = edgeKey(from, to);
            nodeClasses[from] = "node-current";
            if (updated) {
                edgeClasses[key] = "edge-relaxed";
                weightClasses[key] = "weight-relaxed";
                nodeClasses[to] = "node-updated";
            } else {
                edgeClasses[key] = "edge-examining";
                weightClasses[key] = "weight-examining";
            }
        }

        GraphRenderer.applyVisualState({
            nodeClasses: nodeClasses,
            edgeClasses: edgeClasses,
            weightClasses: weightClasses
        });

        renderDijkstraTable(
            distances,
            previous,
            settled,
            current,
            action === "relax" && updated ? to : null,
            null
        );

        if (action === "init") {
            el.stepCaption.textContent = "Initialized distances from Source Vertex " + startVertex + ".";
        } else if (action === "select") {
            el.stepCaption.textContent = "Settled Vertex " + current + " with shortest distance " + formatDistance(distances[current]) + ".";
        } else if (action === "relax") {
            el.stepCaption.textContent = updated
                ? "Relaxed edge (" + from + ", " + to + "): updated distance of Vertex " + to + " to " + formatDistance(distances[to]) + "."
                : "Checked edge (" + from + ", " + to + "): no shorter path found.";
        } else {
            el.stepCaption.textContent = "Running Dijkstra step.";
        }
    }

    /**
     * Reconstructs the shortest path from `start` to `destination` using the
     * `parent` (previous) array produced by Dijkstra's algorithm.
     */
    function buildPath(previous, start, destination) {
        if (!Array.isArray(previous) || previous.length === 0) {
            return [];
        }
        if (start < 0 || start >= previous.length || destination < 0 || destination >= previous.length) {
            return [];
        }
        if (start === destination) {
            return [start];
        }

        const path = [];
        const seen = [];
        for (let i = 0; i < previous.length; i++) {
            seen.push(false);
        }

        let current = destination;
        while (current !== -1 && current !== null && current !== undefined) {
            if (current < 0 || current >= previous.length || seen[current]) {
                return [];
            }
            seen[current] = true;
            path.push(current);

            if (current === start) {
                path.reverse();
                return path;
            }
            current = previous[current];
        }

        return [];
    }

    function applyDijkstraComplete(result) {
        const distances = result.distances;
        const previous = result.previous;
        const path = buildPath(previous, startVertex, destVertex);

        const settledAll = [];
        for (let i = 0; i < graph.n; i++) {
            settledAll.push(distances[i] !== Infinity);
        }

        const nodeClasses = {};
        const edgeClasses = {};
        const weightClasses = {};
        const pathSet = {};

        for (let v = 0; v < graph.n; v++) {
            if (settledAll[v]) {
                nodeClasses[v] = "node-visited";
            }
            if (previous[v] !== -1 && previous[v] >= 0 && previous[v] < graph.n) {
                edgeClasses[edgeKey(previous[v], v)] = "edge-visited";
            }
        }

        for (let i = 0; i < path.length; i++) {
            const v = path[i];
            nodeClasses[v] = "node-path";
            pathSet[v] = true;
            if (i > 0) {
                const key = edgeKey(path[i - 1], v);
                edgeClasses[key] = "edge-path";
                weightClasses[key] = "weight-path";
            }
        }

        GraphRenderer.applyVisualState({
            nodeClasses: nodeClasses,
            edgeClasses: edgeClasses,
            weightClasses: weightClasses
        });

        renderDijkstraTable(distances, previous, settledAll, null, null, pathSet);

        const totalWeight = distances[destVertex];
        el.dijkstraWeightBadge.textContent = "Total Weight: " + formatDistance(totalWeight);
        el.dijkstraPathDisplay.innerHTML = "";

        if (path.length === 0) {
            el.dijkstraPathDisplay.innerHTML = '<span class="empty-inline">No path found from Vertex ' + startVertex + " to Vertex " + destVertex + ".</span>";
            el.stepCaption.textContent = "Dijkstra completed. No path found to Destination Vertex " + destVertex + ".";
            return;
        }

        for (let i = 0; i < path.length; i++) {
            if (i > 0) {
                const arrow = document.createElement("span");
                arrow.className = "order-arrow";
                arrow.textContent = "\u2192";
                el.dijkstraPathDisplay.appendChild(arrow);
            }
            const chip = document.createElement("span");
            chip.className = "order-chip chip-path";
            chip.textContent = String(path[i]);
            el.dijkstraPathDisplay.appendChild(chip);
        }

        el.stepCaption.textContent =
            "Dijkstra completed. Shortest path " + startVertex + " \u2192 " + destVertex +
            " has total weight " + formatDistance(totalWeight) + ".";
    }

    /* ======================================================================
       Step Rendering — Kruskal
       ====================================================================== */

    function renderKruskalEdgeList(steps, upToIndex, isCompleted) {
        el.kruskalEdgeList.innerHTML = "";
        if (upToIndex < 0 || steps.length === 0) {
            el.kruskalEdgeList.innerHTML = '<div class="empty-state">No edges processed yet</div>';
            return;
        }

        for (let i = 0; i <= upToIndex; i++) {
            const s = steps[i];
            if (!s || !s.edge) {
                continue;
            }
            const row = document.createElement("div");
            row.className = "edge-row" + (!isCompleted && i === upToIndex ? " edge-row-latest" : "");

            const info = document.createElement("div");
            info.className = "edge-row-info";

            const num = document.createElement("span");
            num.className = "edge-step-num";
            num.textContent = "#" + (i + 1);

            const endpoints = document.createElement("span");
            endpoints.textContent = "(" + s.edge.u + ", " + s.edge.v + ")";

            const weight = document.createElement("span");
            weight.className = "edge-weight-pill";
            weight.textContent = "w=" + s.edge.weight;

            info.appendChild(num);
            info.appendChild(endpoints);
            info.appendChild(weight);

            const badge = document.createElement("span");
            const isAccepted = s.decision === "accepted";
            badge.className = "decision-badge " + (isAccepted ? "decision-accepted" : "decision-rejected");
            badge.textContent = isAccepted ? "Accepted" : "Rejected";

            row.appendChild(info);
            row.appendChild(badge);
            el.kruskalEdgeList.appendChild(row);
        }

        el.kruskalEdgeList.scrollTop = el.kruskalEdgeList.scrollHeight;
    }

    function renderKruskalMstChips(selectedEdges, totalWeight) {
        el.kruskalSummaryBadge.textContent = "Total Weight: " + totalWeight;
        el.kruskalMstDisplay.innerHTML = "";

        if (!Array.isArray(selectedEdges) || selectedEdges.length === 0) {
            el.kruskalMstDisplay.innerHTML = '<span class="empty-inline">No edges accepted yet.</span>';
            return;
        }

        for (let i = 0; i < selectedEdges.length; i++) {
            const e = selectedEdges[i];
            const chip = document.createElement("span");
            chip.className = "order-chip chip-mst";
            chip.textContent = "(" + e.u + ", " + e.v + ") [" + e.weight + "]";
            el.kruskalMstDisplay.appendChild(chip);
        }
    }

    function applyKruskalStep(stepIndex, step, allSteps) {
        const selectedEdges = Array.isArray(step.selectedEdges) ? step.selectedEdges : [];
        const totalWeight = typeof step.totalWeight === "number" ? step.totalWeight : 0;

        const nodeClasses = {};
        const edgeClasses = {};
        const weightClasses = {};

        // Previously rejected edges
        for (let i = 0; i < stepIndex; i++) {
            const prevStep = allSteps[i];
            if (prevStep && prevStep.edge && prevStep.decision === "rejected") {
                const key = edgeKey(prevStep.edge.u, prevStep.edge.v);
                edgeClasses[key] = "edge-rejected";
                weightClasses[key] = "weight-rejected";
            }
        }

        // Accepted edges so far
        for (let i = 0; i < selectedEdges.length; i++) {
            const e = selectedEdges[i];
            const key = edgeKey(e.u, e.v);
            edgeClasses[key] = "edge-accepted";
            weightClasses[key] = "weight-accepted";
            nodeClasses[e.u] = "node-visited";
            nodeClasses[e.v] = "node-visited";
        }

        // Highlight currently considered edge
        if (step.edge) {
            const curKey = edgeKey(step.edge.u, step.edge.v);
            nodeClasses[step.edge.u] = "node-current";
            nodeClasses[step.edge.v] = "node-current";
            if (step.decision === "accepted") {
                edgeClasses[curKey] = "edge-accepted-current";
                weightClasses[curKey] = "weight-accepted";
            } else {
                edgeClasses[curKey] = "edge-rejected-current";
                weightClasses[curKey] = "weight-rejected";
            }
        }

        GraphRenderer.applyVisualState({
            nodeClasses: nodeClasses,
            edgeClasses: edgeClasses,
            weightClasses: weightClasses
        });

        el.kruskalEdgeCount.textContent = selectedEdges.length + " / " + (graph.n - 1);
        el.kruskalTotalWeight.textContent = String(totalWeight);
        renderKruskalEdgeList(allSteps, stepIndex, false);
        renderKruskalMstChips(selectedEdges, totalWeight);

        if (step.edge) {
            el.stepCaption.textContent =
                "Considering edge (" + step.edge.u + ", " + step.edge.v + ") with weight " + step.edge.weight +
                " \u2014 " + (step.decision === "accepted" ? "Accepted (no cycle)." : "Rejected (forms a cycle).");
        }
    }

    function applyKruskalComplete(result, allSteps) {
        const selectedEdges = Array.isArray(result.selectedEdges) ? result.selectedEdges : [];
        const totalWeight = typeof result.totalWeight === "number" ? result.totalWeight : 0;

        const nodeClasses = {};
        const edgeClasses = {};
        const weightClasses = {};

        for (let i = 0; i < allSteps.length; i++) {
            const s = allSteps[i];
            if (s && s.edge && s.decision === "rejected") {
                const key = edgeKey(s.edge.u, s.edge.v);
                edgeClasses[key] = "edge-rejected";
                weightClasses[key] = "weight-rejected";
            }
        }

        for (let i = 0; i < selectedEdges.length; i++) {
            const e = selectedEdges[i];
            const key = edgeKey(e.u, e.v);
            edgeClasses[key] = "edge-accepted";
            weightClasses[key] = "weight-accepted";
            nodeClasses[e.u] = "node-visited";
            nodeClasses[e.v] = "node-visited";
        }

        GraphRenderer.applyVisualState({
            nodeClasses: nodeClasses,
            edgeClasses: edgeClasses,
            weightClasses: weightClasses
        });

        el.kruskalEdgeCount.textContent = selectedEdges.length + " / " + (graph.n - 1);
        el.kruskalTotalWeight.textContent = String(totalWeight);
        renderKruskalEdgeList(allSteps, allSteps.length - 1, true);
        renderKruskalMstChips(selectedEdges, totalWeight);

        el.stepCaption.textContent =
            "Kruskal completed. Minimum Spanning Tree has " + selectedEdges.length +
            " edges with total weight " + totalWeight + ".";
    }

    /* ======================================================================
       Animation Engine Callbacks
       ====================================================================== */

    function handleStep(stepIndex, stepData, allSteps) {
        if (activeAlgo === "bfs") {
            applyTraversalStep(stepData, true);
        } else if (activeAlgo === "dfs") {
            applyTraversalStep(stepData, false);
        } else if (activeAlgo === "dijkstra") {
            applyDijkstraStep(stepData);
        } else if (activeAlgo === "kruskal") {
            applyKruskalStep(stepIndex, stepData, allSteps);
        }
    }

    function handleComplete(result, allSteps) {
        if (activeAlgo === "bfs") {
            applyTraversalComplete(result, true);
        } else if (activeAlgo === "dfs") {
            applyTraversalComplete(result, false);
        } else if (activeAlgo === "dijkstra") {
            applyDijkstraComplete(result);
        } else if (activeAlgo === "kruskal") {
            applyKruskalComplete(result, allSteps);
        }
    }

    function handleStateChange(state, currentIndex, totalSteps) {
        el.statusPill.className = "status-pill";

        if (state === "idle") {
            el.statusPill.classList.add("status-ready");
            el.statusPill.textContent = "Ready";
            el.stepCounter.textContent = "Step 0 / 0";
            el.btnStart.disabled = false;
            el.btnPause.disabled = true;
            el.btnResume.disabled = true;
            el.btnStep.disabled = false;
            el.btnReset.disabled = false;
        } else if (state === "running") {
            el.statusPill.classList.add("status-running");
            el.statusPill.textContent = "Running";
            el.stepCounter.textContent = "Step " + (currentIndex + 1) + " / " + totalSteps;
            el.btnStart.disabled = false;
            el.btnPause.disabled = false;
            el.btnResume.disabled = true;
            el.btnStep.disabled = false;
            el.btnReset.disabled = false;
        } else if (state === "paused") {
            el.statusPill.classList.add("status-paused");
            el.statusPill.textContent = "Paused";
            el.stepCounter.textContent = "Step " + (currentIndex + 1) + " / " + totalSteps;
            el.btnStart.disabled = false;
            el.btnPause.disabled = true;
            el.btnResume.disabled = false;
            el.btnStep.disabled = false;
            el.btnReset.disabled = false;
        } else if (state === "completed") {
            el.statusPill.classList.add("status-completed");
            el.statusPill.textContent = "Completed";
            el.stepCounter.textContent = "Done (" + totalSteps + ")";
            el.btnStart.disabled = false;
            el.btnPause.disabled = true;
            el.btnResume.disabled = true;
            el.btnStep.disabled = true;
            el.btnReset.disabled = false;
        }
    }

    /* ======================================================================
       Event Wiring & Startup
       ====================================================================== */

    function bindEvents() {
        el.nodeCountSelect.addEventListener("change", function () {
            const count = parseInt(el.nodeCountSelect.value, 10);
            if (!Number.isNaN(count) && count >= 2) {
                generateNewGraph(count);
            }
        });

        el.btnGenerateGraph.addEventListener("click", function () {
            const count = parseInt(el.nodeCountSelect.value, 10) || 6;
            generateNewGraph(count);
        });

        for (let i = 0; i < el.speedButtons.length; i++) {
            el.speedButtons[i].addEventListener("click", function () {
                const chosenSpeed = this.getAttribute("data-speed");
                AnimationEngine.setSpeed(chosenSpeed);
                for (let j = 0; j < el.speedButtons.length; j++) {
                    el.speedButtons[j].classList.toggle(
                        "active",
                        el.speedButtons[j].getAttribute("data-speed") === chosenSpeed
                    );
                }
            });
        }

        for (let i = 0; i < el.tabButtons.length; i++) {
            el.tabButtons[i].addEventListener("click", function () {
                const algo = this.getAttribute("data-algo");
                if (algo !== activeAlgo) {
                    switchTab(algo);
                }
            });
        }

        el.startVertexSelect.addEventListener("change", function () {
            startVertex = parseInt(el.startVertexSelect.value, 10) || 0;
            AnimationEngine.reset();
            hideBanner();
            GraphRenderer.updateVertexBadges(getCurrentBadgeOptions());
            resetAlgorithmPanels();
        });

        el.destVertexSelect.addEventListener("change", function () {
            destVertex = parseInt(el.destVertexSelect.value, 10) || 0;
            GraphRenderer.updateVertexBadges(getCurrentBadgeOptions());

            // If Dijkstra already finished for the current source, update the highlighted path immediately
            if (activeAlgo === "dijkstra" && AnimationEngine.getState() === "completed") {
                const completedResult = AnimationEngine.getResult();
                if (completedResult) {
                    applyDijkstraComplete(completedResult);
                }
            } else if (activeAlgo === "dijkstra" && AnimationEngine.getState() === "idle") {
                renderInitialDijkstraTable();
            }
        });

        el.btnStart.addEventListener("click", async function () {
            AnimationEngine.reset();
            resetAlgorithmPanels();
            const output = await runActiveAlgorithm();
            if (!output) {
                return;
            }
            AnimationEngine.start(output, output.steps);
        });

        el.btnPause.addEventListener("click", function () {
            AnimationEngine.pause();
        });

        el.btnResume.addEventListener("click", function () {
            AnimationEngine.resume();
        });

        el.btnStep.addEventListener("click", async function () {
            const currentState = AnimationEngine.getState();
            if (currentState === "idle") {
                resetAlgorithmPanels();
                const output = await runActiveAlgorithm();
                if (!output) {
                    return;
                }
                AnimationEngine.loadPaused(output, output.steps);
                AnimationEngine.stepOnce();
            } else if (currentState === "running" || currentState === "paused") {
                AnimationEngine.stepOnce();
            }
        });

        el.btnReset.addEventListener("click", function () {
            AnimationEngine.reset();
            hideBanner();
            resetAlgorithmPanels();
        });

        el.btnCloseBanner.addEventListener("click", function () {
            hideBanner();
        });
    }

    function init() {
        cacheDom();
        GraphRenderer.init(el.graphSvg);

        AnimationEngine.configure({
            onStep: handleStep,
            onComplete: handleComplete,
            onStateChange: handleStateChange
        });

        bindEvents();

        const initialNodes = parseInt(el.nodeCountSelect.value, 10) || 6;
        generateNewGraph(initialNodes);
        switchTab("bfs");
    }

    document.addEventListener("DOMContentLoaded", init);
})();
