import { test } from 'node:test';
import assert from 'node:assert/strict';
import { routinesOn, checkId } from '../src/views.js';
import { validate } from '../src/records.js';

const HLC = '0000000001000-0000-test';
const page = (title, deleted = false) => ({ id: `page:${title}`, type: 'page', hlc: HLC, base: null, deleted, data: deleted ? {} : { title, kind: 'journal', createdAt: `${title}T09:00:00` } });
const block = (id, title, text, deleted = false) => ({ id, type: 'block', hlc: HLC, base: null, deleted, data: deleted ? {} : { pageId: `page:${title}`, parentId: null, order: 'n', text, createdAt: `${title}T09:00:00` } });
const check = (blockId, date, deleted = false) => ({ id: checkId(blockId, date), type: 'routine-check', hlc: HLC, base: null, deleted, data: deleted ? {} : { blockId, date } });

test('routinesOn lists started routines by time with their check for the day', () => {
    const pages = [page('2026-12-08'), page('2026-12-09'), page('2026-12-01', true)];
    const blocks = [
        block('walk', '2026-12-08', 'o every day 07:00 walk'),
        block('tea', '2026-12-08', 'o every day 06:30 tea'),
        block('later', '2026-12-09', 'o every day 05:00 started today'),
        block('rent', '2026-12-08', 'o every month 14 rent'),
        block('task', '2026-12-08', '. every day 08:00 not an event'),
        block('gone', '2026-12-01', 'o every day 09:00 deleted page'),
        block('dead', '2026-12-08', '', true),
    ];
    const checks = [check('walk', '2026-12-08'), check('tea', '2026-12-08', true)];
    assert.deepEqual(routinesOn(blocks, pages, checks, '2026-12-08'), [
        { id: 'tea', time: '06:30', title: 'tea', checked: false },
        { id: 'walk', time: '07:00', title: 'walk', checked: true },
    ]);
    assert.deepEqual(routinesOn(blocks, pages, checks, '2026-12-09').map(item => [item.id, item.checked]), [['later', false], ['tea', false], ['walk', false]]);
});

test('a routine check is a valid record only with a block id and a day', () => {
    assert.ok(validate(check('walk', '2026-12-09')));
    assert.throws(() => validate({ ...check('walk', '2026-12-09'), data: { blockId: 'walk', date: '2026-12' } }));
    assert.throws(() => validate({ ...check('walk', '2026-12-09'), data: { date: '2026-12-09' } }));
    assert.throws(() => validate({ ...check('walk', '2026-12-09'), data: { blockId: 'walk', date: '2026-13-45' } }));
});
