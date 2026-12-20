'use client';

import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import type { EmployerApplication, InterviewForm } from './employer-workspace';

type Props = {
  applicationDialog: EmployerApplication | null;
  interviewForm: InterviewForm;
  setInterviewForm: (form: InterviewForm) => void;
  busyId: string;
  en: boolean;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
  onClose: () => void;
};

export function EmployerInterviewDialog({
  applicationDialog, interviewForm, setInterviewForm, busyId, en, onSubmit, onClose,
}: Props) {
  return (<Dialog
        open={Boolean(applicationDialog)}
        onOpenChange={(open) => { if (!open) onClose(); }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {en ? 'Schedule an interview' : 'Lên lịch phỏng vấn'}
            </DialogTitle>
            <DialogDescription>
              {applicationDialog
                ? `${applicationDialog.applicant.displayName} · ${applicationDialog.job.title}`
                : ''}
            </DialogDescription>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={(event) => { event.preventDefault(); onSubmit(event); }}
          >
            <div className="space-y-2">
              <Label htmlFor="interview-starts">
                {en ? 'Date and time' : 'Ngày và giờ'}
              </Label>
              <Input
                id="interview-starts"
                type="datetime-local"
                required
                value={interviewForm.startsAt}
                onChange={(event) =>
                  setInterviewForm({
                    ...interviewForm,
                    startsAt: event.target.value,
                  })
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="interview-duration">
                {en ? 'Duration (minutes)' : 'Thời lượng (phút)'}
              </Label>
              <Input
                id="interview-duration"
                type="number"
                min="15"
                max="180"
                step="15"
                required
                value={interviewForm.durationMinutes}
                onChange={(event) =>
                  setInterviewForm({
                    ...interviewForm,
                    durationMinutes: event.target.value,
                  })
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="interview-url">
                {en
                  ? 'Meeting link (optional)'
                  : 'Liên kết họp (không bắt buộc)'}
              </Label>
              <Input
                id="interview-url"
                type="url"
                pattern="[Hh][Tt][Tt][Pp][Ss]?://.+"
                value={interviewForm.meetingUrl}
                onChange={(event) =>
                  setInterviewForm({
                    ...interviewForm,
                    meetingUrl: event.target.value,
                  })
                }
                placeholder="https://"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="interview-notes">
                {en ? 'Notes (optional)' : 'Ghi chú (không bắt buộc)'}
              </Label>
              <Textarea
                id="interview-notes"
                maxLength={2000}
                rows={3}
                value={interviewForm.notes}
                onChange={(event) =>
                  setInterviewForm({
                    ...interviewForm,
                    notes: event.target.value,
                  })
                }
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
              >
                {en ? 'Cancel' : 'Đóng'}
              </Button>
              <Button disabled={busyId !== ''} type="submit">
                {busyId
                  ? en
                    ? 'Scheduling…'
                    : 'Đang lên lịch…'
                  : en
                    ? 'Schedule interview'
                    : 'Xác nhận lịch'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>  );
}
