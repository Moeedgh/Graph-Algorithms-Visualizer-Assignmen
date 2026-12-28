"""
algorithms.py — Student Assignment File (Python)
==========================================================================
ONLY complete the four functions in this file:
  1. bfs(matrix, start)
  2. dfs(matrix, start)
  3. dijkstra(matrix, start)
  4. kruskal(matrix)

Do NOT rename these functions or change their parameters.
Do NOT modify `run.py`, `helpers.py`, or anything inside `web/`.

IMPORTANT:
Inside each function, you MUST call the 1-line visualization helper(s)
documented above that function so the graphical visualizer animates your
algorithm step by step.
==========================================================================
"""

from helpers import (
    Queue,
    Stack,
    create_empty_matrix,
    get_sorted_edges,
    mark_visited,
    mark_selected,
    mark_edge_checked,
    mark_edge_accepted,
    mark_edge_rejected,
)


def bfs(matrix, start):
    """
    1. Breadth-First Search (BFS) on an undirected unweighted graph.

    Requirements:
    - Must use the ready-made `Queue` class: `queue = Queue()`
      Methods: enqueue(value), dequeue(), peek(), is_empty(), size(), contains(value).
    - Explore neighbors in ascending order of vertex index (smaller index first).

    Mandatory visualization helper:
    - mark_visited(u, queue)
      - Why: Highlights `u` as visited and updates the Queue panel & Visited Order.
      - When: After dequeuing `u` and enqueueing its unvisited neighbors.
      - Inputs: u (visited vertex index), queue (your Queue object).

    Returns:
      order (list[int]): Visited vertex IDs in visit order, e.g. [0, 1, 2, ...]
    """
    # TODO: Implement BFS using Queue()
    # Call mark_visited(u, queue) after visiting u and enqueueing its unvisited neighbors.
    # Return: order
    return None


def dfs(matrix, start):
    """
    2. Iterative Depth-First Search (DFS) on an undirected graph.

    Requirements:
    - Must be ITERATIVE using the ready-made `Stack` class: `stack = Stack()`
      Methods: push(value), pop(), peek(), is_empty(), size(), contains(value).
      Recursion is NOT allowed.
    - Must work on both unweighted and weighted matrices (`matrix[u][v] > 0`).
    - Smaller-index neighbors must be visited first, and each vertex must be
      visited at most once.

    Mandatory visualization helper:
    - mark_visited(u, stack)
      - Why: Highlights `u` as visited and updates the Stack panel (TOP) & Visited Order.
      - When: After visiting a new vertex `u` popped from the stack and pushing its
        unvisited neighbors onto `stack`.
      - Inputs: u (visited vertex index), stack (your Stack object).

    Returns:
      order (list[int]): Visited vertex IDs in visit order, e.g. [0, 1, 2, ...]
    """
    # TODO: Implement iterative DFS using Stack()
    # Call mark_visited(u, stack) after visiting u and pushing its unvisited neighbors.
    # Return: order
    return None


def dijkstra(matrix, start):
    """
    3. Dijkstra's Shortest Path Algorithm on an undirected weighted graph.

    Requirements:
    - Compute shortest distances from `start` (source) to ALL vertices.
    - Set distance[start] = 0 and all other distances to infinity: `float('inf')`.
    - Initialize parent[v] = -1 for all vertices.

    Mandatory visualization helpers:
    1) mark_selected(u, distance, parent)
       - Why: Marks vertex `u` as Settled in the graph & Shortest Distances table.
       - When: Right after selecting vertex `u` with minimum distance among
         unsettled vertices.
    2) mark_edge_checked(u, v, distance, parent)
       - Why: Highlights edge (u, v) being examined/relaxed and updates the table.
       - When: After checking neighbor `v` of `u` and updating `distance` / `parent`
         if a shorter path was found.

    Returns:
      (distance, parent): Tuple of two lists of length n (e.g. `return distance, parent`)
    """
    # TODO: Implement Dijkstra
    # Tip: To set a value to infinity in Python, write: x = float('inf')
    # Call mark_selected(u, distance, parent) after selecting vertex u.
    # Call mark_edge_checked(u, v, distance, parent) after checking each neighbor v.
    # Return: distance, parent
    return None


def kruskal(matrix):
    """
    4. Kruskal's Minimum Spanning Tree (MST) Algorithm on an undirected weighted graph.

    Requirements:
    - IMPORTANT: Use your `dfs()` function above for cycle detection.
      Union-Find / Disjoint Set Union is NOT allowed.
    - Useful ready-made helpers:
        - create_empty_matrix(n)   -> n x n matrix of zeros
        - get_sorted_edges(matrix) -> list of Edge objects sorted by ascending weight;
          for `edge = sorted_edges[i]`, access: `edge.u`, `edge.v`, `edge.weight`.

    Mandatory visualization helpers:
    1) mark_edge_accepted(u, v, weight)
       - Why: Highlights edge (u, v) in green as part of the MST (Accepted).
       - When: Right after confirming edge (u, v) does NOT form a cycle and adding it.
    2) mark_edge_rejected(u, v, weight)
       - Why: Highlights edge (u, v) in dashed red as Rejected (forms a cycle).
       - When: When `dfs()` detects that `u` and `v` are already connected.

    Returns:
      selected_edges (list[Edge]): List of accepted edges in the MST.
    """
    # TODO: Implement Kruskal
    # IMPORTANT: Use the dfs() function above for cycle detection.
    # Call mark_edge_accepted(edge.u, edge.v, edge.weight) when accepting an edge.
    # Call mark_edge_rejected(edge.u, edge.v, edge.weight) when rejecting an edge.
    # Return: selected_edges
    return None
