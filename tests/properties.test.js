import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseProperties, setProperty } from '../src/properties.js';

test('parseProperties reads trimmed key and value pairs in order', () => {
    assert.deepEqual(parseProperties('type:: quantified\ngoal::   2000  ').properties, [
        { key: 'type', value: 'quantified' },
        { key: 'goal', value: '2000' },
    ]);
});

test('a property may have an empty value', () => {
    assert.deepEqual(parseProperties('phone::\nemail:: ').properties, [{ key: 'phone', value: '' }, { key: 'email', value: '' }]);
});

test('a line without ":: " is not a property and is returned as the rest', () => {
    const { properties, rest } = parseProperties('type:: boolean\nplain text\nnot:a property\nkey::stuck\n:: no key');
    assert.deepEqual(properties, [{ key: 'type', value: 'boolean' }]);
    assert.equal(rest, 'plain text\nnot:a property\nkey::stuck\n:: no key');
});

test('a value keeps its own colons', () => {
    assert.deepEqual(parseProperties('maps:: https://x.test/a:: b').properties, [{ key: 'maps', value: 'https://x.test/a:: b' }]);
});

test('text with no properties has none and is all rest', () => {
    assert.deepEqual(parseProperties('just a note'), { properties: [], rest: 'just a note' });
    assert.deepEqual(parseProperties(''), { properties: [], rest: '' });
});

test('setProperty replaces the value of an existing key and leaves other lines alone', () => {
    assert.equal(setProperty('type:: quantified\ngoal:: 2000\nnotes', 'goal', '2500'), 'type:: quantified\ngoal:: 2500\nnotes');
});

test('setProperty adds a missing key as a new last line', () => {
    assert.equal(setProperty('type:: boolean', 'goal', '1'), 'type:: boolean\ngoal:: 1');
    assert.equal(setProperty('', 'goal', '1'), 'goal:: 1');
});

test('setProperty with an empty value writes a blank property that reads back', () => {
    const text = setProperty('phone:: 555', 'phone', '');
    assert.equal(text, 'phone::');
    assert.deepEqual(parseProperties(text).properties, [{ key: 'phone', value: '' }]);
});
