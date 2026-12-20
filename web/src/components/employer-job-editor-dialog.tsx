'use client';

import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Textarea } from '@/components/ui/textarea';
import { VietnamAddressSelect } from '@/components/vietnam-address-select';
import { AiJobDraftAssistant } from '@/components/ai-job-draft-assistant';
import type { Job } from '@/features/jobs/types/job';
import type { JobForm } from './employer-workspace';

type Props = {
  jobDialogOpen: boolean;
  setJobDialogOpen: (open: boolean) => void;
  editingJob: Job | null;
  en: boolean;
  locale: string;
  jobForm: JobForm;
  setJobForm: (form: JobForm) => void;
  jobPublishNow: boolean;
  setJobPublishNow: (publish: boolean) => void;
  busyId: string;
  submitJob: (event: React.FormEvent<HTMLFormElement>) => void;
  categoryLabel: (category: Job['category'], en: boolean) => string;
};

export function EmployerJobEditorDialog({
  jobDialogOpen, setJobDialogOpen, editingJob, en, locale, jobForm, setJobForm,
  jobPublishNow, setJobPublishNow, busyId, submitJob, categoryLabel,
}: Props) {
  return (<Dialog open={jobDialogOpen} onOpenChange={setJobDialogOpen}>
        <DialogContent
          className="w-[calc(100%-2rem)] max-h-[90dvh] overflow-y-auto"
          width="wide"
        >
          <DialogHeader>
            <DialogTitle>
              {editingJob
                ? en
                  ? 'Edit opportunity'
                  : 'Chỉnh sửa cơ hội'
                : en
                  ? 'Create an opportunity'
                  : 'Tạo cơ hội mới'}
            </DialogTitle>
            <DialogDescription>
              {en
                ? 'Create an employment listing or freelance project. Save it as a draft or publish it when ready.'
                : 'Tạo tin tuyển dụng hoặc dự án freelance. Lưu nháp hoặc đăng khi thông tin đã sẵn sàng.'}
            </DialogDescription>
          </DialogHeader>
          <AiJobDraftAssistant
            locale={locale}
            currentTitle={jobForm.title}
            currentRequirements={jobForm.description}
            onApply={(draft) =>
              setJobForm({
                ...jobForm,
                title: draft.title,
                description: draft.description,
                skills: draft.skills.join(', '),
              })
            }
          />
          <form
            className="space-y-4"
            onSubmit={(event) => void submitJob(event)}
          >
            {!editingJob && (
              <div className="space-y-2">
                <Label htmlFor="employer-job-category">
                  {en ? 'Opportunity type' : 'Loại cơ hội'}
                </Label>
                <Select
                  value={jobForm.category}
                  onValueChange={(value) =>
                    value &&
                    setJobForm({
                      ...jobForm,
                      category: value as JobForm['category'],
                      contractType: 'FIXED',
                      currency: value === 'EMPLOYMENT' ? 'VND' : 'USD',
                      amountMin: '',
                      amountMax: '',
                    })
                  }
                >
                  <SelectTrigger id="employer-job-category">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="EMPLOYMENT">
                      {en ? 'Employment listing' : 'Tin tuyển dụng'}
                    </SelectItem>
                    <SelectItem value="FREELANCE">
                      {en ? 'Freelance project' : 'Dự án freelance'}
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
            {editingJob && (
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline">
                  {categoryLabel(editingJob.category, en)}
                </Badge>
                <p className="m-0 text-xs text-muted-foreground">
                  {en
                    ? 'The opportunity type cannot be changed after creation.'
                    : 'Không thể đổi loại cơ hội sau khi tạo.'}
                </p>
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="employer-job-title">
                {en ? 'Job title' : 'Tên vị trí'}
              </Label>
              <Input
                id="employer-job-title"
                minLength={5}
                maxLength={160}
                required
                value={jobForm.title}
                onChange={(event) =>
                  setJobForm({ ...jobForm, title: event.target.value })
                }
                placeholder={
                  en
                    ? 'e.g. Senior Frontend Engineer'
                    : 'Ví dụ: Kỹ sư Frontend cấp cao'
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="employer-job-description">
                {en ? 'Description' : 'Mô tả'}
              </Label>
              <Textarea
                id="employer-job-description"
                minLength={30}
                maxLength={8000}
                required
                rows={6}
                value={jobForm.description}
                onChange={(event) =>
                  setJobForm({ ...jobForm, description: event.target.value })
                }
                placeholder={
                  jobForm.category === 'FREELANCE'
                    ? en
                      ? 'Project scope, deliverables, requirements and milestones…'
                      : 'Phạm vi dự án, kết quả bàn giao, yêu cầu và mốc công việc…'
                    : en
                      ? 'Responsibilities, requirements and what the team offers…'
                      : 'Trách nhiệm, yêu cầu và những gì đội ngũ mang lại…'
                }
              />
              <p className="m-0 text-right text-xs text-muted-foreground">
                {jobForm.description.length.toLocaleString()} / 8,000
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                {jobForm.category === 'EMPLOYMENT' ? (
                  <>
                    <Label htmlFor="employer-job-type">
                      {en ? 'Employment type' : 'Hình thức làm việc'}
                    </Label>
                    <Select
                      value={jobForm.employmentType}
                      onValueChange={(value) =>
                        value &&
                        setJobForm({ ...jobForm, employmentType: value })
                      }
                    >
                      <SelectTrigger id="employer-job-type">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="FULL_TIME">
                          {en ? 'Full time' : 'Toàn thời gian'}
                        </SelectItem>
                        <SelectItem value="PART_TIME">
                          {en ? 'Part time' : 'Bán thời gian'}
                        </SelectItem>
                        <SelectItem value="INTERNSHIP">
                          {en ? 'Internship' : 'Thực tập'}
                        </SelectItem>
                        <SelectItem value="CONTRACT">
                          {en ? 'Contract' : 'Hợp đồng'}
                        </SelectItem>
                      </SelectContent>
                    </Select>
                    <div className="mt-4 space-y-2">
                      <Label htmlFor="employer-job-experience">
                        {en ? 'Minimum experience' : 'Kinh nghiệm tối thiểu'}
                      </Label>
                      <Select
                        value={jobForm.minExperienceMonths}
                        onValueChange={(value) =>
                          value && setJobForm({ ...jobForm, minExperienceMonths: value })
                        }
                      >
                        <SelectTrigger id="employer-job-experience">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="UNKNOWN">{en ? 'Unspecified (keep current)' : 'Chưa xác định (giữ nguyên)'}</SelectItem>
                          <SelectItem value="0">{en ? 'No experience required' : 'Không yêu cầu kinh nghiệm'}</SelectItem>
                          <SelectItem value="1">{en ? 'Under 1 year' : 'Dưới 1 năm'}</SelectItem>
                          <SelectItem value="12">{en ? '1 year' : '1 năm'}</SelectItem>
                          <SelectItem value="24">{en ? '2 years' : '2 năm'}</SelectItem>
                          <SelectItem value="36">{en ? '3 years' : '3 năm'}</SelectItem>
                          <SelectItem value="48">{en ? '4 years' : '4 năm'}</SelectItem>
                          <SelectItem value="60">{en ? '5 years' : '5 năm'}</SelectItem>
                          <SelectItem value="72">{en ? 'Over 5 years' : 'Trên 5 năm'}</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </>
                ) : (
                  <>
                    <Label htmlFor="employer-contract-type">
                      {en ? 'Payment type' : 'Cách tính phí'}
                    </Label>
                    <Select
                      value={jobForm.contractType}
                      onValueChange={(value) =>
                        value &&
                        setJobForm({
                          ...jobForm,
                          contractType: value as JobForm['contractType'],
                        })
                      }
                    >
                      <SelectTrigger id="employer-contract-type">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="FIXED">
                          {en ? 'Fixed price' : 'Trọn gói'}
                        </SelectItem>
                        <SelectItem value="HOURLY">
                          {en ? 'Hourly rate' : 'Theo giờ'}
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </>
                )}
              </div>
              <div className="space-y-2 sm:col-span-2">
                <VietnamAddressSelect
                  id="employer-job-location"
                  locale={locale}
                  maxLength={160}
                  includeDetails
                  value={jobForm.location}
                  onChange={(location) =>
                    setJobForm({ ...jobForm, location })
                  }
                />
              </div>
            </div>
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">
                {jobForm.category === 'EMPLOYMENT'
                  ? en
                    ? 'Salary range (VND / month)'
                    : 'Khoảng lương (VND / tháng)'
                  : jobForm.contractType === 'HOURLY'
                    ? en
                      ? 'Hourly rate (USD / hour)'
                      : 'Mức phí (USD / giờ)'
                    : en
                      ? 'Project budget (USD)'
                      : 'Ngân sách dự án (USD)'}
              </legend>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="employer-amount-min">
                    {en ? 'Minimum' : 'Từ'}
                  </Label>
                  <Input
                    id="employer-amount-min"
                    type="number"
                    min="0"
                    max={
                      jobForm.category === 'EMPLOYMENT'
                        ? '100000000000'
                        : '1000000'
                    }
                    step={jobForm.category === 'EMPLOYMENT' ? '100000' : '1'}
                    value={jobForm.amountMin}
                    onChange={(event) =>
                      setJobForm({ ...jobForm, amountMin: event.target.value })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="employer-amount-max">
                    {en ? 'Maximum' : 'Đến'}
                  </Label>
                  <Input
                    id="employer-amount-max"
                    type="number"
                    min="0"
                    max={
                      jobForm.category === 'EMPLOYMENT'
                        ? '100000000000'
                        : '1000000'
                    }
                    step={jobForm.category === 'EMPLOYMENT' ? '100000' : '1'}
                    value={jobForm.amountMax}
                    onChange={(event) =>
                      setJobForm({ ...jobForm, amountMax: event.target.value })
                    }
                  />
                </div>
              </div>
            </fieldset>
            <div className="space-y-2">
              <Label htmlFor="employer-job-skills">
                {en ? 'Skills' : 'Kỹ năng'}
              </Label>
              <Input
                id="employer-job-skills"
                maxLength={1200}
                value={jobForm.skills}
                onChange={(event) =>
                  setJobForm({ ...jobForm, skills: event.target.value })
                }
                placeholder={
                  en
                    ? 'React, TypeScript, Accessibility'
                    : 'React, TypeScript, Accessibility'
                }
              />
              <p className="m-0 text-xs text-muted-foreground">
                {en
                  ? 'Separate up to 20 skills with commas.'
                  : 'Nhập tối đa 20 kỹ năng, phân tách bằng dấu phẩy.'}
              </p>
            </div>
            <div className="flex items-start gap-2">
              <Checkbox
                id="employer-job-remote"
                checked={jobForm.remote}
                onCheckedChange={(checked) =>
                  setJobForm({ ...jobForm, remote: checked === true })
                }
              />
              <Label
                className="font-normal leading-5"
                htmlFor="employer-job-remote"
              >
                {en
                  ? 'This opportunity can be done remotely'
                  : 'Cơ hội này có thể làm việc từ xa'}
              </Label>
            </div>
            {!editingJob && (
              <div className="flex items-start gap-2">
                <Checkbox
                  id="employer-job-publish-now"
                  checked={jobPublishNow}
                  onCheckedChange={(checked) =>
                    setJobPublishNow(checked === true)
                  }
                />
                <Label
                  className="font-normal leading-5"
                  htmlFor="employer-job-publish-now"
                >
                  {en
                    ? 'Publish as soon as it is saved'
                    : 'Đăng ngay sau khi lưu'}
                </Label>
              </div>
            )}
            <Separator />
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setJobDialogOpen(false)}
              >
                {en ? 'Cancel' : 'Đóng'}
              </Button>
              <Button disabled={busyId !== ''} type="submit">
                {busyId
                  ? en
                    ? 'Saving…'
                    : 'Đang lưu…'
                  : editingJob
                    ? en
                      ? 'Save changes'
                      : 'Lưu thay đổi'
                    : jobPublishNow
                      ? en
                        ? 'Create and publish'
                        : 'Tạo và đăng tin'
                      : en
                        ? 'Save draft'
                        : 'Lưu bản nháp'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>  );
}
