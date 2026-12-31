import { Alignment, Faction, GameState, ManagerStyle, SegmentResult, TeamKind } from './types';
import { clamp } from './rating';

export const MANAGER_STYLE_META: Record<ManagerStyle, { label: string; effect: string; promoBonus: number; heatBonus: number; matchBonus: number }> = {
  mouthpiece: {
    label: 'Mouthpiece',
    effect: '+4 promo score · +3 crowd heat',
    promoBonus: 4.0,
    heatBonus: 3,
    matchBonus: 0.8,
  },
  strategist: {
    label: 'Strategist',
    effect: '+2.5 match score · sharp counter booking',
    promoBonus: 1.5,
    heatBonus: 1,
    matchBonus: 2.5,
  },
  enforcer: {
    label: 'Enforcer',
    effect: '+4 crowd heat · intimidates rivals',
    promoBonus: 2.0,
    heatBonus: 4,
    matchBonus: 1.2,
  },
  executive: {
    label: 'Executive',
    effect: '+3 promo score · +1.5 match score',
    promoBonus: 3.0,
    heatBonus: 2,
    matchBonus: 1.5,
  },
};

export function getWrestlerFactions(factions: Faction[] | undefined, wrestlerId: string): Faction[] {
  if (!factions) return [];
  return factions.filter((f) => f.active && f.memberIds.includes(wrestlerId));
}

export function getSegmentFactionBonus(
  factions: Faction[] | undefined,
  participantIds: string[],
  isPromo: boolean
): {
  ratingBonus: number;
  heatBonus: number;
  notes: string[];
  activeLabels: string[];
  managerLabel: string | null;
} {
  if (!factions || factions.length === 0 || participantIds.length === 0) {
    return { ratingBonus: 0, heatBonus: 0, notes: [], activeLabels: [], managerLabel: null };
  }

  let ratingBonus = 0;
  let heatBonus = 0;
  const notes: string[] = [];
  const activeLabels: string[] = [];
  let managerLabel: string | null = null;

  const seenManagers = new Set<string>();
  for (const fac of factions) {
    if (!fac.active) continue;
    const present = fac.memberIds.filter((id) => participantIds.includes(id));
    if (present.length === 0) continue;

    // 2+ members teamed together unlocks unit synergy chemistry bonus
    if (present.length >= 2) {
      const chemBonus = fac.chemistry >= 80 ? 3.0 : fac.chemistry >= 65 ? 2.0 : fac.chemistry >= 50 ? 1.0 : 0;
      if (chemBonus > 0) {
        ratingBonus += chemBonus;
        heatBonus += fac.kind === 'tag_team' ? 3 : 4;
        const unitLabel = `${fac.name} (${fac.chemistry}% chem)`;
        notes.push(`${unitLabel} synergy bonus`);
        activeLabels.push(fac.name);
      }
    }

    // Manager presence gives bonus even in singles/promo segments
    if (fac.managerName && fac.managerStyle && !seenManagers.has(fac.managerName)) {
      seenManagers.add(fac.managerName);
      const styleMeta = MANAGER_STYLE_META[fac.managerStyle];
      ratingBonus += isPromo ? styleMeta.promoBonus : styleMeta.matchBonus;
      heatBonus += styleMeta.heatBonus;
      managerLabel = `${fac.managerName} (${styleMeta.label})`;
      notes.push(`Manager ${fac.managerName} ringside (${styleMeta.label})`);
    }
  }

  return {
    ratingBonus: clamp(Math.round(ratingBonus * 10) / 10, 0, 7),
    heatBonus: clamp(heatBonus, 0, 8),
    notes,
    activeLabels,
    managerLabel,
  };
}

export function updateFactionRecords(
  factions: Faction[] | undefined,
  segment: SegmentResult
): Faction[] {
  if (!factions || factions.length === 0 || segment.type !== 'match') return factions ?? [];

  return factions.map((fac) => {
    if (!fac.active) return fac;
    const membersInMatch = fac.memberIds.filter((id) => segment.participantIds.includes(id));
    if (membersInMatch.length < 2) return fac;

    const wonAll = membersInMatch.every((id) => segment.winnerIds.includes(id));
    const lostAll = membersInMatch.every((id) => !segment.winnerIds.includes(id));
    if (!wonAll && !lostAll) {
      // Inter-faction clash slightly hurts unity unless protected
      return { ...fac, chemistry: clamp(fac.chemistry - 2, 20, 100) };
    }

    return {
      ...fac,
      wins: wonAll ? fac.wins + 1 : fac.wins,
      losses: lostAll ? fac.losses + 1 : fac.losses,
      chemistry: clamp(fac.chemistry + (wonAll ? 2 : 1), 20, 100),
    };
  });
}

export interface CreateFactionInput {
  name: string;
  kind: TeamKind;
  alignment: Alignment;
  memberIds: string[];
  leaderId?: string | null;
  managerName?: string;
  managerStyle?: ManagerStyle;
  description?: string;
}

export function createFaction(
  state: GameState,
  input: CreateFactionInput
): { ok: boolean; message: string; state: GameState } {
  const name = input.name.trim();
  if (!name) return { ok: false, message: 'Enter a team or faction name.', state };
  const uniqueMembers = [...new Set(input.memberIds)];
  if (uniqueMembers.length < 2) {
    return { ok: false, message: 'Select at least 2 roster members.', state };
  }

  const newFac: Faction = {
    id: `fac_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    name,
    kind: input.kind,
    alignment: input.alignment,
    memberIds: uniqueMembers,
    leaderId: input.leaderId && uniqueMembers.includes(input.leaderId) ? input.leaderId : uniqueMembers[0],
    managerName: input.managerName?.trim() || undefined,
    managerStyle: input.managerName?.trim() ? input.managerStyle ?? 'mouthpiece' : undefined,
    chemistry: input.kind === 'tag_team' ? 62 : 58,
    wins: 0,
    losses: 0,
    active: true,
    formedWeek: state.week,
    description:
      input.description?.trim() ||
      (input.kind === 'tag_team'
        ? `Dedicated tag team looking to climb the ${state.promotion.shortName} ranks.`
        : `Newly forged faction aiming to control the main event picture.`),
  };

  return {
    ok: true,
    message: `Formed ${newFac.kind === 'tag_team' ? 'tag team' : 'faction'} "${newFac.name}".`,
    state: {
      ...state,
      factions: [newFac, ...(state.factions ?? [])],
      lastSavedAt: new Date().toISOString(),
    },
  };
}

export function updateFaction(
  state: GameState,
  factionId: string,
  changes: Partial<Pick<Faction, 'name' | 'alignment' | 'memberIds' | 'leaderId' | 'managerName' | 'managerStyle' | 'active' | 'description'>>
): GameState {
  const nextFactions = (state.factions ?? []).map((f) => {
    if (f.id !== factionId) return f;
    const memberIds = changes.memberIds ? [...new Set(changes.memberIds)] : f.memberIds;
    const nextManager = changes.managerName !== undefined ? changes.managerName.trim() || undefined : f.managerName;
    const nextStyle = nextManager ? changes.managerStyle ?? f.managerStyle ?? 'mouthpiece' : undefined;
    return {
      ...f,
      ...changes,
      memberIds,
      leaderId:
        changes.leaderId !== undefined
          ? changes.leaderId
          : f.leaderId && memberIds.includes(f.leaderId)
          ? f.leaderId
          : memberIds[0] ?? null,
      managerName: nextManager,
      managerStyle: nextStyle,
    };
  });
  return { ...state, factions: nextFactions, lastSavedAt: new Date().toISOString() };
}

export function deleteFaction(state: GameState, factionId: string): GameState {
  return {
    ...state,
    factions: (state.factions ?? []).filter((f) => f.id !== factionId),
    lastSavedAt: new Date().toISOString(),
  };
}
