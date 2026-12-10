import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateCode, parseCode } from '../src/pairing-code.js';

test('a generated code is four hyphenated groups of four Crockford characters and parses to itself', () => {
    const code = generateCode();
    assert.match(code, /^[0-9A-HJKMNP-TV-Z]{4}(-[0-9A-HJKMNP-TV-Z]{4}){3}$/);
    assert.equal(parseCode(code), code);
});

test('codes are random', () => {
    assert.notEqual(generateCode(), generateCode());
});

test('parsing ignores case, hyphens and spaces and maps lookalike letters', () => {
    assert.equal(parseCode('01ab-cdef-ghjk-mnpq'), '01AB-CDEF-GHJK-MNPQ');
    assert.equal(parseCode('oiab cdef ghjk mnpq'), '01AB-CDEF-GHJK-MNPQ');
    assert.equal(parseCode('0Lab-cdef-ghjk-mnpq'), '01AB-CDEF-GHJK-MNPQ');
    assert.equal(parseCode(' 01abcdefghjkmnpq '), '01AB-CDEF-GHJK-MNPQ');
});

test('a code of the wrong length or with other characters is rejected', () => {
    assert.throws(() => parseCode('0123-4567-89AB-CDE'));
    assert.throws(() => parseCode('0123-4567-89AB-CDEFG'));
    assert.throws(() => parseCode('0123-4567-89AB-CDEU'));
    assert.throws(() => parseCode('0123-4567-89AB-CDE!'));
    assert.throws(() => parseCode(''));
});
