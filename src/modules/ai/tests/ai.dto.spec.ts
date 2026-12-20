import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  AssistantDto,
  AssistantDto,
  InterviewAnswerDto,
  JobDraftDto,
  MockInterviewDto,
  RoadmapDto,
} from '../dto/ai.dto';

describe('AI text DTO normalization', () => {
  it('rejects whitespace-only assistant questions before the service runs', async () => {
    const dto = plainToInstance(AssistantDto, { message: '   ' });

    expect(dto.message).toBe('');
    await expect(validate(dto)).resolves.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ property: 'message' }),
      ]),
    );
  });

  it('validates job-draft role and requirements after trimming', async () => {
    const invalid = plainToInstance(JobDraftDto, {
      role: '   ',
      requirements: '                    ',
    });

    expect(invalid.role).toBe('');
    expect(invalid.requirements).toBe('');
    await expect(validate(invalid)).resolves.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ property: 'role' }),
        expect.objectContaining({ property: 'requirements' }),
      ]),
    );

    const valid = plainToInstance(JobDraftDto, {
      role: '  Product designer  ',
      requirements: '  Design workflows for mobile and web products.  ',
    });
    expect(valid.role).toBe('Product designer');
    expect(valid.requirements).toBe(
      'Design workflows for mobile and web products.',
    );
    await expect(validate(valid)).resolves.toHaveLength(0);
  });

  it('accepts only supported output locales for AI-generated text', async () => {
    const valid = plainToInstance(JobDraftDto, {
      role: 'Product designer',
      requirements: 'Design workflows for mobile and web products.',
      locale: 'en',
    });
    const invalid = plainToInstance(JobDraftDto, {
      role: 'Product designer',
      requirements: 'Design workflows for mobile and web products.',
      locale: 'fr',
    });

    await expect(validate(valid)).resolves.toHaveLength(0);
    await expect(validate(invalid)).resolves.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ property: 'locale' }),
      ]),
    );

    const roadmap = plainToInstance(RoadmapDto, {
      targetRole: 'Backend Developer',
      locale: 'en',
    });
    const interview = plainToInstance(MockInterviewDto, {
      targetRole: 'Backend Developer',
      locale: 'en',
    });
    const assistant = plainToInstance(AssistantDto, {
      message: 'How can I prepare for an interview?',
      locale: 'en',
    });
    await expect(validate(roadmap)).resolves.toHaveLength(0);
    await expect(validate(interview)).resolves.toHaveLength(0);
    await expect(validate(assistant)).resolves.toHaveLength(0);
  });

  it('rejects whitespace-only interview answers before persistence', async () => {
    const dto = plainToInstance(InterviewAnswerDto, {
      questionIndex: 0,
      answer: '   ',
    });

    expect(dto.answer).toBe('');
    await expect(validate(dto)).resolves.toEqual(
      expect.arrayContaining([expect.objectContaining({ property: 'answer' })]),
    );
  });

  it('applies role limits after trimming for interview and roadmap requests', async () => {
    const interview = plainToInstance(MockInterviewDto, {
      targetRole: '  ',
    });
    const roadmap = plainToInstance(RoadmapDto, {
      targetRole: ` ${'a'.repeat(121)} `,
    });

    expect(interview.targetRole).toBe('');
    expect(roadmap.targetRole).toHaveLength(121);
    await expect(validate(interview)).resolves.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ property: 'targetRole' }),
      ]),
    );
    await expect(validate(roadmap)).resolves.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ property: 'targetRole' }),
      ]),
    );
  });
});
