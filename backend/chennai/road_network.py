"""NetworkX Road, Bridge & Subway Graph for Chennai Adyar-Velachery Pilot.

Models real arterial corridors, Adyar River bridges (Maraimalai Adigal / Saidapet
Bridge, Kotturpuram Bridge, Thiru Vi Ka Bridge, Kathipara Flyover), and
flood-prone vehicular subways (Velachery MRTS Subway, Mambalam Subway) with
flood-depth accessibility thresholds and Dijkstra rerouting.
"""

from __future__ import annotations

from dataclasses import asdict, dataclass
from typing import Any, Dict, List, Optional, Tuple

import networkx as nx

from backend.chennai.config import CHENNAI_DEPOTS, CHENNAI_ZONE_IDS


@dataclass
class ChennaiRoadEdge:
    road_id: str
    road_name: str
    start_node: str
    end_node: str
    zone_id: str
    road_type: str  # ARTERIAL, BRIDGE, FLYOVER, SUBWAY, LINK
    road_length_km: float
    baseline_travel_time_min: float
    max_operational_water_depth_cm: float
    current_water_depth_cm: float = 8.0
    accessibility_status: str = "OPEN"  # OPEN, CAUTION, INACCESSIBLE
    disruption_status: str = "NORMAL"  # NORMAL, WATERLOGGED, CLOSED
    current_travel_time_min: float = 0.0
    forced_closed: bool = False


# Nodes: Depot nodes (N_GUINDY, N_TNAGAR, N_MYLAPORE), Zone hubs (CHN-VEL..CHN-MYL),
# and key real junctions (J_KATHIPARA, J_MADHYA_KAILASH, J_SAIDAPET_N, J_KOTTUR).
CHENNAI_NODE_COORDS: Dict[str, Tuple[float, float, str]] = {
    "N_GUINDY": (13.0089, 80.2104, "Guindy Industrial Staging Hub"),
    "N_TNAGAR": (13.0405, 80.2337, "T. Nagar Central Relief Hub"),
    "N_MYLAPORE": (13.0355, 80.2641, "Mylapore Coastal Relief Hub"),
    "J_KATHIPARA": (13.0065, 80.2018, "Kathipara Grade Separator"),
    "J_MADHYA_KAILASH": (13.0063, 80.2485, "Madhya Kailash Junction"),
    "J_SAIDAPET_N": (13.0252, 80.2248, "Saidapet North (Anna Salai)"),
    "J_KOTTUR": (13.0148, 80.2442, "Kotturpuram North Approach"),
    "CHN-GUIN": (13.0067, 80.2060, "Guindy Zone Hub"),
    "CHN-SAI": (13.0213, 80.2231, "Saidapet Zone Hub"),
    "CHN-VEL": (12.9815, 80.2180, "Velachery Zone Hub"),
    "CHN-ADY": (13.0067, 80.2565, "Adyar Zone Hub"),
    "CHN-TNAG": (13.0418, 80.2341, "T. Nagar Zone Hub"),
    "CHN-MYL": (13.0339, 80.2676, "Mylapore Zone Hub"),
}


CHENNAI_ROAD_TOPOLOGY: Tuple[Dict[str, Any], ...] = (
    # Guindy / Kathipara connections
    {
        "road_id": "CHN_RD_GUINDY_HUB",
        "road_name": "Guindy Industrial Estate Spur -> Kathipara",
        "start_node": "N_GUINDY",
        "end_node": "CHN-GUIN",
        "zone_id": "CHN-GUIN",
        "road_type": "LINK",
        "road_length_km": 1.1,
        "baseline_travel_time_min": 3.5,
        "max_operational_water_depth_cm": 95.0,
    },
    {
        "road_id": "CHN_FLY_KATHIPARA",
        "road_name": "Kathipara Flyover (Elevated GST / 100ft Rd)",
        "start_node": "CHN-GUIN",
        "end_node": "J_KATHIPARA",
        "zone_id": "CHN-GUIN",
        "road_type": "FLYOVER",
        "road_length_km": 1.4,
        "baseline_travel_time_min": 3.0,
        "max_operational_water_depth_cm": 160.0,  # Elevated flyover stays open longer
    },
    {
        "road_id": "CHN_RD_100FT_VEL",
        "road_name": "100 Feet Road (Jawaharlal Nehru Salai -> Velachery)",
        "start_node": "J_KATHIPARA",
        "end_node": "CHN-VEL",
        "zone_id": "CHN-VEL",
        "road_type": "ARTERIAL",
        "road_length_km": 4.2,
        "baseline_travel_time_min": 10.5,
        "max_operational_water_depth_cm": 65.0,
    },
    {
        "road_id": "CHN_RD_VEL_MAIN",
        "road_name": "Velachery Main Road (Little Mount -> Velachery)",
        "start_node": "CHN-GUIN",
        "end_node": "CHN-VEL",
        "zone_id": "CHN-VEL",
        "road_type": "ARTERIAL",
        "road_length_km": 4.6,
        "baseline_travel_time_min": 12.0,
        "max_operational_water_depth_cm": 50.0,  # Prone to waterlogging
    },
    # Saidapet & Adyar River Bridges
    {
        "road_id": "CHN_BRG_SAIDAPET",
        "road_name": "Maraimalai Adigal Bridge (Saidapet Adyar Crossing)",
        "start_node": "J_SAIDAPET_N",
        "end_node": "CHN-SAI",
        "zone_id": "CHN-SAI",
        "road_type": "BRIDGE",
        "road_length_km": 0.9,
        "baseline_travel_time_min": 4.0,
        "max_operational_water_depth_cm": 55.0,  # Vulnerable during Chembarambakkam release
    },
    {
        "road_id": "CHN_RD_ANNA_SALAI_GUIN",
        "road_name": "Anna Salai (Guindy -> Saidapet South)",
        "start_node": "CHN-GUIN",
        "end_node": "CHN-SAI",
        "zone_id": "CHN-SAI",
        "road_type": "ARTERIAL",
        "road_length_km": 2.6,
        "baseline_travel_time_min": 7.0,
        "max_operational_water_depth_cm": 85.0,
    },
    {
        "road_id": "CHN_RD_ANNA_SALAI_TNAG",
        "road_name": "Anna Salai (T. Nagar -> Saidapet North)",
        "start_node": "CHN-TNAG",
        "end_node": "J_SAIDAPET_N",
        "zone_id": "CHN-TNAG",
        "road_type": "ARTERIAL",
        "road_length_km": 2.4,
        "baseline_travel_time_min": 6.5,
        "max_operational_water_depth_cm": 80.0,
    },
    {
        "road_id": "CHN_SUB_MAMBALAM",
        "road_name": "Mambalam / Usman Road Subway Link",
        "start_node": "N_TNAGAR",
        "end_node": "CHN-TNAG",
        "zone_id": "CHN-TNAG",
        "road_type": "SUBWAY",
        "road_length_km": 0.8,
        "baseline_travel_time_min": 3.0,
        "max_operational_water_depth_cm": 35.0,  # Subways flood early
    },
    {
        "road_id": "CHN_RD_TNAG_BYPASS",
        "road_name": "Mount-Poonamallee / Anna Salai Surface Bypass (T. Nagar)",
        "start_node": "N_TNAGAR",
        "end_node": "J_SAIDAPET_N",
        "zone_id": "CHN-TNAG",
        "road_type": "ARTERIAL",
        "road_length_km": 3.1,
        "baseline_travel_time_min": 8.5,
        "max_operational_water_depth_cm": 95.0,
    },
    # Kotturpuram & Sardar Patel Road
    {
        "road_id": "CHN_BRG_KOTTURPURAM",
        "road_name": "Kotturpuram Adyar River Bridge",
        "start_node": "J_KOTTUR",
        "end_node": "CHN-ADY",
        "zone_id": "CHN-ADY",
        "road_type": "BRIDGE",
        "road_length_km": 1.1,
        "baseline_travel_time_min": 4.5,
        "max_operational_water_depth_cm": 50.0,  # Submerged in 2015 floods
    },
    {
        "road_id": "CHN_RD_TURN_BULLS",
        "road_name": "Turnbulls Road (T. Nagar / Nandanam -> Kotturpuram)",
        "start_node": "J_SAIDAPET_N",
        "end_node": "J_KOTTUR",
        "zone_id": "CHN-TNAG",
        "road_type": "ARTERIAL",
        "road_length_km": 2.7,
        "baseline_travel_time_min": 7.5,
        "max_operational_water_depth_cm": 75.0,
    },
    {
        "road_id": "CHN_RD_SARDAR_PATEL",
        "road_name": "Sardar Patel Road (Guindy -> Madhya Kailash)",
        "start_node": "CHN-GUIN",
        "end_node": "J_MADHYA_KAILASH",
        "zone_id": "CHN-ADY",
        "road_type": "ARTERIAL",
        "road_length_km": 4.5,
        "baseline_travel_time_min": 10.0,
        "max_operational_water_depth_cm": 95.0,  # Higher elevation Raj Bhavan corridor
    },
    {
        "road_id": "CHN_RD_MK_ADYAR",
        "road_name": "Madhya Kailash -> Adyar Gandhi Nagar Link",
        "start_node": "J_MADHYA_KAILASH",
        "end_node": "CHN-ADY",
        "zone_id": "CHN-ADY",
        "road_type": "LINK",
        "road_length_km": 1.3,
        "baseline_travel_time_min": 4.0,
        "max_operational_water_depth_cm": 85.0,
    },
    {
        "road_id": "CHN_RD_TARAMANI_LINK",
        "road_name": "Taramani Link Road (Madhya Kailash -> Velachery)",
        "start_node": "J_MADHYA_KAILASH",
        "end_node": "CHN-VEL",
        "zone_id": "CHN-VEL",
        "road_type": "ARTERIAL",
        "road_length_km": 4.8,
        "baseline_travel_time_min": 11.5,
        "max_operational_water_depth_cm": 75.0,
    },
    {
        "road_id": "CHN_SUB_VELACHERY_MRTS",
        "road_name": "Velachery MRTS Underpass / Bypass Link",
        "start_node": "CHN-VEL",
        "end_node": "CHN-ADY",
        "zone_id": "CHN-VEL",
        "road_type": "SUBWAY",
        "road_length_km": 5.1,
        "baseline_travel_time_min": 13.0,
        "max_operational_water_depth_cm": 40.0,
    },
    # Mylapore & Coastal Bridges
    {
        "road_id": "CHN_BRG_THIRUVIKA",
        "road_name": "Thiru Vi Ka Bridge (Adyar Estuary -> Mylapore/Santhome)",
        "start_node": "CHN-ADY",
        "end_node": "CHN-MYL",
        "zone_id": "CHN-MYL",
        "road_type": "BRIDGE",
        "road_length_km": 3.4,
        "baseline_travel_time_min": 8.5,
        "max_operational_water_depth_cm": 110.0,  # High-clearance estuarine bridge
    },
    {
        "road_id": "CHN_RD_MYL_HUB",
        "road_name": "Luz Church Road / Cutcherry Rd (Mylapore Hub)",
        "start_node": "N_MYLAPORE",
        "end_node": "CHN-MYL",
        "zone_id": "CHN-MYL",
        "road_type": "LINK",
        "road_length_km": 0.9,
        "baseline_travel_time_min": 3.0,
        "max_operational_water_depth_cm": 80.0,
    },
    {
        "road_id": "CHN_RD_MYL_TNAG",
        "road_name": "TTK Road / Eldams Road (Mylapore -> T. Nagar)",
        "start_node": "CHN-MYL",
        "end_node": "CHN-TNAG",
        "zone_id": "CHN-MYL",
        "road_type": "ARTERIAL",
        "road_length_km": 4.1,
        "baseline_travel_time_min": 10.5,
        "max_operational_water_depth_cm": 85.0,
    },
    {
        "road_id": "CHN_RD_MYL_KOTTUR",
        "road_name": "Mandaveli -> Kotturpuram Canal Corridor",
        "start_node": "CHN-MYL",
        "end_node": "J_KOTTUR",
        "zone_id": "CHN-MYL",
        "road_type": "ARTERIAL",
        "road_length_km": 3.0,
        "baseline_travel_time_min": 8.0,
        "max_operational_water_depth_cm": 60.0,
    },
)


def compute_chennai_edge_state(
    spec: Dict[str, Any],
    water_depth_cm: float,
    forced_closed: bool = False,
) -> ChennaiRoadEdge:
    """Compute flood-adjusted accessibility and travel time for a Chennai road/bridge."""
    max_depth = float(spec["max_operational_water_depth_cm"])
    base_time = float(spec["baseline_travel_time_min"])
    depth = max(0.0, float(water_depth_cm))

    if forced_closed or depth >= max_depth:
        accessibility = "INACCESSIBLE"
        disruption = "CLOSED"
        travel_time = float("inf")
    elif depth >= 0.60 * max_depth:
        accessibility = "CAUTION"
        disruption = "WATERLOGGED"
        ratio = depth / max_depth
        travel_time = round(base_time * (1.0 + 1.15 * ratio), 2)
    else:
        accessibility = "OPEN"
        disruption = "NORMAL"
        ratio = depth / max_depth
        travel_time = round(base_time * (1.0 + 0.20 * ratio), 2)

    return ChennaiRoadEdge(
        road_id=spec["road_id"],
        road_name=spec["road_name"],
        start_node=spec["start_node"],
        end_node=spec["end_node"],
        zone_id=spec["zone_id"],
        road_type=spec["road_type"],
        road_length_km=float(spec["road_length_km"]),
        baseline_travel_time_min=base_time,
        max_operational_water_depth_cm=max_depth,
        current_water_depth_cm=round(depth, 1),
        accessibility_status=accessibility,
        disruption_status=disruption,
        current_travel_time_min=travel_time,
        forced_closed=forced_closed,
    )


def build_chennai_road_graph(
    zone_depths_cm: Dict[str, float],
    closed_roads: Optional[List[str]] = None,
    road_depth_overrides_cm: Optional[Dict[str, float]] = None,
) -> Tuple[nx.Graph, List[ChennaiRoadEdge]]:
    """Build the NetworkX weighted graph for Chennai with live flood state."""
    closed_set = set(closed_roads or [])
    overrides = road_depth_overrides_cm or {}

    g = nx.Graph()
    for node_id, (lat, lon, label) in CHENNAI_NODE_COORDS.items():
        g.add_node(node_id, lat=lat, lon=lon, label=label)

    edges: List[ChennaiRoadEdge] = []
    for spec in CHENNAI_ROAD_TOPOLOGY:
        rid = spec["road_id"]
        zid = spec["zone_id"]
        depth = float(overrides.get(rid, zone_depths_cm.get(zid, 10.0)))
        edge = compute_chennai_edge_state(spec, depth, forced_closed=(rid in closed_set))
        edges.append(edge)
        if edge.accessibility_status != "INACCESSIBLE":
            g.add_edge(
                edge.start_node,
                edge.end_node,
                road_id=edge.road_id,
                road_name=edge.road_name,
                road_type=edge.road_type,
                weight=edge.current_travel_time_min,
                baseline_weight=edge.baseline_travel_time_min,
            )

    return g, edges


def compute_chennai_depot_routes(
    zone_depths_cm: Dict[str, float],
    closed_roads: Optional[List[str]] = None,
    road_depth_overrides_cm: Optional[Dict[str, float]] = None,
) -> Dict[str, Any]:
    """Compute shortest flood-aware Dijkstra routes from all 3 Chennai depots to all 6 zones."""
    g_active, edges = build_chennai_road_graph(
        zone_depths_cm=zone_depths_cm,
        closed_roads=closed_roads,
        road_depth_overrides_cm=road_depth_overrides_cm,
    )
    # Also build baseline (dry) graph to detect rerouting deltas
    g_dry, _ = build_chennai_road_graph(
        zone_depths_cm={z: 5.0 for z in CHENNAI_ZONE_IDS},
        closed_roads=[],
    )

    travel_times: Dict[Tuple[str, str], float] = {}
    accessible: Dict[Tuple[str, str], bool] = {}
    route_details: List[Dict[str, Any]] = []

    for depot_id, depot in CHENNAI_DEPOTS.items():
        src = depot["node_id"]
        for zid in CHENNAI_ZONE_IDS:
            dry_path: List[str] = []
            dry_time = 999.0
            try:
                dry_path = nx.shortest_path(g_dry, source=src, target=zid, weight="weight")
                dry_time = float(nx.shortest_path_length(g_dry, source=src, target=zid, weight="weight"))
            except nx.NetworkXNoPath:
                pass

            dry_roads = [g_dry[u][v]["road_id"] for u, v in zip(dry_path, dry_path[1:])]
            dry_route_live_minutes = None
            if dry_path and all(g_active.has_edge(u, v) for u, v in zip(dry_path, dry_path[1:])):
                dry_route_live_minutes = round(sum(g_active[u][v]["weight"] for u, v in zip(dry_path, dry_path[1:])), 2)
            try:
                path = nx.shortest_path(g_active, source=src, target=zid, weight="weight")
                tt = float(nx.shortest_path_length(g_active, source=src, target=zid, weight="weight"))
                road_ids = [
                    str(g_active[path[i]][path[i + 1]]["road_id"])
                    for i in range(len(path) - 1)
                ]
                rerouted = path != dry_path
                travel_times[(depot_id, zid)] = round(tt, 2)
                accessible[(depot_id, zid)] = True
                route_details.append(
                    {
                        "depot_id": depot_id,
                        "depot_name": depot["name"],
                        "zone_id": zid,
                        "accessible": True,
                        "travel_time_min": round(tt, 2),
                        "baseline_dry_time_min": round(dry_time, 2) if dry_path else None,
                        "dry_road_ids": dry_roads,
                        "dry_route_live_minutes": dry_route_live_minutes,
                        "delay_min": round(max(0.0, tt - dry_time), 2),
                        "rerouted": rerouted,
                        "node_path": path,
                        "road_ids": road_ids,
                    }
                )
            except nx.NetworkXNoPath:
                travel_times[(depot_id, zid)] = 999.0
                accessible[(depot_id, zid)] = False
                route_details.append(
                    {
                        "depot_id": depot_id,
                        "depot_name": depot["name"],
                        "zone_id": zid,
                        "accessible": False,
                        "travel_time_min": None,
                        "baseline_dry_time_min": round(dry_time, 2) if dry_path else None,
                        "dry_road_ids": dry_roads,
                        "dry_route_live_minutes": dry_route_live_minutes,
                        "delay_min": None,
                        "rerouted": False,
                        "node_path": [],
                        "road_ids": [],
                    }
                )

    return {
        "edges": [asdict(e) for e in edges],
        "nodes": [
            {"node_id": nid, "lat": lat, "lon": lon, "label": label}
            for nid, (lat, lon, label) in CHENNAI_NODE_COORDS.items()
        ],
        "travel_times": travel_times,
        "accessible": accessible,
        "routes": route_details,
    }
