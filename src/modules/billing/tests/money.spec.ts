import { hourlyCharge, roundMoney } from '../money';

describe('billing money arithmetic', () => {
  it('rounds currency values to two decimals without common binary drift', () => {
    expect(roundMoney(0.1 + 0.2)).toBe(0.3);
  });

  it('rounds an hourly time entry before recording it in the ledger', () => {
    expect(hourlyCharge(80, 20)).toBe(26.67);
    expect(hourlyCharge(80, 60)).toBe(80);
  });
});
