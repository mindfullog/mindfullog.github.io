import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readRecurrence, nextOccurrence, occurrences } from '../src/recurrence.js';
import { effectiveDate, recurrenceOf } from '../src/dates.js';
import { withDate } from '../src/signifiers.js';
import { recurPlan } from '../src/migrate.js';

const rule = rest => readRecurrence(rest)?.rule ?? null;

test('readRecurrence reads every form of the grammar and the spaces after it', () => {
    assert.deepEqual(readRecurrence('every 2w weekly review'), { rule: { unit: 'w', n: 2 }, end: 9 });
    assert.deepEqual(rule('every 3d water'), { unit: 'd', n: 3 });
    assert.deepEqual(rule('every day 7:00 walk'), { unit: 'day', time: '07:00' });
    assert.deepEqual(rule('every month 14 rent'), { unit: 'month', day: 14 });
    assert.deepEqual(rule('every year 03-14 anniversary'), { unit: 'year', month: 3, day: 14 });
    assert.deepEqual(rule('every year 02-29'), { unit: 'year', month: 2, day: 29 });
});

test('readRecurrence rejects bad forms and text that only starts like a rule', () => {
    for (const rest of ['every 0d x', 'every month 32 x', 'every month 0', 'every year 13-01', 'every year 04-31', 'every day 24:00', 'every 2x', 'everyday 07:00', 'every 2wk', 'x every 1d']) {
        assert.equal(readRecurrence(rest), null, rest);
    }
});

test('nextOccurrence for every form, with month ends and leap days', () => {
    assert.equal(nextOccurrence({ unit: 'w', n: 1 }, '2026-12-09'), '2026-12-16');
    assert.equal(nextOccurrence({ unit: 'd', n: 3 }, '2026-12-30'), '2027-01-02');
    assert.equal(nextOccurrence({ unit: 'day', time: '07:00' }, '2026-12-31'), '2027-01-01');
    assert.equal(nextOccurrence({ unit: 'month', day: 14 }, '2026-12-09'), '2026-12-14');
    assert.equal(nextOccurrence({ unit: 'month', day: 14 }, '2026-12-14'), '2027-01-14');
    assert.equal(nextOccurrence({ unit: 'month', day: 31 }, '2027-01-31'), '2027-02-28');
    assert.equal(nextOccurrence({ unit: 'month', day: 31 }, '2027-04-01'), '2027-04-30');
    assert.equal(nextOccurrence({ unit: 'year', month: 3, day: 14 }, '2026-12-09'), '2027-03-14');
    assert.equal(nextOccurrence({ unit: 'year', month: 2, day: 29 }, '2027-03-01'), '2028-02-29');
    assert.equal(nextOccurrence({ unit: 'year', month: 2, day: 29 }, '2026-03-01'), '2027-02-28');
});

test('occurrences expands a rule over a range, from its anchor on', () => {
    assert.deepEqual(occurrences({ unit: 'month', day: 14 }, '2026-12-09', '2026-12-01', '2027-02-28'), ['2026-12-14', '2027-01-14', '2027-02-14']);
    assert.deepEqual(occurrences({ unit: 'month', day: 14 }, '2026-12-20', '2026-12-01', '2027-01-31'), ['2027-01-14']);
    assert.deepEqual(occurrences({ unit: 'day', time: '07:00' }, '2026-12-09', '2026-12-07', '2026-12-11'), ['2026-12-09', '2026-12-10', '2026-12-11']);
    assert.deepEqual(occurrences({ unit: 'w', n: 2 }, '2026-12-01', '2026-12-10', '2027-01-10'), ['2026-12-15', '2026-12-29']);
    assert.deepEqual(occurrences({ unit: 'd', n: 3 }, '2010-01-01', '2026-12-09', '2026-12-15'), ['2026-12-09', '2026-12-12', '2026-12-15']);
    assert.deepEqual(occurrences({ unit: 'year', month: 3, day: 14 }, '2026-12-09', '2026-01-01', '2028-12-31'), ['2027-03-14', '2028-03-14']);
});

const block = (text, extra = {}) => ({ id: 'b', data: { text, createdAt: '2026-12-09T10:00:00', pageId: 'page:2026-12-09', parentId: null, order: 'n', ...extra } });
const REF = new Date(2026, 11, 9, 10);

test('the date of a recurring block is read after `every …`, which is never a date', () => {
    assert.equal(effectiveDate(block('. every 1w weekly review'), REF), null);
    assert.equal(effectiveDate(block('o every month 14 rent'), REF), null);
    assert.equal(effectiveDate(block('. every 1w 2026-12-18 review'), REF).date, '2026-12-18');
    const found = effectiveDate(block('. every 1w 2026-12-18 review'), REF);
    assert.equal('. every 1w 2026-12-18 review'.slice(found.start, found.end), '2026-12-18');
    assert.equal(withDate('. every 1w review', '2026-12-16'), '. every 1w 2026-12-16 review');
    assert.equal(withDate('. every 1w', '2026-12-16'), '. every 1w 2026-12-16 ');
    assert.equal(withDate('o every day 07:00', '2026-12-16'), 'o every day 07:00 2026-12-16 ');
    assert.equal(withDate('. ', '2026-12-16'), '. 2026-12-16 ');
});

test('recurrenceOf anchors on the block date, or the day it was written', () => {
    assert.deepEqual(recurrenceOf(block('o every day 07:00 walk'), REF), { rule: { unit: 'day', time: '07:00' }, anchor: '2026-12-09', time: '07:00' });
    assert.equal(recurrenceOf(block('. every 1w 2026-12-18 review'), REF).anchor, '2026-12-18');
    assert.equal(recurrenceOf(block('every 1d a note'), REF), null);
    assert.equal(recurrenceOf(block('. weekly review'), REF), null);
});

let n = 0;
const tick = () => `00000000${String(++n).padStart(5, '0')}-0000-test`;

test('recurPlan adds the next occurrence after the completed one, with its open sub-tasks open', () => {
    const outline = [
        block('x every 1w weekly review'),
        { id: 'c1', data: { text: '. inbox zero', parentId: 'b', order: 'n', pageId: 'page:2026-12-09' } },
        { id: 'c2', data: { text: 'x plan week', parentId: 'b', order: 't', pageId: 'page:2026-12-09' } },
        { id: 'c3', data: { text: '- notes', parentId: 'b', order: 'w', pageId: 'page:2026-12-09' } },
        { id: 'c4', data: { text: '. review goals', parentId: 'c3', order: 'n', pageId: 'page:2026-12-09' } },
        { id: 'next', data: { text: 'after', parentId: null, order: 't', pageId: 'page:2026-12-09' } },
    ];
    const changes = recurPlan(outline, outline[0], { tick, now: REF });
    const made = changes.map(([before, after]) => (assert.equal(before, null), after));
    assert.deepEqual(made.map(r => r.data.text), ['. every 1w 2026-12-16 weekly review', '. inbox zero', '. review goals']);
    assert.equal(made[0].data.parentId, null);
    assert.ok(made[0].data.order > 'n' && made[0].data.order < 't');
    assert.deepEqual(made.slice(1).map(r => r.data.parentId), [made[0].id, made[0].id]);
    assert.notEqual(made[1].data.order, made[2].data.order);
});

test('recurPlan replaces the old date and keeps its time; a block that does not recur gives nothing', () => {
    const dated = block('* x every month 14 2026-12-14 09:30 pay rent');
    assert.equal(recurPlan([dated], dated, { tick, now: REF })[0][1].data.text, '* . every month 14 2027-01-14 09:30 pay rent');
    const plain = block('x weekly review');
    assert.deepEqual(recurPlan([plain], plain, { tick, now: REF }), []);
});

test('recurPlan dates an undated task from the day it is completed, and copies keep a corrected date', () => {
    const old = block('x every 1w review', { createdAt: '2026-11-01T10:00:00' });
    const child = { id: 'c', data: { text: '. fri form', parentId: 'b', order: 'n', pageId: 'page:2026-12-09', dateOverride: '2026-12-11' } };
    const made = recurPlan([old, child], old, { tick, now: REF }).map(([, after]) => after);
    assert.equal(made[0].data.text, '. every 1w 2026-12-16 review');
    assert.equal(made[1].data.dateOverride, '2026-12-11');
    assert.equal('dateOverride' in made[0].data, false);
});
