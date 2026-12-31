import {
  Faction,
  InboxMessage,
  PressReaction,
  SegmentResult,
  ShowCalendarEntry,
  Wrestler,
} from './types';

export function generatePressReactions(
  show: ShowCalendarEntry,
  overallRating: number,
  segments: SegmentResult[],
  roster: Wrestler[],
  factions: Faction[] | undefined,
  rng: () => number = Math.random
): PressReaction[] {
  const reactions: PressReaction[] = [];
  const matches = segments.filter((s) => s.type === 'match');
  const topSeg = [...(matches.length > 0 ? matches : segments)].sort((a, b) => b.rating - a.rating)[0];
  const worstSeg = [...segments].sort((a, b) => a.rating - b.rating)[0];
  const titleChangeSeg = segments.find((s) => s.titleChanged);
  const cheapFinishSeg = matches.find((s) => s.finish === 'dq' || s.finish === 'countout');
  const staleSeg = matches.find((s) => s.notes.some((n) => /stale/i.test(n)));
  const blowoffSeg = matches.find((s) => s.notes.some((n) => /blowoff/i.test(n)));
  const injurySeg = segments.find((s) => s.injuries.length > 0);
  const pick = <T,>(arr: T[]): T => arr[Math.floor(rng() * arr.length)];

  // 1. Lead Press Verdict
  if (overallRating >= 4.25) {
    reactions.push({
      id: `pr_${show.week}_press_1`,
      source: 'Ringside Ledger',
      role: 'press',
      sentiment: 'hype',
      text: pick([
        `"${show.name}" delivered an unforgettable ${overallRating.toFixed(2)}★ card — booker of the year conversation starts tonight.`,
        `Wall-to-wall classic in ${show.city}. ${show.name} hit ${overallRating.toFixed(2)}★ and felt like a must-see destination event.`,
      ]),
    });
  } else if (overallRating >= 3.5) {
    reactions.push({
      id: `pr_${show.week}_press_1`,
      source: 'Ringside Ledger',
      role: 'press',
      sentiment: 'positive',
      text: pick([
        `Strong ${overallRating.toFixed(2)}★ outing for ${show.name}. The pacing stayed crisp and kept ${show.city} engaged throughout.`,
        `Consistent weekly booking from start to finish (${overallRating.toFixed(2)}★). Storyline threads are building cleanly.`,
      ]),
    });
  } else if (overallRating >= 2.75) {
    reactions.push({
      id: `pr_${show.week}_press_1`,
      source: 'Ringside Ledger',
      role: 'press',
      sentiment: 'mixed',
      text: `A serviceable ${overallRating.toFixed(2)}★ episode of ${show.name}, though fans in ${show.city} clearly wanted a bigger spark.`,
    });
  } else {
    reactions.push({
      id: `pr_${show.week}_press_1`,
      source: 'Ringside Ledger',
      role: 'press',
      sentiment: 'critical',
      text: `Rough night in ${show.city}. ${show.name} sagged to ${overallRating.toFixed(2)}★ — the booking needs fresh matchups fast.`,
    });
  }

  // 2. Match of the Night / Standout Fan Take
  if (topSeg) {
    const names = topSeg.participantIds
      .map((id) => roster.find((w) => w.id === id)?.name)
      .filter(Boolean)
      .slice(0, 2)
      .join(' & ');
    reactions.push({
      id: `pr_${show.week}_fan_top`,
      source: '@CanvasMarks',
      role: 'fan',
      sentiment: topSeg.rating >= 4.0 ? 'hype' : 'positive',
      text: pick([
        `${names || topSeg.title} completely stole the night! ${topSeg.rating.toFixed(2)}★ and the arena popped out of its shoes.`,
        `Rewatching "${topSeg.title}" immediately. Give those competitors even more time on the next big card (${topSeg.rating.toFixed(2)}★).`,
      ]),
    });
  }

  // 3. Title Change or Blowoff payoff
  if (titleChangeSeg) {
    reactions.push({
      id: `pr_${show.week}_insider_title`,
      source: 'MatSide Wire',
      role: 'insider',
      sentiment: 'hype',
      text: `New gold crowned on ${show.name}! Backstage officials are buzzing over how loudly ${show.city} exploded for the finish.`,
    });
  } else if (blowoffSeg) {
    reactions.push({
      id: `pr_${show.week}_insider_blow`,
      source: 'MatSide Wire',
      role: 'insider',
      sentiment: 'hype',
      text: `Patient slow-build paid off in spades. "${blowoffSeg.title}" hit peak heat and justified holding off the direct clash.`,
    });
  }

  // 4. Stale rematch or cheap finish critique
  if (staleSeg) {
    reactions.push({
      id: `pr_${show.week}_fan_stale`,
      source: '@TurnbuckleTalk',
      role: 'fan',
      sentiment: 'critical',
      text: `Feel like we just saw "${staleSeg.title}" on TV recently. Save rematches for the big shows so they still feel special!`,
    });
  } else if (cheapFinishSeg) {
    reactions.push({
      id: `pr_${show.week}_fan_dq`,
      source: '@TurnbuckleTalk',
      role: 'fan',
      sentiment: 'mixed',
      text: `Cheap ${cheapFinishSeg.finish.toUpperCase()} finish on "${cheapFinishSeg.title}" kept the feud alive, though the live crowd groaned a bit.`,
    });
  } else if (worstSeg && worstSeg.rating <= 2.75 && worstSeg.segmentId !== topSeg?.segmentId) {
    reactions.push({
      id: `pr_${show.week}_fan_low`,
      source: '@TurnbuckleTalk',
      role: 'fan',
      sentiment: 'mixed',
      text: `"${worstSeg.title}" cooled the room a little (${worstSeg.rating.toFixed(2)}★). Might be a bathroom-break slot next week.`,
    });
  }

  // 5. Faction synergy or injury insider buzz
  if (injurySeg && injurySeg.injuries[0]) {
    reactions.push({
      id: `pr_${show.week}_med`,
      source: 'Backstage Pulse',
      role: 'insider',
      sentiment: 'critical',
      text: `Sources confirm ${injurySeg.injuries[0].wrestlerName} was helped to the trainer's room after "${injurySeg.title}" (${injurySeg.injuries[0].weeks}w estimate).`,
    });
  } else if (factions && factions.some((f) => f.active && f.memberIds.filter((id) => topSeg?.participantIds.includes(id)).length >= 2)) {
    const unit = factions.find((f) => f.active && f.memberIds.filter((id) => topSeg?.participantIds.includes(id)).length >= 2)!;
    reactions.push({
      id: `pr_${show.week}_fac`,
      source: 'Backstage Pulse',
      role: 'insider',
      sentiment: 'positive',
      text: `${unit.name}${unit.managerName ? ` with ${unit.managerName}` : ''} looked like money out there — unit chemistry is clearly clicking.`,
    });
  }

  return reactions.slice(0, 5);
}

export function generateBackstageDrama(
  week: number,
  roster: Wrestler[],
  factions: Faction[] | undefined,
  appearedIds: Set<string>,
  existingInbox: InboxMessage[],
  rng: () => number = Math.random
): InboxMessage[] {
  const created: InboxMessage[] = [];
  const nextWeek = week + 1;
  const hasRecentForWrestler = (wid: string) =>
    existingInbox.some((m) => !m.resolved && m.relatedWrestlerId === wid && m.category === 'talent');

  // 1. Hot-streak wrestler demands a push / raise
  const hotStar = roster.find(
    (w) => !w.injury && w.winStreak >= 3 && w.push !== 'main_event' && !hasRecentForWrestler(w.id)
  );
  if (hotStar && rng() < 0.65) {
    created.push({
      id: `drama_push_${week}_${hotStar.id}`,
      week: nextWeek,
      sender: hotStar.name,
      role: 'Backstage Request',
      subject: `Push Request: ${hotStar.name} Is On Fire`,
      body: `I've racked up ${hotStar.winStreak} straight wins and the crowds are waking up for me. Move me up the card or sweeten the pot while the momentum is real.`,
      category: 'talent',
      read: false,
      resolved: false,
      relatedWrestlerId: hotStar.id,
      decisionOptions: [
        { id: 'grant_push', label: 'Elevate Push Tier', effectHint: 'Push +1 · +14 morale · +3 pop' },
        { id: 'bonus_pay', label: 'Issue $25k Bonus', effectHint: '-$25k · +12 morale' },
        { id: 'hold_steady', label: 'Stay Patient', effectHint: '-6 morale · keeps card slots open' },
      ],
    });
    return created; // max 1 major drama per week keeps Inbox readable
  }

  // 2. Unhappy talent complaining about morale / booking
  const unhappy = roster.find(
    (w) => !w.injury && !w.resting && w.morale <= 70 && !hasRecentForWrestler(w.id)
  );
  if (unhappy && rng() < 0.7) {
    created.push({
      id: `drama_morale_${week}_${unhappy.id}`,
      week: nextWeek,
      sender: unhappy.name,
      role: 'Locker Room Tension',
      subject: `Creative Frustration: ${unhappy.name}`,
      body: `I don't feel like creative has a clear direction for me right now. Give me a featured spot or a night off to clear my head before morale drags the locker room down.`,
      category: 'talent',
      read: false,
      resolved: false,
      relatedWrestlerId: unhappy.id,
      decisionOptions: [
        { id: 'promise_spotlight', label: 'Promise Spotlight', effectHint: '+12 morale · +4 momentum' },
        { id: 'grant_rest', label: 'Give Paid Week Off', effectHint: 'Resting on · +10 morale' },
        { id: 'firm', label: 'Pull Rank', effectHint: '-8 morale · firm authority' },
      ],
    });
    return created;
  }

  // 3. Faction ego friction (if a stable has 2+ members)
  const bigFaction = (factions ?? []).find((f) => f.active && f.memberIds.length >= 3);
  if (bigFaction && week >= 2 && rng() < 0.35) {
    const member = roster.find(
      (w) => bigFaction.memberIds.includes(w.id) && w.id !== bigFaction.leaderId && !hasRecentForWrestler(w.id)
    );
    if (member) {
      created.push({
        id: `drama_fac_${week}_${bigFaction.id}`,
        week: nextWeek,
        sender: bigFaction.managerName || 'Road Agent',
        role: `${bigFaction.name} Update`,
        subject: `Ego Clash Inside ${bigFaction.name}`,
        body: `${member.name} questioned the pecking order behind closed doors during tonight's show. How do you want management to handle the friction inside ${bigFaction.name}?`,
        category: 'talent',
        read: false,
        resolved: false,
        relatedWrestlerId: member.id,
        decisionOptions: [
          { id: 'faction_summit', label: 'Team Summit (-$10k)', effectHint: '+6 chem · +8 morale' },
          { id: 'tease_split', label: 'Play It Into TV', effectHint: '+10 momentum · sparks buzz' },
          { id: 'ignore_friction', label: 'Let Them Sort It', effectHint: '-5 morale' },
        ],
      });
      return created;
    }
  }

  // 4. Benched healthy talent wants ring time
  const benched = roster.find(
    (w) => !w.injury && !w.resting && !appearedIds.has(w.id) && w.popularity >= 65 && !hasRecentForWrestler(w.id)
  );
  if (benched && week >= 2 && rng() < 0.32) {
    created.push({
      id: `drama_bench_${week}_${benched.id}`,
      week: nextWeek,
      sender: benched.name,
      role: 'Talent Check-In',
      subject: `Left Off the Card: ${benched.name}`,
      body: `Sitting backstage watching a full broadcast isn't doing my momentum any favors. Any chance of locking me into next week's show?`,
      category: 'talent',
      read: false,
      resolved: false,
      relatedWrestlerId: benched.id,
      decisionOptions: [
        { id: 'reassure', label: 'Guarantee Next Week', effectHint: '+10 morale' },
        { id: 'firm', label: 'Earn Your Spot', effectHint: '-6 morale' },
      ],
    });
  }

  return created;
}
