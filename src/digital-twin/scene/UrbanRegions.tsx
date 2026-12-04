import React from 'react';
import { SettlementClusters } from '../../components/twin/SettlementClusters';
import { InspectedEntity } from '../../components/twin/twinTypes';

interface UrbanRegionsProps {
  visible?: boolean;
  showLabels?: boolean;
  floodStageOffsetY: number;
  onSelectEntity: (entity: InspectedEntity) => void;
}

/**
 * Renders the 3 distinct urban regions (West Urban Z3, Central Urban Z4, East-Coastal Urban Z5)
 * alongside the 10 Varuna rural settlements using GPU-instanced low-poly buildings.
 */
export const UrbanRegions: React.FC<UrbanRegionsProps> = ({
  visible = true,
  showLabels = true,
  floodStageOffsetY,
  onSelectEntity
}) => {
  return (
    <SettlementClusters
      visible={visible}
      showLabels={showLabels}
      floodStageOffsetY={floodStageOffsetY}
      onSelectEntity={onSelectEntity}
    />
  );
};
