import { PlayerData } from './player';

export interface ShopItemDef {
  id: string;
  name: string;
  description: string;
  cost: number;
  type: 'ship' | 'flag' | 'pirate' | 'consumable' | 'upgrade';
  /** For ship items: the ship ID added to ownedShips on purchase */
  shipId?: string;
  /** For flag items: the flag ID added to ownedFlags on purchase */
  flagId?: string;
  /** For upgrade items: the encounter base steps this sets */
  upgradeBase?: number;
  available?: (player: PlayerData) => boolean;
  owned: (player: PlayerData) => boolean;
  applyPurchase: (player: PlayerData) => PlayerData;
}
