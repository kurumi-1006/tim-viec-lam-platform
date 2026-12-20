import type { ElementType } from 'react';
import {
  Bot,
  BriefcaseBusiness,
  FileText,
  Headphones,
  Target,
} from 'lucide-react';

export type AiConsentState = {
  consented: boolean;
  requiredVersion: string;
  version: string | null;
  consentedAt: string | null;
  revokedAt: string | null;
};

export type AiResume = { id: string; fileName: string };
export type AiToolId = 'assistant' | 'growth' | 'resume' | 'interview' | 'job-draft';
export type AiWorkspaceTool = 'all' | 'resume' | 'interview' | 'job-draft';

export type AiTool = {
  id: AiToolId;
  title: string;
  description: string;
  icon: ElementType;
  workspaceTool?: AiWorkspaceTool;
};

export type AiCenterCopy = {
  eyebrow: string;
  title: string;
  intro: string;
  trust: string;
  trustText: string;
  review: string;
  reviewText: string;
  tools: string;
  toolsIntro: string;
  privacy: string;
  privacyText: string;
  policy: string;
  allowed: string;
  paused: string;
  checking: string;
  enable: string;
  withdraw: string;
  withdrawText: string;
  removeData: string;
  removeDataText: string;
  deleteTitle: string;
  deleteDescription: string;
  cancel: string;
  confirmDelete: string;
  deleted: string;
  enabledNotice: string;
  pausedNotice: string;
  deleteFailed: string;
  loadFailed: string;
  retry: string;
  assistantTitle: string;
  assistantDescription: string;
  growthTitle: string;
  growthDescription: string;
  resumeTitle: string;
  resumeDescription: string;
  interviewTitle: string;
  interviewDescription: string;
  draftTitle: string;
  draftDescription: string;
  lockedTitle: string;
  lockedDescription: string;
  talk: string;
};

export function getAiCenterCopy(
  en: boolean,
  mode: 'FREELANCER' | 'CLIENT',
): AiCenterCopy {
  return en
    ? {
        eyebrow: 'NAVI · AI CAREER STUDIO',
        title: 'Your next career move, made clearer.',
        intro:
          'Get thoughtful help grounded in your profile and current opportunities. Choose one focused tool, review every suggestion, and stay in control.',
        trust: 'Private by choice',
        trustText: 'Your consent controls when these tools can process your data.',
        review: 'Human review',
        reviewText: 'AI suggestions never submit an application or publish a job for you.',
        tools: 'Choose a workspace',
        toolsIntro: 'Each workspace focuses on one task and uses the same privacy controls.',
        privacy: 'AI privacy and data',
        privacyText:
          'When enabled, the selected tool may send relevant profile details, resume text, or your answers to the configured AI provider. Review results before acting on them.',
        policy: 'Policy version',
        allowed: 'AI processing is enabled',
        paused: 'AI processing is paused',
        checking: 'Checking your consent…',
        enable: 'Allow AI processing',
        withdraw: 'Pause AI processing',
        withdrawText:
          'Pausing stops future AI processing. It keeps saved conversations and other stored data until you delete them separately.',
        removeData: 'Delete AI data',
        removeDataText:
          'Permanently remove uploaded resumes and their analyses, saved learning plans, practice interview records, AI conversations, usage records, and the AI consent record. Existing applications remain, but their links to deleted resumes are cleared.',
        deleteTitle: 'Delete all AI data?',
        deleteDescription:
          'This permanently removes your uploaded resumes and related AI data. Applications remain in your account, but any deleted resume attached to an application can no longer be opened. This action cannot be undone.',
        cancel: 'Cancel',
        confirmDelete: 'Delete data permanently',
        deleted: 'Your AI data and uploaded resumes have been deleted.',
        enabledNotice: 'AI tools are ready. You can pause processing at any time.',
        pausedNotice: 'AI processing is paused. Saved data has not been deleted.',
        deleteFailed: 'Could not delete AI data. Please try again.',
        loadFailed: 'Could not load AI privacy settings.',
        retry: 'Try again',
        assistantTitle: 'Navi assistant',
        assistantDescription:
          mode === 'CLIENT'
            ? 'Ask about your job posts and hiring activity. Candidate details remain private.'
            : 'Talk through your profile, applications, and next career steps.',
        growthTitle: 'Skills and opportunities',
        growthDescription:
          'Review skill evidence, discover open roles, and build a learning plan.',
        resumeTitle: 'Resume review',
        resumeDescription:
          'Upload a PDF or DOCX resume and get a structured, evidence-based review.',
        interviewTitle: 'Interview practice',
        interviewDescription:
          'Practice role-specific questions and receive feedback after submitting answers.',
        draftTitle: 'Job description studio',
        draftDescription:
          'Turn confirmed requirements into an editable draft for your review.',
        lockedTitle: 'Enable AI to open this workspace',
        lockedDescription:
          'Your data stays out of AI processing until you explicitly allow it here.',
        talk: 'Talk to Navi',
      }
    : {
        eyebrow: 'NAVI · KHÔNG GIAN AI NGHỀ NGHIỆP',
        title: 'Bước nghề nghiệp tiếp theo, rõ ràng hơn.',
        intro:
          'Nhận hỗ trợ dựa trên hồ sơ và cơ hội đang tuyển. Chọn từng công cụ riêng, xem lại mọi gợi ý và luôn giữ quyền quyết định.',
        trust: 'Chủ động quyền riêng tư',
        trustText: 'Bạn quyết định khi nào các công cụ được xử lý dữ liệu của mình.',
        review: 'Bạn luôn là người quyết định',
        reviewText: 'AI không tự ứng tuyển hoặc đăng tin tuyển dụng thay bạn.',
        tools: 'Chọn không gian làm việc',
        toolsIntro: 'Mỗi không gian tập trung vào một việc và dùng chung cài đặt quyền riêng tư.',
        privacy: 'Quyền riêng tư và dữ liệu AI',
        privacyText:
          'Khi được bật, công cụ đang chọn có thể gửi thông tin hồ sơ liên quan, nội dung CV hoặc câu trả lời của bạn tới nhà cung cấp AI đã cấu hình. Hãy đọc kỹ kết quả trước khi sử dụng.',
        policy: 'Phiên bản chính sách',
        allowed: 'Đang cho phép xử lý bằng AI',
        paused: 'Đang tạm dừng xử lý bằng AI',
        checking: 'Đang kiểm tra quyền đồng ý…',
        enable: 'Cho phép AI xử lý dữ liệu',
        withdraw: 'Tạm dừng xử lý AI',
        withdrawText:
          'Tạm dừng sẽ ngăn các lần xử lý mới. Dữ liệu đã lưu vẫn còn cho đến khi bạn xóa riêng.',
        removeData: 'Xóa dữ liệu AI',
        removeDataText:
          'Xóa vĩnh viễn CV đã tải lên và kết quả phân tích, lộ trình học đã lưu, buổi luyện phỏng vấn, hội thoại AI, dữ liệu sử dụng và bản ghi đồng ý AI. Đơn ứng tuyển vẫn còn, nhưng liên kết tới CV đã xóa sẽ được gỡ.',
        deleteTitle: 'Xóa toàn bộ dữ liệu AI?',
        deleteDescription:
          'Thao tác này xóa vĩnh viễn CV đã tải lên cùng dữ liệu AI liên quan. Đơn ứng tuyển vẫn còn trong tài khoản, nhưng không thể mở CV đã xóa đính kèm trong đơn. Bạn không thể hoàn tác.',
        cancel: 'Hủy',
        confirmDelete: 'Xóa vĩnh viễn dữ liệu',
        deleted: 'Đã xóa dữ liệu AI và các CV đã tải lên.',
        enabledNotice: 'Công cụ AI đã sẵn sàng. Bạn có thể tạm dừng bất cứ lúc nào.',
        pausedNotice: 'Đã tạm dừng xử lý AI. Dữ liệu đã lưu vẫn được giữ nguyên.',
        deleteFailed: 'Không thể xóa dữ liệu AI. Hãy thử lại.',
        loadFailed: 'Không thể tải cài đặt quyền riêng tư AI.',
        retry: 'Thử lại',
        assistantTitle: 'Trợ lý Navi',
        assistantDescription:
          mode === 'CLIENT'
            ? 'Trao đổi về tin tuyển dụng và hoạt động tuyển người. Thông tin riêng của ứng viên luôn được bảo vệ.'
            : 'Trao đổi về hồ sơ, đơn ứng tuyển và bước nghề nghiệp tiếp theo.',
        growthTitle: 'Kỹ năng và cơ hội',
        growthDescription:
          'Xem bằng chứng kỹ năng, tìm việc đang tuyển và xây dựng lộ trình học.',
        resumeTitle: 'Rà soát CV',
        resumeDescription:
          'Tải CV PDF hoặc DOCX để nhận đánh giá có cấu trúc và dẫn chứng cụ thể.',
        interviewTitle: 'Luyện phỏng vấn',
        interviewDescription:
          'Luyện câu hỏi theo vị trí và nhận góp ý sau khi gửi câu trả lời.',
        draftTitle: 'Soạn tin tuyển dụng',
        draftDescription:
          'Chuyển yêu cầu đã xác nhận thành bản nháp để bạn kiểm tra và chỉnh sửa.',
        lockedTitle: 'Bật quyền AI để mở không gian này',
        lockedDescription:
          'Dữ liệu của bạn chưa được gửi tới AI cho đến khi bạn chủ động cho phép.',
        talk: 'Trò chuyện với Navi',
      };
}

export function getAiTools(
  copy: AiCenterCopy,
  mode: 'FREELANCER' | 'CLIENT',
): AiTool[] {
  if (mode === 'CLIENT') {
    return [
      {
        id: 'assistant',
        title: copy.assistantTitle,
        description: copy.assistantDescription,
        icon: Bot,
      },
      {
        id: 'job-draft',
        title: copy.draftTitle,
        description: copy.draftDescription,
        icon: BriefcaseBusiness,
        workspaceTool: 'job-draft',
      },
    ];
  }

  return [
    {
      id: 'assistant',
      title: copy.assistantTitle,
      description: copy.assistantDescription,
      icon: Bot,
    },
    {
      id: 'growth',
      title: copy.growthTitle,
      description: copy.growthDescription,
      icon: Target,
    },
    {
      id: 'resume',
      title: copy.resumeTitle,
      description: copy.resumeDescription,
      icon: FileText,
      workspaceTool: 'resume',
    },
    {
      id: 'interview',
      title: copy.interviewTitle,
      description: copy.interviewDescription,
      icon: Headphones,
      workspaceTool: 'interview',
    },
  ];
}
