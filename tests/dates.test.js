import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseDate, effectiveDate, isDateValue } from '../src/dates.js';

// Wednesday 2026-12-09, local time.
const REF = new Date(2026, 11, 9, 10, 0);
const read = (text, options) => {
    const found = parseDate(text, REF, options);
    return found && { date: found.date, precision: found.precision, time: found.time };
};

test('YYYY Mon DD, YYYY Mon, YYYY-MM and YYYY are a day, a month and a year', () => {
    assert.deepEqual(read('2027 Mar 14 renew passport'), { date: '2027-03-14', precision: 'day', time: null });
    assert.deepEqual(read('2027 March 14'), { date: '2027-03-14', precision: 'day', time: null });
    assert.deepEqual(read('2027 Mar renew passport'), { date: '2027-03', precision: 'month', time: null });
    assert.deepEqual(read('2027-03 renew passport'), { date: '2027-03', precision: 'month', time: null });
    assert.deepEqual(read('2027 renew passport'), { date: '2027', precision: 'year', time: null });
    assert.deepEqual(read('2027'), { date: '2027', precision: 'year', time: null });
});

test('the span of a phrase covers the date and not the text after it', () => {
    const found = parseDate('2027 Mar 14 renew', REF);
    assert.deepEqual([found.start, found.end], [0, 11]);
});

test('a custom date that is not a date, or is glued to more text, is not one', () => {
    assert.equal(parseDate('2027 Feb 30 x', REF)?.precision, 'month');
    assert.equal(parseDate('2027x', REF), null);
    assert.equal(parseDate('20271 x', REF), null);
});

test('+Nd and +Nw count from the reference date', () => {
    assert.deepEqual(read('+3d water plants'), { date: '2026-12-12', precision: 'day', time: null });
    assert.deepEqual(read('+2w review'), { date: '2026-12-23', precision: 'day', time: null });
    assert.deepEqual(read('+30d'), { date: '2027-01-08', precision: 'day', time: null });
    assert.equal(parseDate('+3 water', REF), null);
});

test('chrono reads weekdays forward, months, and words like tomorrow', () => {
    assert.deepEqual(read('fri dentist'), { date: '2026-12-11', precision: 'day', time: null });
    assert.deepEqual(read('mon dentist'), { date: '2026-12-14', precision: 'day', time: null });
    assert.deepEqual(read('tomorrow dentist'), { date: '2026-12-10', precision: 'day', time: null });
    assert.deepEqual(read('march planning'), { date: '2027-03', precision: 'month', time: null });
    assert.deepEqual(read('march 5th planning'), { date: '2027-03-05', precision: 'day', time: null });
});

test('a match counts only when it starts at the date position', () => {
    assert.equal(parseDate('buy milk tomorrow', REF), null);
    assert.equal(parseDate('call fri', REF), null);
    assert.equal(parseDate('plain note', REF), null);
    assert.equal(parseDate('', REF), null);
    assert.equal(parseDate('may I go', REF), null);
});

test('only the first line is read', () => {
    assert.equal(parseDate('plan\nfri', REF), null);
    assert.equal(parseDate('fri\nplan', REF).end, 3);
});

test('a time after the date is part of the phrase', () => {
    const found = parseDate('fri 14:30 dentist', REF);
    assert.deepEqual([found.date, found.time, found.start, found.end], ['2026-12-11', '14:30', 0, 9]);
    assert.equal(read('2027 Mar 14 9:05 renew').time, '09:05');
    assert.equal(read('+3d 07:00 walk').time, '07:00');
    assert.equal(read('fri 2pm dentist').time, '14:00');
});

test('a time that is not a time is left in the text', () => {
    const found = parseDate('2027 Mar 14 25:00 x', REF);
    assert.deepEqual([found.time, found.end], [null, 11]);
});

test('a time alone is no date, except straight after o', () => {
    assert.equal(parseDate('14:30 dentist', REF), null);
    assert.equal(parseDate('5pm call', REF), null);
    assert.deepEqual(read('14:30 dentist', { event: true }), { date: null, precision: null, time: '14:30' });
    assert.deepEqual(parseDate('14:30 dentist', REF, { event: true }).end, 5);
    assert.equal(parseDate('dentist 14:30', REF, { event: true }), null);
    assert.deepEqual(read('fri 14:30 dentist', { event: true }), { date: '2026-12-11', precision: 'day', time: '14:30' });
});

const block = (text, dateOverride) => ({ data: { text, ...(dateOverride === undefined ? {} : { dateOverride }) } });

test('effectiveDate reads the date after the signifier, with offsets into the whole text', () => {
    const found = effectiveDate(block('* . fri dentist'), REF);
    assert.deepEqual([found.date, found.start, found.end], ['2026-12-11', 4, 7]);
});

test('effectiveDate gives no date to a note, to a block without a phrase, or to text with the phrase later', () => {
    for (const text of ['fri dentist', '- fri dentist', '. buy milk', '. buy fri', '', '. ']) assert.equal(effectiveDate(block(text), REF), null, text);
});

test('an event may have a time and no date; other blocks need a date for a time', () => {
    assert.deepEqual(effectiveDate(block('o 14:30 dentist'), REF).time, '14:30');
    assert.equal(effectiveDate(block('o 14:30 dentist'), REF).date, null);
    assert.equal(effectiveDate(block('. 14:30 dentist'), REF), null);
});

test('dateOverride wins over the text: an ISO value replaces the date, false removes it', () => {
    const found = effectiveDate(block('o fri 14:30 dentist', '2027-01-04'), REF);
    assert.deepEqual([found.date, found.precision, found.time], ['2027-01-04', 'day', '14:30']);
    assert.equal(effectiveDate(block('o fri 14:30 dentist', '2027-01'), REF).precision, 'month');
    assert.equal(effectiveDate(block('o fri 14:30 dentist', '2027'), REF).precision, 'year');
    assert.equal(effectiveDate(block('o fri 14:30 dentist', false), REF), null);
});

test('effectiveDate resolves a relative phrase against the createdAt of the block, and against the fallback when it has none', () => {
    const written = new Date(2026, 11, 1, 9, 0).toISOString();
    const at = (text, createdAt) => effectiveDate({ data: { text, createdAt } }, REF)?.date;
    assert.equal(at('. fri x', written), '2026-12-04');
    assert.equal(at('. dec 5 x', written), '2026-12-05');
    assert.equal(at('. +3d x', written), '2026-12-04');
    assert.equal(at('. fri x', 'c'), '2026-12-11');
    assert.equal(at('. fri x', undefined), '2026-12-11');
});

test('a dateOverride that is not a real YYYY, YYYY-MM or YYYY-MM-DD date is ignored', () => {
    for (const bad of ['<img src=x onerror=alert(1)>', '2026-13-01', '2026-02-30', '2026-1-5', '2026-12-09T10:00', '20261209', 'fri', '', 2026, true, null, {}]) {
        assert.equal(effectiveDate(block('o fri dentist', bad), REF).date, '2026-12-11', String(bad));
    }
    assert.equal(effectiveDate(block('o fri dentist', '2028-02-29'), REF).date, '2028-02-29');
});

test('isDateValue accepts a real YYYY, YYYY-MM or YYYY-MM-DD and nothing else', () => {
    for (const good of ['2027', '2027-03', '2027-03-14', '2028-02-29']) assert.equal(isDateValue(good), true, good);
    for (const bad of ['', '27', '2027-3', '2027-13', '2027-02-29', '2027-03-14 ', 'march', null, undefined, 2027]) assert.equal(isDateValue(bad), false, String(bad));
});
