import { validate } from 'class-validator';
jest.mock(
  '@nestjs/swagger',
  () => ({
    ApiProperty: () => () => undefined,
    ApiPropertyOptional: () => () => undefined,
    PartialType: (base: new (...args: never[]) => object) =>
      class extends base {},
  }),
  { virtual: true },
);
import {
  CredentialDto,
  EducationDto,
  JobPreferencesDto,
  ProfileDto,
  WorkExperienceDto,
} from '../dto/profiles.dto';

describe('ProfileDto website validation', () => {
  it.each([
    'javascript:alert(1)',
    'data:text/html,unsafe',
    'https://user:pass@example.com',
  ])('rejects unsafe website value %s', async (website) => {
    const dto = Object.assign(new ProfileDto(), { website });
    const errors = await validate(dto);

    expect(errors.some((error) => error.property === 'website')).toBe(true);
  });

  it.each(['https://example.com', 'http://localhost:3000'])(
    'accepts an HTTP(S) website %s',
    async (website) => {
      const dto = Object.assign(new ProfileDto(), { website });
      const errors = await validate(dto);

      expect(errors.some((error) => error.property === 'website')).toBe(false);
    },
  );
});

describe('JobPreferencesDto', () => {
  it('accepts required role and location with optional preference data', async () => {
    const dto = Object.assign(new JobPreferencesDto(), {
      desiredPosition: 'Backend Developer',
      workLocation: 'Hà Nội',
      experience: '2_YEARS',
      salaryBand: '15_20M',
      employmentType: 'FULL_TIME',
      personalizedRecommendationsConsent: false,
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects unsupported preference enum values and missing required location', async () => {
    const dto = Object.assign(new JobPreferencesDto(), {
      desiredPosition: 'Developer',
      workLocation: ' ',
      experience: 'FOREVER',
    });
    const errors = await validate(dto);
    expect(errors.map((error) => error.property)).toEqual(
      expect.arrayContaining(['experience', 'workLocation']),
    );
  });
});

describe('candidate profile content DTOs', () => {
  it('limits stored language entries and their lengths', async () => {
    const tooMany = Object.assign(new ProfileDto(), {
      languages: Array(21).fill('English'),
    });
    const tooLong = Object.assign(new ProfileDto(), {
      languages: ['L'.repeat(81)],
    });
    expect(
      (await validate(tooMany)).some((error) => error.property === 'languages'),
    ).toBe(true);
    expect(
      (await validate(tooLong)).some((error) => error.property === 'languages'),
    ).toBe(true);
    expect(
      await validate(
        Object.assign(new ProfileDto(), {
          languages: ['English', 'Tiếng Nhật'],
        }),
      ),
    ).toHaveLength(0);
  });

  it('validates required experience and education labels and date shape', async () => {
    const invalidExperience = Object.assign(new WorkExperienceDto(), {
      title: 'x',
      companyName: 'Acme',
      startedOn: 'Jan 2024',
    });
    const invalidEducation = Object.assign(new EducationDto(), {
      institution: 'x',
    });
    expect((await validate(invalidExperience)).length).toBeGreaterThan(0);
    expect((await validate(invalidEducation)).length).toBeGreaterThan(0);
  });

  it('requires an issuer for credentials', async () => {
    const credential = Object.assign(new CredentialDto(), {
      name: 'AWS Associate',
    });
    expect(
      (await validate(credential)).some((error) => error.property === 'issuer'),
    ).toBe(true);
  });
});
