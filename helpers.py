"""
helpers.py — Ready-to-use Data Structures, Utilities & Visualization Hooks

Students can import and use everything below directly inside `algorithms.py`:
  - Queue  (enqueue, dequeue, peek, is_empty, size, contains, to_list)
  - Stack  (push, pop, peek, is_empty, size, contains, to_list)
  - Edge   (.u, .v, .weight)
  - create_empty_matrix(n)
  - get_sorted_edges(matrix)
  - mark_visited(u, frontier)
  - mark_selected(u, distance, parent)
  - mark_edge_checked(u, v, distance, parent)
  - mark_edge_accepted(u, v, weight)
  - mark_edge_rejected(u, v, weight)
"""

import math


class Edge:
    """Represents an undirected weighted edge between vertices `u` and `v`."""

    def __init__(self, u, v, weight):
        self.u = u
        self.v = v
        self.weight = weight

    def __getitem__(self, key):
        if key == "u":
            return self.u
        if key == "v":
            return self.v
        if key in ("weight", "w"):
            return self.weight
        raise KeyError(key)

    def to_dict(self):
        return {"u": self.u, "v": self.v, "weight": self.weight}

    def __repr__(self):
        return f"Edge(u={self.u}, v={self.v}, weight={self.weight})"


class Queue:
    """First-In, First-Out (FIFO) Queue class for BFS."""

    def __init__(self):
        self._items = []

    def enqueue(self, value):
        """Adds an item to the REAR (back) of the queue."""
        self._items.append(value)

    def dequeue(self):
        """Removes and returns the FRONT item of the queue (None if empty)."""
        if self.is_empty():
            return None
        return self._items.pop(0)

    def peek(self):
        """Returns the FRONT item without removing it (None if empty)."""
        if self.is_empty():
            return None
        return self._items[0]

    def is_empty(self):
        """Returns True if the queue has no elements."""
        return len(self._items) == 0

    def size(self):
        """Returns the number of elements currently in the queue."""
        return len(self._items)

    def contains(self, value):
        """Returns True if `value` is currently inside the queue."""
        return value in self._items

    def to_list(self):
        """Returns a copy of queue items from FRONT (index 0) to REAR."""
        return list(self._items)

    def __len__(self):
        return len(self._items)


class Stack:
    """Last-In, First-Out (LIFO) Stack class for iterative DFS."""

    def __init__(self):
        self._items = []

    def push(self, value):
        """Pushes an item onto the TOP of the stack."""
        self._items.append(value)

    def pop(self):
        """Removes and returns the TOP item of the stack (None if empty)."""
        if self.is_empty():
            return None
        return self._items.pop()

    def peek(self):
        """Returns the TOP item without removing it (None if empty)."""
        if self.is_empty():
            return None
        return self._items[-1]

    def is_empty(self):
        """Returns True if the stack has no elements."""
        return len(self._items) == 0

    def size(self):
        """Returns the number of elements currently in the stack."""
        return len(self._items)

    def contains(self, value):
        """Returns True if `value` is currently inside the stack."""
        return value in self._items

    def to_list(self):
        """Returns a copy of stack items from BOTTOM (index 0) to TOP (last index)."""
        return list(self._items)

    def __len__(self):
        return len(self._items)


def create_empty_matrix(n):
    """Creates an n x n adjacency matrix initialized with zeros."""
    return [[0 for _ in range(n)] for _ in range(n)]


def get_sorted_edges(matrix):
    """
    Extracts every undirected edge from `matrix` exactly once (u < v, weight > 0)
    and returns a list of `Edge` objects sorted by ascending (weight, u, v).
    """
    edges = []
    n = len(matrix)
    for u in range(n):
        for v in range(u + 1, n):
            weight = matrix[u][v]
            if weight > 0:
                edges.append(Edge(u, v, weight))
    edges.sort(key=lambda e: (e.weight, e.u, e.v))
    return edges


# ==========================================================================
# Internal Step Recorder + Simple 1-Line Student Visualization Hooks
# ==========================================================================

class _StepRecorder:
    def __init__(self):
        self.active_mode = None
        self.node_count = 0
        self.steps = []
        self.visited_flags = []
        self.visited_order = []
        self.settled_flags = []
        self.last_distances = []
        self.accepted_edges = []
        self.mst_weight = 0

    def begin(self, mode, n, start_vertex=None):
        self.active_mode = mode
        self.node_count = n
        self.steps = []
        self.visited_flags = [False] * n
        self.visited_order = []
        self.settled_flags = [False] * n
        self.last_distances = [0 if i == start_vertex else float("inf") for i in range(n)]
        self.accepted_edges = []
        self.mst_weight = 0

        if mode in ("bfs", "dfs") and start_vertex is not None:
            self.steps.append({
                "action": "start",
                "current": start_vertex,
                "frontier": [start_vertex],
                "visited": list(self.visited_flags),
                "order": [],
            })
        elif mode == "dijkstra" and start_vertex is not None:
            self.steps.append({
                "action": "init",
                "current": start_vertex,
                "from": None,
                "to": None,
                "updated": False,
                "distances": list(self.last_distances),
                "previous": [-1] * n,
                "settled": list(self.settled_flags),
            })

    def finish(self):
        recorded = self.steps
        self.active_mode = None
        return recorded

    def record_traversal_visit(self, u, frontier):
        # Ignore calls when Kruskal invokes dfs() internally for cycle detection
        if self.active_mode not in ("bfs", "dfs"):
            return
        if isinstance(u, int) and 0 <= u < self.node_count:
            self.visited_flags[u] = True
            if u not in self.visited_order:
                self.visited_order.append(u)

        if hasattr(frontier, "to_list"):
            frontier_list = list(frontier.to_list())
        elif isinstance(frontier, (list, tuple)):
            frontier_list = list(frontier)
        else:
            frontier_list = []

        self.steps.append({
            "action": "visit",
            "current": u,
            "frontier": frontier_list,
            "visited": list(self.visited_flags),
            "order": list(self.visited_order),
        })

    def record_dijkstra_select(self, u, distance, parent):
        if self.active_mode != "dijkstra":
            return
        if isinstance(u, int) and 0 <= u < self.node_count:
            self.settled_flags[u] = True

        dist_snap = list(distance) if isinstance(distance, (list, tuple)) else list(self.last_distances)
        prev_snap = list(parent) if isinstance(parent, (list, tuple)) else [-1] * self.node_count
        self.last_distances = list(dist_snap)

        self.steps.append({
            "action": "select",
            "current": u,
            "from": None,
            "to": None,
            "updated": False,
            "distances": dist_snap,
            "previous": prev_snap,
            "settled": list(self.settled_flags),
        })

    def record_dijkstra_edge_check(self, u, v, distance, parent):
        if self.active_mode != "dijkstra":
            return

        dist_snap = list(distance) if isinstance(distance, (list, tuple)) else list(self.last_distances)
        prev_snap = list(parent) if isinstance(parent, (list, tuple)) else [-1] * self.node_count

        prev_val = self.last_distances[v] if isinstance(v, int) and 0 <= v < len(self.last_distances) else float("inf")
        new_val = dist_snap[v] if isinstance(v, int) and 0 <= v < len(dist_snap) else float("inf")
        was_updated = (
            isinstance(new_val, (int, float))
            and not math.isnan(new_val)
            and new_val < prev_val
        )
        self.last_distances = list(dist_snap)

        self.steps.append({
            "action": "relax",
            "current": u,
            "from": u,
            "to": v,
            "updated": was_updated,
            "distances": dist_snap,
            "previous": prev_snap,
            "settled": list(self.settled_flags),
        })

    def record_kruskal_decision(self, u, v, weight, decision):
        if self.active_mode != "kruskal":
            return
        edge_dict = {"u": u, "v": v, "weight": weight}
        if decision == "accepted":
            self.accepted_edges.append(edge_dict)
            self.mst_weight += weight

        self.steps.append({
            "action": "consider",
            "edge": dict(edge_dict),
            "decision": decision,
            "selectedEdges": [dict(e) for e in self.accepted_edges],
            "totalWeight": self.mst_weight,
        })


_RECORDER = _StepRecorder()


def mark_visited(u, frontier):
    """
    Call inside bfs() or dfs() right after visiting vertex `u` and adding its
    unvisited neighbors to `queue` (BFS) or `stack` (DFS).
    """
    _RECORDER.record_traversal_visit(u, frontier)


def mark_selected(u, distance, parent):
    """
    Call inside dijkstra() right after selecting vertex `u` with the smallest
    distance among unsettled vertices.
    """
    _RECORDER.record_dijkstra_select(u, distance, parent)


def mark_edge_checked(u, v, distance, parent):
    """
    Call inside dijkstra() right after checking neighbor `v` of `u` and
    updating `distance` / `parent` if a shorter path was found.
    """
    _RECORDER.record_dijkstra_edge_check(u, v, distance, parent)


def mark_edge_accepted(u, v, weight):
    """
    Call inside kruskal() right after confirming edge (u, v) does not create
    a cycle and adding it to the MST.
    """
    _RECORDER.record_kruskal_decision(u, v, weight, "accepted")


def mark_edge_rejected(u, v, weight):
    """
    Call inside kruskal() when edge (u, v) is rejected because it forms a cycle.
    """
    _RECORDER.record_kruskal_decision(u, v, weight, "rejected")
