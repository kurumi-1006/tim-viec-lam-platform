import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CounterOfferDto, CreateProposalDto } from '../dto/proposals.dto';

describe('CreateProposalDto business constraints', () => {
  function makeDto(coverLetter: string, bidAmount: number) {
    return Object.assign(new CreateProposalDto(), { coverLetter, bidAmount });
  }

  it('requires at least 30 characters in a proposal cover letter', async () => {
    const errors = await validate(makeDto('x'.repeat(29), 1));
    expect(errors.map((error) => error.property)).toContain('coverLetter');
  });

  it('accepts the cover-letter minimum and maximum boundaries', async () => {
    for (const coverLetter of ['x'.repeat(30), 'x'.repeat(5000)]) {
      expect(await validate(makeDto(coverLetter, 1))).toHaveLength(0);
    }
  });

  it('rejects a cover letter longer than 5000 characters', async () => {
    const errors = await validate(makeDto('x'.repeat(5001), 1));
    expect(errors.map((error) => error.property)).toContain('coverLetter');
  });

  it('accepts bid amounts at the USD boundaries with up to two decimals', async () => {
    for (const bidAmount of [1, 1_000_000, 100.25]) {
      expect(await validate(makeDto('x'.repeat(30), bidAmount))).toHaveLength(
        0,
      );
    }
  });

  it.each([0.99, 1_000_000.01, 1.001])(
    'rejects invalid bid amount %s',
    async (bidAmount) => {
      const errors = await validate(makeDto('x'.repeat(30), bidAmount));
      expect(errors.map((error) => error.property)).toContain('bidAmount');
    },
  );
});

describe('proposal text normalization', () => {
  it('rejects a whitespace-only proposal letter after trimming', async () => {
    const dto = plainToInstance(CreateProposalDto, {
      coverLetter: ' '.repeat(30),
      bidAmount: 10,
    });

    expect(dto.coverLetter).toBe('');
    await expect(validate(dto)).resolves.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ property: 'coverLetter' }),
      ]),
    );
  });

  it('accepts proposal text at its minimum after trimming', async () => {
    const dto = plainToInstance(CreateProposalDto, {
      coverLetter: `  ${'x'.repeat(30)}  `,
      bidAmount: 10,
    });

    expect(dto.coverLetter).toBe('x'.repeat(30));
    await expect(validate(dto)).resolves.toHaveLength(0);
  });

  it('rejects a whitespace-only counter-offer message and normalizes valid text', async () => {
    const invalid = plainToInstance(CounterOfferDto, {
      amount: 10,
      message: ' '.repeat(10),
    });
    expect(invalid.message).toBe('');
    await expect(validate(invalid)).resolves.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ property: 'message' }),
      ]),
    );

    const valid = plainToInstance(CounterOfferDto, {
      amount: 10,
      message: '  Proposed a smaller scope.  ',
    });
    expect(valid.message).toBe('Proposed a smaller scope.');
    await expect(validate(valid)).resolves.toHaveLength(0);
  });
});
