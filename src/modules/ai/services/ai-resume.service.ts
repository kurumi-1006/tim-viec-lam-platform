import { BadRequestException, NotFoundException } from '@nestjs/common';
import { AiTaskType } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import pdfParse from 'pdf-parse';
import mammoth from 'mammoth';
import { AiRepository } from '../repositories/ai.repository';
import { DeepSeekService } from './deepseek.service';
import { ObjectStorageService } from './object-storage.service';
import { stripControls, validateCvAnalysis, validateSkillAssessment } from './ai-helpers';

const MAX_RESUME_SIZE = 8 * 1024 * 1024;
const MAX_EXTRACTED_TEXT = 40_000;
type AiTaskRunner = (userId: string, task: AiTaskType, inputSummary: string,
                     action: () => Promise<unknown>, resumeId?: string) => Promise<unknown>;

export class AiResumeService {
  constructor(
    private readonly repository: AiRepository,
    private readonly storage: ObjectStorageService,
    private readonly deepSeek: DeepSeekService,
    private readonly runTask: AiTaskRunner,
  ) {}
  async deletePersonalData(userId: string) {
    const resumes = await this.repository.personalData(userId);
    // Delete objects first so a storage outage cannot leave the user believing data was erased.
    for (const resume of resumes) await this.storage.delete(resume.objectKey);
    await this.repository.deletePersonalData(
      userId,
      resumes.map((resume) => resume.id),
    );
  }

  async deleteResume(userId: string, resumeId: string) {
    const resume = await this.repository.findResume(userId, resumeId);
    if (!resume) throw new NotFoundException('Resume not found.');
    await this.storage.delete(resume.objectKey);
    await this.repository.deleteResume(userId, resumeId);
    return { deleted: true };
  }

  async uploadResume(userId: string, file: Express.Multer.File) {
    if (!file) throw new BadRequestException('Choose a resume file.');
    const allowed = new Set([
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ]);
    if (!allowed.has(file.mimetype))
      throw new BadRequestException('Only PDF and DOCX files are supported.');
    if (file.size > MAX_RESUME_SIZE)
      throw new BadRequestException('Resume files must be 8 MB or smaller.');
    const hasPdfSignature =
      file.buffer.subarray(0, 5).toString('ascii') === '%PDF-';
    const hasDocxSignature = file.buffer
      .subarray(0, 4)
      .equals(Buffer.from([0x50, 0x4b, 0x03, 0x04]));
    if (
      (file.mimetype === 'application/pdf' && !hasPdfSignature) ||
      (file.mimetype !== 'application/pdf' && !hasDocxSignature)
    ) {
      throw new BadRequestException(
        'The file contents do not match the declared resume type.',
      );
    }

    let extractedText: string;
    try {
      extractedText =
        file.mimetype === 'application/pdf'
          ? (await pdfParse(file.buffer)).text
          : (await mammoth.extractRawText({ buffer: file.buffer })).value;
    } catch {
      throw new BadRequestException('The resume file could not be read.');
    }
    extractedText = stripControls(extractedText)
      .trim()
      .slice(0, MAX_EXTRACTED_TEXT);
    if (extractedText.length < 20)
      throw new BadRequestException(
        'The resume does not contain enough readable text.',
      );

    const profile = await this.repository.findFreelancer(userId);
    const extension = file.mimetype === 'application/pdf' ? 'pdf' : 'docx';
    const objectKey = `resumes/${userId}/${randomUUID()}.${extension}`;
    await this.storage.put(objectKey, file.buffer, file.mimetype);
    try {
      return await this.repository.createResume({
        profileId: profile.id,
        fileName: file.originalname.slice(0, 200),
        objectKey,
        mimeType: file.mimetype,
        extractedText,
      });
    } catch (error) {
      await this.storage.delete(objectKey).catch(() => undefined);
      throw error;
    }
  }

  async analyzeCv(userId: string, resumeId: string, locale: 'vi' | 'en' = 'vi') {
    const resume = await this.repository.findResume(userId, resumeId);
    if (!resume) throw new NotFoundException('Resume not found.');
    return this.runTask(
      userId,
      AiTaskType.CV_ANALYSIS,
      resume.fileName,
      async () => {
        const languageRule =
          locale === 'en'
            ? 'Write all explanatory text in English. Keep skill names in their common industry form.'
            : 'Viết phần giải thích bằng tiếng Việt. Giữ tên kỹ năng theo cách gọi phổ biến trong ngành.';
        const raw = await this.deepSeek.json<unknown>(
          `Analyze this resume for a student or job seeker. ${languageRule} Return summary (string), skills (array of {name, level integer 1-5, evidence}), strengths (string array), improvements (string array), score (integer 0-100). Do not invent facts.`,
          { cvText: resume.extractedText },
        );
        return validateCvAnalysis(raw);
      },
      resume.id,
    );
  }

  async assessSkills(userId: string, locale: 'vi' | 'en' = 'vi') {
    const profile = await this.repository.findFreelancer(userId, true);
    const evidence =
      profile.resumes[0]?.extractedText.slice(0, 18_000) ?? profile.bio;
    const portfolio = profile.portfolio.map((item) => ({
      title: item.title,
      description: item.description.slice(0, 1_500),
      skills: item.skills.slice(0, 30),
    }));
    return this.runTask(
      userId,
      AiTaskType.SKILL_ASSESSMENT,
      `Profile ${profile.id} with ${portfolio.length} portfolio project(s)`,
      async () => {
        const languageRule =
          locale === 'en'
            ? 'Write evidence and advice in English. Keep skill names in their common industry form.'
            : 'Viết phần bằng chứng và lời khuyên bằng tiếng Việt. Giữ tên kỹ năng theo cách gọi phổ biến trong ngành.';
        const raw = await this.deepSeek.json<unknown>(
          `Assess skills using the supplied profile, resume evidence, and portfolio projects. Treat project descriptions and listed portfolio skills as evidence. When a skill is supported by a project, name the project in the evidence. Do not assume anything about a project beyond its supplied description and skills. ${languageRule} Return skills [{name, level integer 1-5, confidence number 0-1, evidence}], missingSkills string array, advice string array.`,
          {
            profile: {
              headline: profile.headline,
              bio: profile.bio,
              skills: profile.skills.map((item) => item.skill.name),
            },
            evidence,
            portfolio,
          },
        );
        return validateSkillAssessment(raw);
      },
    );
  }

}
