import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import {
  CreateJobDto,
  JobSearchDto,
  SaveSearchDto,
  UpdateJobDto,
} from '../dto/marketplace.dto';

describe('CreateJobDto description length', () => {
  it('accepts descriptions up to 8000 characters', async () => {
    const dto = Object.assign(new CreateJobDto(), {
      title: 'Frontend Engineer',
      description: 'a'.repeat(8000),
      type: 'FIXED',
    });

    const errors = await validate(dto);

    expect(errors.some((error) => error.property === 'description')).toBe(
      false,
    );
  });

  it('rejects descriptions longer than 8000 characters', async () => {
    const dto = Object.assign(new CreateJobDto(), {
      title: 'Frontend Engineer',
      description: 'a'.repeat(8001),
      type: 'FIXED',
    });

    const errors = await validate(dto);

    expect(errors.some((error) => error.property === 'description')).toBe(true);
  });
});

describe('employment experience filter DTO', () => {
  it('accepts an integer month requirement within the supported range', async () => {
    const dto = plainToInstance(CreateJobDto, {
      title: 'Backend Developer',
      description: 'Build APIs and maintain production services.',
      type: 'FIXED',
      minExperienceMonths: '72',
    });

    expect(dto.minExperienceMonths).toBe(72);
    await expect(validate(dto)).resolves.toHaveLength(0);
  });

  it.each(['1.5', '-1', '721'])(
    'rejects an invalid month requirement: %s',
    async (value) => {
      const dto = plainToInstance(CreateJobDto, {
        title: 'Backend Developer',
        description: 'Build APIs and maintain production services.',
        type: 'FIXED',
        minExperienceMonths: value,
      });

      await expect(validate(dto)).resolves.toEqual(
        expect.arrayContaining([
          expect.objectContaining({ property: 'minExperienceMonths' }),
        ]),
      );
    },
  );
});

describe('job response filter DTO', () => {
  it('accepts only the supported badge levels', async () => {
    for (const responseBadge of ['ANY', 'FREQUENT', 'OUTSTANDING']) {
      const dto = plainToInstance(JobSearchDto, {
        category: 'EMPLOYMENT',
        responseBadge,
      });
      await expect(validate(dto)).resolves.toHaveLength(0);
    }
    const invalid = plainToInstance(JobSearchDto, {
      category: 'EMPLOYMENT',
      responseBadge: 'UNVERIFIED',
    });
    await expect(validate(invalid)).resolves.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ property: 'responseBadge' }),
      ]),
    );
  });
});

describe('job title and description normalization', () => {
  it('rejects whitespace-only required text after trimming', async () => {
    const dto = plainToInstance(CreateJobDto, {
      title: '     ',
      description: ' '.repeat(30),
      type: 'FIXED',
    });

    expect(dto.title).toBe('');
    expect(dto.description).toBe('');
    await expect(validate(dto)).resolves.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ property: 'title' }),
        expect.objectContaining({ property: 'description' }),
      ]),
    );
  });

  it('validates normalized create and partial-update values', async () => {
    const create = plainToInstance(CreateJobDto, {
      title: '  Frontend Engineer  ',
      description: `  ${'Build accessible product workflows. '.repeat(2)}  `,
      type: 'FIXED',
    });
    expect(create.title).toBe('Frontend Engineer');
    expect(create.description).toBe(
      'Build accessible product workflows. Build accessible product workflows.',
    );
    await expect(validate(create)).resolves.toHaveLength(0);

    const update = plainToInstance(UpdateJobDto, { title: '     ' });
    expect(update.title).toBe('');
    await expect(validate(update)).resolves.toEqual(
      expect.arrayContaining([expect.objectContaining({ property: 'title' })]),
    );
  });
});

describe('SaveSearchDto industry normalization', () => {
  it('trims a valid industry filter and enforces its maximum length', async () => {
    const valid = plainToInstance(SaveSearchDto, {
      name: 'Engineering',
      industry: '  Software  ',
    });
    expect(valid.industry).toBe('Software');
    await expect(validate(valid)).resolves.toHaveLength(0);

    const invalid = plainToInstance(SaveSearchDto, {
      name: 'Engineering',
      industry: 'x'.repeat(121),
    });
    await expect(validate(invalid)).resolves.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ property: 'industry' }),
      ]),
    );
  });
});
