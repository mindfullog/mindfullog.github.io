import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseDate, effectiveDate, isDateValue, rangePhrase, rangeText, displayDate, journalDate, selectedJournalDate, fullDateTooltip, futureMonths } from '../src/dates.js';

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

const range = (text, options) => {
    const found = parseDate(text, REF, options);
    return found && { date: found.date, time: found.time, endDate: found.endDate, endTime: found.endTime, phrase: text.slice(found.start, found.end) };
};

test('a time range after a day gives an end time on that day', () => {
    const fri = { date: '2026-12-11', time: '14:30', endDate: null, endTime: '15:30' };
    assert.deepEqual(range('fri 14:30-15:30 dentist'), { ...fri, phrase: 'fri 14:30-15:30' });
    assert.deepEqual(range('fri 14:30–15:30 dentist'), { ...fri, phrase: 'fri 14:30–15:30' });
    assert.deepEqual(range('fri 14:30 - 15:30 dentist'), { ...fri, phrase: 'fri 14:30 - 15:30' });
    assert.deepEqual(range('fri 2pm to 3pm dentist'), { date: '2026-12-11', time: '14:00', endDate: null, endTime: '15:00', phrase: 'fri 2pm to 3pm' });
    assert.deepEqual(range('fri 2pm-3:30pm x'), { date: '2026-12-11', time: '14:00', endDate: null, endTime: '15:30', phrase: 'fri 2pm-3:30pm' });
    assert.deepEqual(range('2027 Mar 14 09:00-10:00 x'), { date: '2027-03-14', time: '09:00', endDate: null, endTime: '10:00', phrase: '2027 Mar 14 09:00-10:00' });
    assert.deepEqual(range('2026-12-11 14:30-15:30 x'), { ...fri, phrase: '2026-12-11 14:30-15:30' });
});

test('a time range alone on an event is a range with no date', () => {
    assert.deepEqual(range('14:30-15:30 call', { event: true }), { date: null, time: '14:30', endDate: null, endTime: '15:30', phrase: '14:30-15:30' });
});

test('a range that does not end after it starts is not a range, and the start is kept', () => {
    assert.deepEqual(range('fri 15:30-14:30 x'), { date: '2026-12-11', time: '15:30', endDate: null, endTime: null, phrase: 'fri 15:30' });
    assert.deepEqual(range('2027 Mar 16 - 2027 Mar 14 x'), { date: '2027-03-16', time: null, endDate: null, endTime: null, phrase: '2027 Mar 16' });
    assert.deepEqual(range('fri - call bob'), { date: '2026-12-11', time: null, endDate: null, endTime: null, phrase: 'fri' });
    assert.deepEqual(range('fri 14:30'), { date: '2026-12-11', time: '14:30', endDate: null, endTime: null, phrase: 'fri 14:30' });
});

test('a range of days gives an end day, with optional times', () => {
    assert.deepEqual(range('2027 Mar 14 - 2027 Mar 16 conference'), { date: '2027-03-14', time: null, endDate: '2027-03-16', endTime: null, phrase: '2027 Mar 14 - 2027 Mar 16' });
    assert.deepEqual(range('mar 14 to mar 16 trip'), { date: '2027-03-14', time: null, endDate: '2027-03-16', endTime: null, phrase: 'mar 14 to mar 16' });
    assert.deepEqual(range('2027-03-14 09:00 - 2027-03-16 17:00 x'), { date: '2027-03-14', time: '09:00', endDate: '2027-03-16', endTime: '17:00', phrase: '2027-03-14 09:00 - 2027-03-16 17:00' });
    assert.equal(range('2027 Mar - 2027 Apr x').endDate, null);
});

test('rangePhrase writes a range back in a form parseDate reads', () => {
    for (const value of [
        { date: '2026-12-11', time: '14:30', endDate: null, endTime: '15:30' },
        { date: '2027-03-14', time: null, endDate: '2027-03-16', endTime: null },
        { date: '2027-03-14', time: '09:00', endDate: '2027-03-16', endTime: '17:00' },
    ]) {
        const { phrase, ...back } = range(`${rangePhrase(value)} x`);
        assert.deepEqual(back, value);
    }
    assert.equal(rangePhrase({ date: '2026-12-11', time: '14:30', endDate: null, endTime: '15:30' }, '–'), '2026-12-11 14:30–15:30');
});

test('an override that moves the start past the end day drops the end', () => {
    const block = { data: { text: 'o 2027 Mar 14 - 2027 Mar 16 conf', dateOverride: '2027-03-20', createdAt: REF.toISOString() } };
    assert.deepEqual([effectiveDate(block).date, effectiveDate(block).endDate], ['2027-03-20', null]);
});

test('rangeText changes the start or end of a range in the text, and refuses an end before the start', () => {
    const at = REF.toISOString();
    assert.equal(rangeText('o fri 14:30-15:30 dentist', at, undefined, { endTime: '16:00' }), 'o 2026-12-11 14:30-16:00 dentist');
    assert.equal(rangeText('o fri 14:30 dentist', at, undefined, { endTime: '15:00' }), 'o 2026-12-11 14:30-15:00 dentist');
    assert.equal(rangeText('o fri 14:30-15:30 dentist', at, undefined, { endTime: '' }), 'o 2026-12-11 14:30 dentist');
    assert.equal(rangeText('o 2027 Mar 14 conf', at, undefined, { endDate: '2027-03-16' }), 'o 2027-03-14 - 2027-03-16 conf');
    assert.equal(rangeText('o 14:30 call', at, undefined, { endTime: '15:00' }), 'o 14:30-15:00 call');
    assert.equal(rangeText('o fri 14:30 dentist', at, '2026-12-12', { endTime: '15:00' }), 'o 2026-12-12 14:30-15:00 dentist');
    assert.equal(rangeText('o fri 14:30-15:30 dentist', at, undefined, { endTime: '14:00' }), null);
    assert.equal(rangeText('o 2027 Mar 14 conf', at, undefined, { endDate: '2027-03-10' }), null);
    assert.equal(rangeText('o fri 14:30 dentist', at, undefined, { endTime: '14:00' }), null);
});

test('a time running into a dash counts only when it starts a range', () => {
    assert.equal(parseDate('14:30-lunch', REF, { event: true }), null);
    assert.deepEqual(range('2027 Mar 14 10:00-lunch'), { date: '2027-03-14', time: null, endDate: null, endTime: null, phrase: '2027 Mar 14' });
});

test('through, until, till and ~ join a range too', () => {
    for (const join of ['through', 'until', 'till']) assert.deepEqual(range(`fri 2pm ${join} 3pm x`).endTime, '15:00');
    assert.equal(range('fri 14:30~15:30 x').endTime, '15:30');
});

test('an end time needs a start time', () => {
    assert.deepEqual(range('2027 Mar 14 - 2027 Mar 16 17:00 conf'), { date: '2027-03-14', time: null, endDate: '2027-03-16', endTime: null, phrase: '2027 Mar 14 - 2027 Mar 16 17:00' });
});

test('displayDate drops the year for the current year, includes it for other years, and leaves non-dates as-is', () => {
    const now2026 = new Date(2026, 11, 18);
    assert.equal(displayDate('2026-12-09', now2026), '9 Dec');
    assert.equal(displayDate('2026-12-25', now2026), '25 Dec');
    assert.equal(displayDate('2027-03-20', now2026), '20 Mar 2027');
    assert.equal(displayDate('2026-12', now2026), 'Dec');
    assert.equal(displayDate('2027-03', now2026), 'Mar 2027');
    assert.equal(displayDate('2027', now2026), '2027');
    assert.equal(displayDate('projects/home', now2026), 'projects/home');
    assert.equal(displayDate(null, now2026), null);
});

test('journalDate formats YYYY-MM-DD as `D Mon · Dow`, and selectedJournalDate includes short year', () => {
    assert.equal(journalDate('2026-12-17'), '17 Dec · Thu');
    assert.equal(journalDate('2026-01-04'), '4 Jan · Sun');
    assert.equal(journalDate('projects/home'), 'projects/home');
    assert.equal(selectedJournalDate('2026-12-17'), "17 Dec '26 Thu");
    assert.equal(selectedJournalDate('2027-03-20'), "20 Mar '27 Sat");
    assert.equal(selectedJournalDate('projects/home'), 'projects/home');
    assert.equal(fullDateTooltip('2026-12-17'), 'Thursday, 17 December 2026');
    assert.equal(fullDateTooltip('projects/home'), '');
});

test('futureMonths lists the months after the month of today, across the year end', () => {
    const months = futureMonths(new Date(2026, 11, 10), 3).map(month => month.value);
    assert.deepEqual(months, ['2027-01', '2027-02', '2027-03']);
});

test('extra spaces after the signifier do not hide the date', () => {
    const found = effectiveDate({ data: { text: '.  tomorrow 2pm call doctor', createdAt: '2026-12-10T09:00:00' } });
    assert.deepEqual([found.date, found.time, found.start, found.end], ['2026-12-11', '14:00', 3, 15]);
});
