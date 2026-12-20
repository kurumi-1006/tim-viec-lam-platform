export type AiJobDraftHandoff = {
  title: string;
  description: string;
  skills: string[];
};

export const AI_JOB_DRAFT_HANDOFF_KEY = 'timvieclam:ai-job-draft-handoff';

export function parseAiJobDraftHandoff(value: string | null): AiJobDraftHandoff | null {
  if (!value) return null;

  try {
    const parsed: unknown = JSON.parse(value);
    if (!parsed || typeof parsed !== 'object') return null;

    const candidate = parsed as Record<string, unknown>;
    if (typeof candidate.title !== 'string' || typeof candidate.description !== 'string') {
      return null;
    }

    const title = candidate.title.trim();
    const description = candidate.description.trim();
    const skills = Array.isArray(candidate.skills)
      ? candidate.skills
          .filter((skill): skill is string => typeof skill === 'string')
          .map((skill) => skill.trim())
          .filter(Boolean)
      : [];

    if (!title || !description) return null;
    return { title, description, skills: [...new Set(skills)] };
  } catch {
    return null;
  }
}
