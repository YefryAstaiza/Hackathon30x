import { describe, expect, it } from 'vitest';
import {
  GOAL_COPY,
  OWNER_ID,
  addParticipant,
  contribute,
  createGoal,
  displayName,
  goalProgress,
  normalizeTag,
} from './sharedGoal';

const goal = () => createGoal({ name: 'Viaje a Lisboa', targetCents: 150000 });

describe('sharedGoal', () => {
  it('creates a goal with the owner only and no contributions', () => {
    const g = goal();
    expect(g.participants).toEqual([{ id: OWNER_ID, label: 'Tú', contributedCents: 0 }]);
    expect(goalProgress(g)).toMatchObject({ totalCents: 0, percent: 0, remainingCents: 150000 });
  });

  it('normalizes and validates $belotags', () => {
    expect(normalizeTag('  $Ejemplo ')).toBe('$ejemplo');
    expect(normalizeTag('ejemplo')).toBe('$ejemplo');
    expect(normalizeTag('')).toBeNull();
    expect(normalizeTag('$')).toBeNull();
    expect(normalizeTag('$a b')).toBeNull();
    expect(normalizeTag('$' + 'x'.repeat(30))).toBeNull();
  });

  it('adds a participant, rejects duplicates, invalid tags and a full group', () => {
    const r = addParticipant(goal(), '$ejemplo');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.state.participants.map((p) => p.id)).toEqual([OWNER_ID, '$ejemplo']);
    const dup = addParticipant(r.state, '$EJEMPLO');
    expect(dup.ok).toBe(false);
    if (!dup.ok) expect(dup.message).toBe(GOAL_COPY.duplicate);
    const bad = addParticipant(goal(), '$a b');
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.message).toBe(GOAL_COPY.invalidTag);
    let s = goal();
    for (const t of ['$uno', '$dos', '$tres', '$cuatro']) {
      const x = addParticipant(s, t);
      expect(x.ok).toBe(true);
      if (x.ok) s = x.state;
    }
    const full = addParticipant(s, '$cinco');
    expect(full.ok).toBe(false);
    if (!full.ok) expect(full.message).toBe(GOAL_COPY.full);
  });

  it('contributes per participant and updates progress without mutating', () => {
    const g0 = goal();
    const a = addParticipant(g0, '$ejemplo');
    if (!a.ok) throw new Error('add');
    const c1 = contribute(a.state, OWNER_ID, 30000);
    if (!c1.ok) throw new Error('c1');
    const c2 = contribute(c1.state, '$ejemplo', 45000);
    if (!c2.ok) throw new Error('c2');
    expect(goalProgress(c2.state)).toMatchObject({ totalCents: 75000, percent: 50, remainingCents: 75000 });
    expect(c2.state.participants.map((p) => p.contributedCents)).toEqual([30000, 45000]);
    expect(g0.participants[0].contributedCents).toBe(0);
  });

  it('rejects zero, negative, invalid amounts and unknown participants', () => {
    for (const cents of [0, -1, Number.NaN, 2.5]) {
      const r = contribute(goal(), OWNER_ID, cents);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.message).toBe(GOAL_COPY.invalidAmount);
    }
    const u = contribute(goal(), '$nadie', 100);
    expect(u.ok).toBe(false);
  });

  it('does not allow contributing more than what is missing', () => {
    const r = contribute(goal(), OWNER_ID, 150001);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.message).toContain('Faltan');
    const exact = contribute(goal(), OWNER_ID, 150000);
    expect(exact.ok).toBe(true);
    if (exact.ok) expect(goalProgress(exact.state).percent).toBe(100);
  });

  it('handles a zero target without dividing by zero', () => {
    const g = createGoal({ name: 'x', targetCents: 0 });
    expect(goalProgress(g).percent).toBe(0);
  });

  it('falls back to a default goal name', () => {
    expect(displayName('  ')).toBe(GOAL_COPY.defaultName);
    expect(displayName(' Casa ')).toBe('Casa');
  });

  it('keeps copy free of forbidden words and declares the mockup', () => {
    const texts = Object.values(GOAL_COPY).join(' ').toLowerCase();
    for (const w of ['aprobado', 'válido', 'rendimiento', 'interés', 'tasa', 'probabilidad', 'garantiza']) {
      expect(texts).not.toContain(w);
    }
    expect(GOAL_COPY.mockNote).toBe('Mockup de la propuesta · datos de ejemplo');
    expect(GOAL_COPY.tagPlaceholder).toBe('$ejemplo');
  });
});
