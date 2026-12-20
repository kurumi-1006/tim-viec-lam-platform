import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ApplyForJobDto } from './hiring.dto';

describe('ApplyForJobDto text normalization', () => {
  it('normalizes a supplied desired work location and bounds its length', async () => {
    const dto = plainToInstance(ApplyForJobDto, {
      coverLetter: 'A short application letter.',
      desiredLocation: '  Hà Nội  ',
    });
    expect(dto.desiredLocation).toBe('Hà Nội');
    await expect(validate(dto)).resolves.toHaveLength(0);

    const tooLong = plainToInstance(ApplyForJobDto, {
      coverLetter: 'A short application letter.',
      desiredLocation: 'x'.repeat(161),
    });
    await expect(validate(tooLong)).resolves.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ property: 'desiredLocation' }),
      ]),
    );
  });

  it('requires a desired work location with at least two trimmed characters', async () => {
    for (const desiredLocation of [undefined, null, '  ']) {
      const dto = plainToInstance(ApplyForJobDto, {
        coverLetter: 'A sufficiently long application letter.',
        desiredLocation,
      });
      await expect(validate(dto)).resolves.toEqual(
        expect.arrayContaining([
          expect.objectContaining({ property: 'desiredLocation' }),
        ]),
      );
    }
  });

  it('rejects an omitted, null, or whitespace-only cover letter', async () => {
    for (const payload of [
      {},
      { coverLetter: null },
      { coverLetter: ' '.repeat(10) },
    ]) {
      const dto = plainToInstance(ApplyForJobDto, payload);

      expect(dto.coverLetter).toBe(
        payload.coverLetter === undefined ? undefined : '',
      );
      await expect(validate(dto)).resolves.toEqual(
        expect.arrayContaining([
          expect.objectContaining({ property: 'coverLetter' }),
        ]),
      );
    }
  });

  it('rejects text shorter than 10 characters after trimming', async () => {
    const dto = plainToInstance(ApplyForJobDto, {
      coverLetter: '   123456789   ',
    });

    expect(dto.coverLetter).toBe('123456789');
    await expect(validate(dto)).resolves.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ property: 'coverLetter' }),
      ]),
    );
  });

  it('applies the maximum length after trimming, matching persistence', async () => {
    const dto = plainToInstance(ApplyForJobDto, {
      coverLetter: `  ${'x'.repeat(5000)}  `,
      desiredLocation: 'Hà Nội',
    });

    expect(dto.coverLetter).toBe('x'.repeat(5000));
    await expect(validate(dto)).resolves.toHaveLength(0);
  });

  it('rejects normalized cover letters longer than 5000 characters', async () => {
    const dto = plainToInstance(ApplyForJobDto, {
      coverLetter: `  ${'x'.repeat(5001)}  `,
    });

    expect(await validate(dto)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ property: 'coverLetter' }),
      ]),
    );
  });
});
