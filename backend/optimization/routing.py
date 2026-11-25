"""NetworkX road network and dynamic flood-aware routing for Varuna District (Phase 2)."""

from __future__ import annotations

from dataclasses import asdict, dataclass
from typing import Any, Dict, List, Optional, Tuple

import networkx as nx

from backend.ml.config import CANONICAL_ZONES


@dataclass
class RoadEdge:
    """Directed/undirected road segment in the Varuna District graph."""

    road_id: str
    road_name: str
    start_node: str
    end_node: str
    zone_id: str
    road_length_km: float
    baseline_travel_time_min: float
    road_capacity_vehicles_hr: int
    maximum_operational_water_depth_cm: float
    current_water_depth_cm: float = 10.0
    accessibility_status: str = "OPEN"  # OPEN, CAUTION, INACCESSIBLE
    disruption_status: str = "NORMAL"  # NORMAL, WATERLOGGED, CLOSED
    current_travel_time_min: float = 0.0


# Canonical Varuna routing topology linking Warehouses (N_W1..N_W3),
# Junctions (J_WEST, J_CENTRAL, J_NORTH, J_EAST), and Zone Hubs (Z1..Z5).
# Includes NH-27 (closes at >= 110 cm) and Ring Road East (alternative corridor).
BASE_ROAD_TOPOLOGY: Tuple[Dict[str, Any], ...] = (
    # Warehouse W1 (Z3) connections
    {
        "road_id": "RD_W1_Z3",
        "road_name": "Greenfield Industrial Spur",
        "start_node": "N_W1",
        "end_node": "Z3",
        "zone_id": "Z3",
        "road_length_km": 3.5,
        "baseline_travel_time_min": 6.0,
        "road_capacity_vehicles_hr": 600,
        "maximum_operational_water_depth_cm": 130.0,
    },
    {
        "road_id": "NH-27",
        "road_name": "NH-27 Arterial Bypass (W1/Z3 -> Z4 Core)",
        "start_node": "Z3",
        "end_node": "Z4",
        "zone_id": "Z4",
        "road_length_km": 11.4,
        "baseline_travel_time_min": 14.0,
        "road_capacity_vehicles_hr": 1200,
        "maximum_operational_water_depth_cm": 110.0,  # Established Varuna NH-27 threshold
    },
    {
        "road_id": "RING_ROAD_EAST",
        "road_name": "Ring Road East Alternative Corridor",
        "start_node": "Z3",
        "end_node": "J_SOUTH",
        "zone_id": "Z3",
        "road_length_km": 9.2,
        "baseline_travel_time_min": 15.0,
        "road_capacity_vehicles_hr": 800,
        "maximum_operational_water_depth_cm": 165.0,  # Elevated bypass
    },
    {
        "road_id": "RING_ROAD_EAST_Z4",
        "road_name": "Ring Road East -> Varunapur Core Link",
        "start_node": "J_SOUTH",
        "end_node": "Z4",
        "zone_id": "Z4",
        "road_length_km": 5.5,
        "baseline_travel_time_min": 9.0,
        "road_capacity_vehicles_hr": 800,
        "maximum_operational_water_depth_cm": 165.0,
    },
    # Warehouse W2 (Z4 South) connections
    {
        "road_id": "RD_W2_Z4",
        "road_name": "South Depot -> Varunapur Core",
        "start_node": "N_W2",
        "end_node": "Z4",
        "zone_id": "Z4",
        "road_length_km": 4.8,
        "baseline_travel_time_min": 8.0,
        "road_capacity_vehicles_hr": 900,
        "maximum_operational_water_depth_cm": 125.0,
    },
    {
        "road_id": "RD_W2_JSOUTH",
        "road_name": "South Depot -> Ring Road South",
        "start_node": "N_W2",
        "end_node": "J_SOUTH",
        "zone_id": "Z4",
        "road_length_km": 4.2,
        "baseline_travel_time_min": 7.0,
        "road_capacity_vehicles_hr": 850,
        "maximum_operational_water_depth_cm": 155.0,
    },
    # Warehouse W3 (Z5) & NH-48 connections
    {
        "road_id": "RD_W3_Z5",
        "road_name": "East Port -> Z5 Coastal Hub",
        "start_node": "N_W3",
        "end_node": "Z5",
        "zone_id": "Z5",
        "road_length_km": 4.0,
        "baseline_travel_time_min": 7.0,
        "road_capacity_vehicles_hr": 750,
        "maximum_operational_water_depth_cm": 125.0,
    },
    {
        "road_id": "NH-48_SOUTH",
        "road_name": "NH-48 East Corridor (Z5 -> Z4)",
        "start_node": "Z5",
        "end_node": "Z4",
        "zone_id": "Z5",
        "road_length_km": 12.6,
        "baseline_travel_time_min": 18.0,
        "road_capacity_vehicles_hr": 1000,
        "maximum_operational_water_depth_cm": 135.0,
    },
    {
        "road_id": "NH-48_NORTH",
        "road_name": "NH-48 North Arterial (Z5 -> Z2)",
        "start_node": "Z5",
        "end_node": "Z2",
        "zone_id": "Z2",
        "road_length_km": 18.5,
        "baseline_travel_time_min": 22.0,
        "road_capacity_vehicles_hr": 950,
        "maximum_operational_water_depth_cm": 140.0,
    },
    # Inter-zone corridors to Z1 & Z2
    {
        "road_id": "RD_Z4_Z2",
        "road_name": "Bridge B1 Upper River Highway (Z4 -> Z2)",
        "start_node": "Z4",
        "end_node": "Z2",
        "zone_id": "Z2",
        "road_length_km": 14.0,
        "baseline_travel_time_min": 19.0,
        "road_capacity_vehicles_hr": 700,
        "maximum_operational_water_depth_cm": 130.0,
    },
    {
        "road_id": "RD_Z2_Z1",
        "road_name": "Mountain Reservoir Ghat Road (Z2 -> Z1)",
        "start_node": "Z2",
        "end_node": "Z1",
        "zone_id": "Z1",
        "road_length_km": 16.5,
        "baseline_travel_time_min": 25.0,
        "road_capacity_vehicles_hr": 450,
        "maximum_operational_water_depth_cm": 135.0,
    },
    {
        "road_id": "RD_Z3_Z1",
        "road_name": "West Foothill Bypass (Z3 -> Z1)",
        "start_node": "Z3",
        "end_node": "Z1",
        "zone_id": "Z1",
        "road_length_km": 19.0,
        "baseline_travel_time_min": 28.0,
        "road_capacity_vehicles_hr": 400,
        "maximum_operational_water_depth_cm": 145.0,
    },
)


def _compute_adjusted_travel_time(base_min: float, depth_cm: float, max_depth_cm: float) -> float:
    """
    Documented travel-time adjustment model:
    Linear speed degradation up to 2.4x baseline time before closure threshold.
    """
    ratio = max(0.0, min(0.99, depth_cm / max_depth_cm))
    return round(base_min * (1.0 + 1.4 * (ratio ** 1.3)), 2)


def update_road_accessibility(
    zone_flood_depths_cm: Dict[str, float],
    road_depth_overrides_cm: Optional[Dict[str, float]] = None,
) -> List[RoadEdge]:
    """Update all Varuna road edges based on current zone flood depths and overrides."""
    overrides = road_depth_overrides_cm or {}
    edges: List[RoadEdge] = []
    for raw in BASE_ROAD_TOPOLOGY:
        rid = str(raw["road_id"])
        zid = str(raw["zone_id"])
        depth = float(overrides.get(rid, zone_flood_depths_cm.get(zid, 10.0)))
        max_d = float(raw["maximum_operational_water_depth_cm"])
        base_t = float(raw["baseline_travel_time_min"])

        if depth >= max_d:
            acc = "INACCESSIBLE"
            dis = "CLOSED"
            t_time = float("inf")
        elif depth >= max_d * 0.65:
            acc = "CAUTION"
            dis = "WATERLOGGED"
            t_time = _compute_adjusted_travel_time(base_t, depth, max_d)
        else:
            acc = "OPEN"
            dis = "NORMAL"
            t_time = _compute_adjusted_travel_time(base_t, depth, max_d)

        edges.append(
            RoadEdge(
                road_id=rid,
                road_name=str(raw["road_name"]),
                start_node=str(raw["start_node"]),
                end_node=str(raw["end_node"]),
                zone_id=zid,
                road_length_km=float(raw["road_length_km"]),
                baseline_travel_time_min=base_t,
                road_capacity_vehicles_hr=int(raw["road_capacity_vehicles_hr"]),
                maximum_operational_water_depth_cm=max_d,
                current_water_depth_cm=round(depth, 2),
                accessibility_status=acc,
                disruption_status=dis,
                current_travel_time_min=t_time,
            )
        )
    return edges


def build_active_road_graph(road_edges: List[RoadEdge]) -> nx.Graph:
    """Build an active NetworkX weighted graph containing only accessible roads."""
    graph = nx.Graph()
    for edge in road_edges:
        graph.add_node(edge.start_node)
        graph.add_node(edge.end_node)
        if edge.accessibility_status != "INACCESSIBLE":
            graph.add_edge(
                edge.start_node,
                edge.end_node,
                weight=edge.current_travel_time_min,
                road_id=edge.road_id,
                road_name=edge.road_name,
                distance_km=edge.road_length_km,
            )
    return graph


def calculate_route(
    graph: nx.Graph,
    origin_node: str,
    destination_node: str,
) -> Optional[Dict[str, Any]]:
    """Calculate shortest travel-time route using NetworkX Dijkstra."""
    if origin_node not in graph or destination_node not in graph:
        return None
    try:
        nodes = nx.shortest_path(graph, source=origin_node, target=destination_node, weight="weight")
        travel_time = nx.shortest_path_length(graph, source=origin_node, target=destination_node, weight="weight")
        road_segments: List[str] = []
        total_dist = 0.0
        for u, v in zip(nodes[:-1], nodes[1:]):
            data = graph.get_edge_data(u, v)
            road_segments.append(str(data["road_id"]))
            total_dist += float(data["distance_km"])
        return {
            "origin_node": origin_node,
            "destination_node": destination_node,
            "route_node_sequence": nodes,
            "road_segments_used": road_segments,
            "estimated_travel_time_min": round(float(travel_time), 2),
            "distance_km": round(total_dist, 2),
        }
    except nx.NetworkXNoPath:
        return None


def calculate_route_eta(route: Optional[Dict[str, Any]]) -> Optional[float]:
    """Return estimated travel time in minutes for a calculated route."""
    if route is None:
        return None
    return float(route["estimated_travel_time_min"])


def calculate_all_accessible_warehouses(
    graph: nx.Graph,
    warehouse_nodes: Dict[str, str],
    destination_zone: str,
) -> Dict[str, Dict[str, Any]]:
    """Return all warehouses that have a valid accessible path to destination_zone."""
    accessible: Dict[str, Dict[str, Any]] = {}
    for wid, wnode in warehouse_nodes.items():
        route = calculate_route(graph, wnode, destination_zone)
        if route is not None:
            accessible[wid] = route
    return accessible


def identify_unreachable_destinations(
    graph: nx.Graph,
    warehouse_nodes: Dict[str, str],
    destinations: Tuple[str, ...] = CANONICAL_ZONES,
) -> List[str]:
    """Return list of destination zones unreachable from all warehouses."""
    unreachable: List[str] = []
    for dest in destinations:
        if not calculate_all_accessible_warehouses(graph, warehouse_nodes, dest):
            unreachable.append(dest)
    return unreachable


def serialize_road_edges(road_edges: List[RoadEdge]) -> List[Dict[str, Any]]:
    """Convert RoadEdge list to JSON-serializable dictionaries."""
    out: List[Dict[str, Any]] = []
    for e in road_edges:
        d = asdict(e)
        if d["current_travel_time_min"] == float("inf"):
            d["current_travel_time_min"] = None
        out.append(d)
    return out
