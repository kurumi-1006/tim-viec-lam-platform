import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  CancellationDto,
  CreateMilestoneDto,
  TimeEntryDto,
} from '../dto/contracts.dto';

describe('contract text DTO normalization', () => {
  it('rejects whitespace-only milestone titles after trimming', async () => {
    const dto = plainToInstance(CreateMilestoneDto, {
      title: '  ',
      amount: 20,
    });

    expect(dto.title).toBe('');
    await expect(validate(dto)).resolves.toEqual(
      expect.arrayContaining([expect.objectContaining({ property: 'title' })]),
    );
  });

  it('requires five non-space characters in a time-entry description', async () => {
    const invalid = plainToInstance(TimeEntryDto, {
      description: '     ',
      minutes: 30,
      startedAt: '2026-11-18T12:00:00.000Z',
    });
    expect(invalid.description).toBe('');
    await expect(validate(invalid)).resolves.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ property: 'description' }),
      ]),
    );

    const valid = plainToInstance(TimeEntryDto, {
      description: '  Build API  ',
      minutes: 30,
      startedAt: '2026-11-18T12:00:00.000Z',
    });
    expect(valid.description).toBe('Build API');
    await expect(validate(valid)).resolves.toHaveLength(0);
  });

  it('requires ten non-space characters for a cancellation reason', async () => {
    const invalid = plainToInstance(CancellationDto, {
      reason: '          ',
    });
    expect(invalid.reason).toBe('');
    await expect(validate(invalid)).resolves.toEqual(
      expect.arrayContaining([expect.objectContaining({ property: 'reason' })]),
    );

    const valid = plainToInstance(CancellationDto, {
      reason: '  Project scope changed  ',
    });
    expect(valid.reason).toBe('Project scope changed');
    await expect(validate(valid)).resolves.toHaveLength(0);
  });
});
