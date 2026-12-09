import { DEPARTMENT_IDS } from '../../../src/lib/departments/departments';
import { UNIT_IDS } from '../../../src/lib/types';
import {
  cleanItems,
  DEPARTMENTS,
  handleParseItems,
  MAX_TEXT_LENGTH,
  SYSTEM_PROMPT,
  UNITS,
} from './parse-items-core';

const milk = { name: 'חלב', quantity: 2, unit: 'unit', department: 'dairy' } as const;

describe('parse-items core', () => {
  it('uses the same unit and department ids as the app', () => {
    expect([...UNITS]).toEqual([...UNIT_IDS]);
    expect([...DEPARTMENTS]).toEqual([...DEPARTMENT_IDS]);
  });

  it('tells the model every unit and department', () => {
    for (const id of [...UNITS, ...DEPARTMENTS]) expect(SYSTEM_PROMPT).toContain(id);
  });

  it.each([
    ['no body', null],
    ['no text', {}],
    ['blank text', { text: '   ' }],
    ['a number', { text: 3 }],
    ['very long text', { text: 'א'.repeat(MAX_TEXT_LENGTH + 1) }],
  ])('rejects %s without calling the model', async (_, body) => {
    const callModel = vi.fn();
    expect(await handleParseItems(body, callModel)).toEqual({
      status: 400,
      body: { error: 'invalid_request' },
    });
    expect(callModel).not.toHaveBeenCalled();
  });

  it('passes the trimmed text and returns clean items', async () => {
    const callModel = vi.fn().mockResolvedValue({ items: [milk] });
    const result = await handleParseItems({ text: '  שני חלב ' }, callModel);
    expect(callModel).toHaveBeenCalledWith('שני חלב');
    expect(result).toEqual({ status: 200, body: { items: [milk] } });
  });

  it('reports a model failure as 502', async () => {
    const callModel = vi.fn().mockRejectedValue(new Error('overloaded'));
    expect((await handleParseItems({ text: 'חלב' }, callModel)).status).toBe(502);
  });

  it.each([
    ['null (no parsed output)', null],
    ['a wrong shape', { products: [] }],
    ['an unknown unit', { items: [{ ...milk, unit: 'cup' }] }],
    ['an unknown department', { items: [{ ...milk, department: 'toys' }] }],
  ])('rejects %s from the model', async (_, output) => {
    const result = await handleParseItems({ text: 'חלב' }, vi.fn().mockResolvedValue(output));
    expect(result).toEqual({ status: 502, body: { error: 'invalid_model_output' } });
  });

  it('cleans what the model returned', () => {
    expect(
      cleanItems({
        items: [
          { ...milk, name: '  חלב   3% ' },
          { ...milk, name: '' },
          { ...milk, quantity: 0 },
          { ...milk, quantity: 5000 },
          { ...milk, quantity: Number.NaN },
          { ...milk, quantity: 1.333333 },
        ],
      }),
    ).toEqual([
      { ...milk, name: 'חלב 3%' },
      { ...milk, quantity: 1.33 },
    ]);
  });
});
