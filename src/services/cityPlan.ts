export interface PlanSnapshot {
  city_id: 'varuna' | 'chennai';
  context_id: string;
  recommendations: Array<{
    status: 'proposed' | 'accepted' | 'rejected';
    assignment: {
      assignment_id: string;
      depot_id: string;
      zone_id: string;
      resource_id: string;
      quantity: number;
      road_ids: string[];
      travel_minutes: number;
    };
  }>;
}

export interface ReplanEvent {
  trigger: string;
  invalidated_assignment_ids: string[];
  rerouted_assignment_ids: string[];
  removed_assignment_ids: string[];
  added_assignment_ids: string[];
  resized_assignment_ids: string[];
}

export function snapshotOf({city_id, context_id, recommendations}: PlanSnapshot): PlanSnapshot {
  return {city_id, context_id, recommendations};
}
