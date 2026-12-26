import { JOB_MOVES, jobNumber, movesFor, type JobFacts } from '@garageos/shared';
import { describe, expect, it } from 'vitest';
import { formatMoment, fromLocalInput, toLocalInput } from '@/lib/format';

const job = (facts: Partial<JobFacts> = {}): JobFacts => ({
  status: 'received',
  approvalRequired: false,
  approved: false,
  openTasks: 0,
  ...facts,
});
const move = (facts: Partial<JobFacts>, to: string) =>
  movesFor(job(facts), 'owner', false).find((m) => m.to === to);

describe('job status rules', () => {
  it('never leaves a finished card', () => {
    expect(JOB_MOVES.filter((m) => m.from === 'delivered' || m.from === 'cancelled')).toEqual([]);
  });

  it('gives a mechanic only workshop moves, and only on their own job', () => {
    expect(movesFor(job(), 'mechanic', true).map((m) => m.to)).toEqual(['inspection']);
    expect(movesFor(job(), 'mechanic', false)).toEqual([]);
    expect(movesFor(job({ status: 'quality_check' }), 'mechanic', true)).toEqual([]);
    expect(movesFor(job({ status: 'ready' }), 'mechanic', true)).toEqual([]);
  });

  it('holds repair until a required approval is recorded', () => {
    expect(move({ status: 'inspection', approvalRequired: true }, 'in_progress')?.blocked).toMatch(
      /approval/,
    );
    const waiting = { status: 'awaiting_approval', approvalRequired: true } as const;
    expect(move(waiting, 'in_progress')?.blocked).toMatch(/not been recorded/);
    expect(move({ ...waiting, approved: true }, 'in_progress')?.blocked).toBeNull();
  });

  it('holds quality check and delivery readiness while tasks are open', () => {
    expect(move({ status: 'in_progress', openTasks: 1 }, 'quality_check')?.blocked).toMatch(/task/);
    expect(move({ status: 'quality_check', openTasks: 1 }, 'ready')?.blocked).toMatch(/task/);
    expect(move({ status: 'quality_check' }, 'ready')?.blocked).toBeNull();
  });
});

describe('job numbers and Indian time', () => {
  it('pads the number', () => {
    expect(jobNumber(1)).toBe('JOB-000001');
    expect(jobNumber(1234567)).toBe('JOB-1234567');
  });

  it('reads and writes the delivery field as Indian time', () => {
    const stored = fromLocalInput('2026-12-27T17:30')!;
    expect(stored).toBe('2026-12-27T12:00:00.000Z');
    expect(toLocalInput(stored)).toBe('2026-12-27T17:30');
    expect(formatMoment(stored)).toBe('27 Dec, 5:30 pm');
    expect(fromLocalInput('')).toBeNull();
  });
});
