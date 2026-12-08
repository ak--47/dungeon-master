import { describe, it, expect } from 'vitest';
import { collectProblems } from '../../lib/orchestrators/mixpanel-sender.js';

describe('collectProblems', () => {
	it('sums mixpanel-import errors (message -> count object)', () => {
		const problems = collectProblems({
			events: { success: 0, failed: 1000, errors: { 'Unauthorized: invalid token': 3, 'other': 1 } },
			users: { success: 10, failed: 0, errors: {} },
			groups: []
		});
		expect(problems).toHaveLength(1);
		expect(problems[0].label).toBe('events');
		expect(problems[0].failed).toBe(1000);
		expect(problems[0].errorCount).toBe(4);
	});

	it('reports nothing for a clean import', () => {
		expect(collectProblems({ events: { success: 5, failed: 0, errors: {} }, groups: [] })).toEqual([]);
	});
});
