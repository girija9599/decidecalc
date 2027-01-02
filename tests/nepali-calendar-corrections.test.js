const test = require('node:test');
const assert = require('node:assert/strict');
const NepaliDate = require('../assets/js/nepali-date-converter.umd.js');

const cases = [
  { bs: [2062, 1, 1], ad: [2005, 5, 15] }, // 1 Jestha
  { bs: [2082, 3, 1], ad: [2025, 7, 17] }, // 1 Shrawan
  { bs: [2084, 2, 1], ad: [2027, 6, 15] }, // 1 Ashadh (Asar)
  { bs: [2090, 11, 30], ad: [2034, 4, 13] }, // 30 Chaitra
];

for (const { bs, ad } of cases) {
  test(`${bs[0]}/${bs[1] + 1}/${bs[2]} BS corresponds to ${ad.join('-')} AD in both directions`, () => {
    const convertedAD = new NepaliDate(...bs).getAD();
    assert.deepEqual([convertedAD.year, convertedAD.month + 1, convertedAD.date], ad);

    const convertedBS = new NepaliDate(new Date(ad[0], ad[1] - 1, ad[2])).getBS();
    assert.deepEqual([convertedBS.year, convertedBS.month, convertedBS.date], bs);
  });
}
