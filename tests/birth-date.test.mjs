import test from 'node:test';
import assert from 'node:assert/strict';
import { birthDateToday, isValidBirthDate, formatBirthDate } from '../lib/birth-date.ts';

test('birth dates reject impossible dates, non-ISO inputs and future dates',()=>{
  for(const date of ['', '1984-2-29', '29/02/1984', '1984-02-30', '1984-04-31', '1900-02-29', '1984-00-15', '0000-01-01', '2026-12-02', '1984-05-17T00:00:00Z'])
    assert.equal(isValidBirthDate(date,'2026-12-01'),false,date);
  for(const date of ['1984-05-17','2000-02-29','2026-12-01']) assert.equal(isValidBirthDate(date,'2026-12-01'),true,date);
});
test('birth date display preserves the entered calendar day',()=>{
  assert.equal(formatBirthDate('1984-05-17'),'17/05/1984');
  assert.equal(formatBirthDate('2000-02-29'),'29/02/2000');
});
test('historical records without a birth date never receive an invented date',()=>{
  assert.equal(formatBirthDate(undefined),'Non renseignée');
  assert.equal(formatBirthDate(''),'Non renseignée');
});
test('maximum birth date follows the Paris calendar across midnight',()=>{
  assert.equal(birthDateToday(Date.parse('2026-11-30T23:30:00Z')),'2026-12-01');
});
