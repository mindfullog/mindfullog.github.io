import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validate, newPage, pageId } from '../src/records.js';
import { favouriteId, planFavouriteToggle } from '../src/favourites.js';

const H1 = '0000000001000-0000-dev1';
const H2 = '0000000002000-0000-dev1';
const H3 = '0000000003000-0000-dev1';
const AT = '2026-12-12T10:00:00.000Z';

const favourite = (hlc, overrides = {}) => ({ id: favouriteId('page:ideas'), type: 'favourite', hlc, base: null, deleted: false, data: { pageId: 'page:ideas', at: AT }, ...overrides });

test('a favourite record is validated', () => {
    assert.equal(favouriteId('page:reading/books'), 'favourite:page:reading/books');
    assert.doesNotThrow(() => validate(favourite(H1)));
    assert.doesNotThrow(() => validate(favourite(H2, { deleted: true, data: {} })));
    assert.throws(() => validate(favourite(H1, { data: { at: AT } })), /favourite.pageId/);
    assert.throws(() => validate(favourite(H1, { data: { pageId: 'page:ideas' } })), /favourite.at/);
});

test('starring a page with no page record writes the page and the favourite together', () => {
    let n = 0;
    const tick = () => `000000000${++n}000-0000-dev1`;
    const plan = planFavouriteToggle({ title: 'Ideas', page: undefined, favourite: undefined, at: AT }, tick);
    assert.deepEqual(plan.map(record => record.type), ['page', 'favourite']);
    assert.equal(plan[0].id, pageId('Ideas'));
    assert.deepEqual(plan[1].data, { pageId: 'page:ideas', at: AT });
    plan.forEach(validate);
});

test('starring an existing page writes only the favourite and leaves the page alone', () => {
    const page = newPage({ title: 'ideas', kind: 'named', createdAt: AT }, H1);
    const plan = planFavouriteToggle({ title: 'ideas', page, favourite: undefined, at: AT }, () => H2);
    assert.deepEqual(plan.map(record => record.type), ['favourite']);
    assert.equal(plan[0].hlc, H2);
});

test('unstarring writes a tombstone and re-starring revives the same id', () => {
    const page = newPage({ title: 'ideas', kind: 'named', createdAt: AT }, H1);
    const [tombstone] = planFavouriteToggle({ title: 'ideas', page, favourite: favourite(H1), at: AT }, () => H2);
    assert.deepEqual(tombstone, { ...favourite(H1), hlc: H2, base: H1, deleted: true, data: {} });
    validate(tombstone);
    const [revived] = planFavouriteToggle({ title: 'ideas', page, favourite: tombstone, at: AT }, () => H3);
    assert.equal(revived.id, favourite(H1).id);
    assert.equal(revived.deleted, false);
    assert.equal(revived.base, H2);
    assert.deepEqual(revived.data, { pageId: 'page:ideas', at: AT });
});

test('starring a page whose record is a tombstone revives the page too', () => {
    const dead = { ...newPage({ title: 'ideas', kind: 'named', createdAt: AT }, H1), deleted: true, data: {} };
    const plan = planFavouriteToggle({ title: 'ideas', page: dead, favourite: undefined, at: AT }, () => H2);
    assert.deepEqual(plan.map(record => [record.type, record.deleted]), [['page', false], ['favourite', false]]);
    assert.equal(plan[0].base, H1);
});
