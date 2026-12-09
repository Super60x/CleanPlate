import { describe, expect, it } from 'vitest';
import type { MealReaction } from '../shared/types';
import {
  analyzeSymptomPatterns,
  groupReactionsByDate,
} from '../src/utils/patternInsights';

describe('patternInsights — symptom pattern analysis and by-date grouping', () => {
  it('test_detects_recurring_dairy_bloated_pattern', () => {
    const reactions: MealReaction[] = [
      {
        id: 'r1',
        dishName: 'Creamy Chicken Alfredo',
        restaurantName: 'Trattoria Verde',
        symptom: 'bloated',
        createdAt: '2026-12-09T12:00:00.000Z',
      },
      {
        id: 'r2',
        dishName: 'Burrata & Cheese Flatbread',
        restaurantName: 'Osteria Luna',
        symptom: 'bloated',
        createdAt: '2026-12-08T19:30:00.000Z',
      },
    ];

    const insights = analyzeSymptomPatterns(reactions);
    expect(insights).toHaveLength(1);
    expect(insights[0].symptom).toBe('bloated');
    expect(insights[0].count).toBe(2);
    expect(insights[0].severity).toBe('caution');
    expect(insights[0].headline).toContain('Bloated');
    expect(insights[0].headline).toContain('creamy/dairy');
    expect(insights[0].headline).toContain('2×');
    expect(insights[0].advice.toLowerCase()).toContain('dairy');
  });

  it('test_detects_itchy_trigger_warning', () => {
    const reactions: MealReaction[] = [
      {
        id: 'r1',
        dishName: 'Pad Thai',
        restaurantName: 'Siam Street',
        symptom: 'itchy',
        createdAt: '2026-12-09T18:00:00.000Z',
      },
    ];

    const insights = analyzeSymptomPatterns(reactions);
    expect(insights).toHaveLength(1);
    expect(insights[0].symptom).toBe('itchy');
    expect(insights[0].count).toBe(1);
    expect(insights[0].severity).toBe('avoid');
    expect(insights[0].headline).toBe('You felt Itchy after Pad Thai');
    expect(insights[0].advice).toContain('flag');
  });

  it('test_detects_positive_felt_great_pattern', () => {
    const reactions: MealReaction[] = [
      {
        id: 'r1',
        dishName: 'Herb-Roasted Salmon',
        restaurantName: 'Harbor Kitchen',
        symptom: 'felt_great',
        createdAt: '2026-12-09T19:00:00.000Z',
      },
      {
        id: 'r2',
        dishName: 'Double Cheeseburger',
        restaurantName: 'Oak & Grill',
        symptom: 'fatigue',
        createdAt: '2026-12-08T13:00:00.000Z',
      },
    ];

    const insights = analyzeSymptomPatterns(reactions);
    expect(insights).toHaveLength(2);
    // Negative patterns sort before positive patterns
    expect(insights[0].severity).not.toBe('positive');
    expect(insights[1].severity).toBe('positive');
    expect(insights[1].symptom).toBe('felt_great');
    expect(insights[1].headline).toContain('You felt Great after Herb-Roasted Salmon');
    expect(insights[1].advice).toBe('Boosted in future Top Picks.');
  });

  it('test_groups_reactions_by_date_descending', () => {
    const now = new Date(2026, 11, 9, 15, 0, 0); // Dec 9, 2026 local
    const todayEarly = new Date(2026, 11, 9, 9, 30, 0).toISOString();
    const todayLate = new Date(2026, 11, 9, 13, 15, 0).toISOString();
    const yesterday = new Date(2026, 11, 8, 19, 0, 0).toISOString();
    const older = new Date(2026, 11, 4, 20, 0, 0).toISOString();

    const reactions: MealReaction[] = [
      {
        id: 'old',
        dishName: 'Spicy Ramen',
        restaurantName: 'Noodle Bar',
        symptom: 'bloated',
        createdAt: older,
      },
      {
        id: 't1',
        dishName: 'Greek Yogurt Bowl',
        restaurantName: 'Morning Cafe',
        symptom: 'felt_great',
        createdAt: todayEarly,
      },
      {
        id: 'y1',
        dishName: 'Caesar Salad',
        restaurantName: 'Bistro',
        symptom: 'bloated',
        createdAt: yesterday,
      },
      {
        id: 't2',
        dishName: 'Herb-Roasted Salmon',
        restaurantName: 'Harbor Kitchen',
        symptom: 'felt_great',
        createdAt: todayLate,
      },
    ];

    const groups = groupReactionsByDate(reactions, now);
    expect(groups).toHaveLength(3);
    expect(groups.map((g) => g.dateKey)).toEqual([
      '2026-12-09',
      '2026-12-08',
      '2026-12-04',
    ]);
    expect(groups[0].label).toBe('Today');
    expect(groups[0].items.map((i) => i.id)).toEqual(['t2', 't1']);
    expect(groups[1].label).toBe('Yesterday');
    expect(groups[1].items.map((i) => i.id)).toEqual(['y1']);
    expect(groups[2].label).toContain('Dec 4');
    expect(groups[2].items.map((i) => i.id)).toEqual(['old']);
  });
});
