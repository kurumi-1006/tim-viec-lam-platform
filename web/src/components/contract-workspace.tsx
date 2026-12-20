'use client';

import { dashboardClasses } from '@/lib/dashboard-classes';
import { ToastFeedback } from '@/components/toast-provider';

import { useEffect, useState } from 'react';
import { useLocale } from 'next-intl';
import { clientApi } from '@/lib/client-api';
import { formatMoney } from '@/lib/format';
import { statusLabel } from '@/lib/status-labels';

type Milestone = {
  id: string;
  title: string;
  description: string;
  amount: number | string;
  status: string;
  dueAt?: string | null;
};
type TimeEntry = {
  id: string;
  description: string;
  minutes: number;
  startedAt: string;
  status: string;
};
type CancellationRequest = {
  id: string;
  requesterUserId: string;
  reason: string;
  status: string;
  createdAt: string;
};
type Contract = {
  id: string;
  type: 'FIXED' | 'HOURLY';
  status: string;
  currency: string;
  fixedAmount?: number | string | null;
  hourlyRate?: number | string | null;
  job: { title: string };
  client: { userId: string };
  freelancer: { userId: string };
  milestones: Milestone[];
  timeEntries: TimeEntry[];
  cancellationRequests: CancellationRequest[];
};
type Payment = {
  id: string;
  milestoneId: string | null;
  amount: number | string;
  currency: string;
  status: string;
  createdAt: string;
};
type ReviewList = {
  items: {
    id: string;
    reviewerUserId: string;
    rating: number;
    comment: string;
    createdAt: string;
  }[];
  canReview: boolean;
};

export function ContractWorkspace({ userId }: { userId: string }) {
  const locale = useLocale();
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [reviews, setReviews] = useState<Record<string, ReviewList>>({});
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState('');
  const [draft, setDraft] = useState<
    Record<
      string,
      { title: string; description: string; amount: string; dueAt: string }
    >
  >({});
  const [timeDraft, setTimeDraft] = useState<
    Record<string, { description: string; minutes: string; startedAt: string }>
  >({});
  const [cancelReasons, setCancelReasons] = useState<Record<string, string>>(
    {},
  );
  const [reviewDrafts, setReviewDrafts] = useState<
    Record<string, { rating: string; comment: string }>
  >({});

  async function load() {
    setError('');
    try {
      const [contractPage, paymentItems] = await Promise.all([
        clientApi<{ items: Contract[] }>('/contracts?limit=100'),
        clientApi<Payment[]>('/payments/mine'),
      ]);
      const items = contractPage.items ?? [];
      setContracts(items);
      setPayments(paymentItems ?? []);
      const completed = items.filter((item) => item.status === 'COMPLETED');
      const reviewLists = await Promise.all(
        completed.map(async (contract) => {
          try {
            const result = await clientApi<ReviewList>(
              `/contracts/${contract.id}/reviews`,
            );
            return [contract.id, result] as const;
          } catch {
            return [contract.id, { items: [], canReview: false }] as const;
          }
        }),
      );
      setReviews(Object.fromEntries(reviewLists));
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'Không thể tải hợp đồng.',
      );
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, []);

  async function run(
    id: string,
    path: string,
    body?: unknown,
    idempotency = false,
  ) {
    setBusy(id);
    setError('');
    setNotice('');
    try {
      await clientApi(path, {
        method: 'POST',
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        ...(idempotency
          ? { headers: { 'Idempotency-Key': crypto.randomUUID() } }
          : {}),
      });
      setNotice('Đã cập nhật hợp đồng.');
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Thao tác thất bại.');
    } finally {
      setBusy('');
    }
  }

  async function createMilestone(
    event: React.FormEvent<HTMLFormElement>,
    contract: Contract,
  ) {
    event.preventDefault();
    const value = draft[contract.id] ?? {
      title: '',
      description: '',
      amount: '',
      dueAt: '',
    };
    const amount = Number(value.amount);
    if (value.title.trim().length < 2 || !Number.isFinite(amount) || amount <= 0) {
      setError('Tên milestone cần tối thiểu 2 ký tự và số tiền phải hợp lệ.');
      return;
    }
    await run(contract.id, `/contracts/${contract.id}/milestones`, {
      title: value.title.trim(),
      description: value.description.trim() || undefined,
      amount,
      dueAt: value.dueAt ? new Date(value.dueAt).toISOString() : undefined,
    });
    setDraft((items) => ({
      ...items,
      [contract.id]: { title: '', description: '', amount: '', dueAt: '' },
    }));
  }

  async function submitTimeEntry(
    event: React.FormEvent<HTMLFormElement>,
    contract: Contract,
  ) {
    event.preventDefault();
    const value = timeDraft[contract.id] ?? {
      description: '',
      minutes: '',
      startedAt: '',
    };
    const minutes = Number(value.minutes);
    if (
      value.description.trim().length < 5 ||
      !Number.isInteger(minutes) ||
      minutes <= 0 ||
      !value.startedAt
    ) {
      setError('Mô tả cần tối thiểu 5 ký tự, thời lượng và thời gian bắt đầu phải hợp lệ.');
      return;
    }
    await run(contract.id, `/contracts/${contract.id}/time-entries`, {
      description: value.description.trim(),
      minutes,
      startedAt: new Date(value.startedAt).toISOString(),
    });
    setTimeDraft((items) => ({
      ...items,
      [contract.id]: { description: '', minutes: '', startedAt: '' },
    }));
  }

  async function submitReview(
    event: React.FormEvent<HTMLFormElement>,
    contract: Contract,
  ) {
    event.preventDefault();
    const value = reviewDrafts[contract.id] ?? { rating: '5', comment: '' };
    await run(contract.id, `/contracts/${contract.id}/reviews`, {
      rating: Number(value.rating),
      comment: value.comment.trim() || undefined,
    });
  }

  const updateDraft = <K extends 'draft' | 'timeDraft'>(
    kind: K,
    contractId: string,
    key: string,
    value: string,
  ) => {
    if (kind === 'draft') {
      setDraft((items) => {
        const current = items[contractId];
        return {
          ...items,
          [contractId]: {
            title: current?.title ?? '',
            description: current?.description ?? '',
            amount: current?.amount ?? '',
            dueAt: current?.dueAt ?? '',
            [key]: value,
          },
        };
      });
    } else {
      setTimeDraft((items) => {
        const current = items[contractId];
        return {
          ...items,
          [contractId]: {
            description: current?.description ?? '',
            minutes: current?.minutes ?? '',
            startedAt: current?.startedAt ?? '',
            [key]: value,
          },
        };
      });
    }
  };

  return (
    <div className={dashboardClasses("section contract-workspace")}>
      {error && <ToastFeedback message={error} type="error" />}
      {notice && <ToastFeedback message={notice} type="success" />}

      <section className={dashboardClasses("panel payment-history")}>
        <h3>Lịch sử thanh toán</h3>
        {payments.length ? (
          <div className={dashboardClasses("table-wrap")}>
            <table>
              <thead>
                <tr>
                  <th>Ngày</th>
                  <th>Số tiền</th>
                  <th>Trạng thái</th>
                  <th>Milestone</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((payment) => (
                  <tr key={payment.id}>
                    <td>{new Date(payment.createdAt).toLocaleDateString()}</td>
                    <td>{formatMoney(payment.amount, payment.currency)}</td>
                    <td>
                      <span className={dashboardClasses("pill")}>{statusLabel(payment.status, locale)}</span>
                    </td>
                    <td>
                      {payment.milestoneId
                        ? payment.milestoneId.slice(0, 8)
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className={dashboardClasses("muted")}>Chưa có giao dịch test.</p>
        )}
      </section>

      {contracts.map((contract) => {
        const isClient = contract.client.userId === userId;
        const isFreelancer = contract.freelancer.userId === userId;
        const latestCancellation = contract.cancellationRequests[0];
        const myReview = reviews[contract.id];
        const draftValue = draft[contract.id] ?? {
          title: '',
          description: '',
          amount: '',
          dueAt: '',
        };
        const timeValue = timeDraft[contract.id] ?? {
          description: '',
          minutes: '',
          startedAt: '',
        };
        return (
          <article className={dashboardClasses("panel contract-card")} key={contract.id}>
            <header className={dashboardClasses("contract-header")}>
              <div>
                <span className={dashboardClasses("pill")}>
                  {contract.type === 'FIXED' ? 'Giá cố định' : 'Theo giờ'} ·{' '}
                  {statusLabel(contract.status, locale)}
                </span>
                <h3>{contract.job.title}</h3>
                <p className={dashboardClasses("muted")}>
                  {isClient ? 'Bạn là nhà tuyển dụng' : 'Bạn là freelancer'} ·{' '}
                  {contract.currency}
                </p>
              </div>
              <strong>
                {contract.type === 'FIXED'
                  ? formatMoney(contract.fixedAmount, contract.currency)
                  : `${formatMoney(contract.hourlyRate, contract.currency)}/giờ`}
              </strong>
            </header>

            {contract.type === 'FIXED' &&
              contract.status === 'ACTIVE' &&
              isClient && (
                <form
                  className={dashboardClasses("contract-form")}
                  onSubmit={(event) => void createMilestone(event, contract)}
                >
                  <h4>Tạo milestone</h4>
                  <div className={dashboardClasses("contract-fields")}>
                    <label className={dashboardClasses("field")}>
                      Tên milestone
                      <input
                        value={draftValue.title}
                        onChange={(event) =>
                          updateDraft(
                            'draft',
                            contract.id,
                            'title',
                            event.target.value,
                          )
                        }
                        minLength={2}
                        maxLength={160}
                        required
                      />
                    </label>
                    <label className={dashboardClasses("field")}>
                      Số tiền ({contract.currency})
                      <input
                        type="number"
                        min="0.01"
                        step="any"
                        value={draftValue.amount}
                        onChange={(event) =>
                          updateDraft(
                            'draft',
                            contract.id,
                            'amount',
                            event.target.value,
                          )
                        }
                        required
                      />
                    </label>
                    <label className={dashboardClasses("field")}>
                      Hạn hoàn thành
                      <input
                        type="date"
                        value={draftValue.dueAt}
                        onChange={(event) =>
                          updateDraft(
                            'draft',
                            contract.id,
                            'dueAt',
                            event.target.value,
                          )
                        }
                      />
                    </label>
                    <label className={dashboardClasses("field contract-description")}>
                      Mô tả
                      <input
                        value={draftValue.description}
                        onChange={(event) =>
                          updateDraft(
                            'draft',
                            contract.id,
                            'description',
                            event.target.value,
                          )
                        }
                        maxLength={1000}
                      />
                    </label>
                  </div>
                  <button
                    className={dashboardClasses("button primary")}
                    disabled={busy === contract.id}
                  >
                    Thêm milestone
                  </button>
                </form>
              )}

            {contract.milestones.length > 0 && (
              <div className={dashboardClasses("contract-items")}>
                <h4>Milestone</h4>
                {contract.milestones.map((milestone) => (
                  <div className={dashboardClasses("contract-item")} key={milestone.id}>
                    <div>
                      <strong>{milestone.title}</strong>
                      <p className={dashboardClasses("muted")}>
                        {formatMoney(milestone.amount, contract.currency)} ·{' '}
                        {statusLabel(milestone.status, locale)}
                        {milestone.dueAt
                          ? ` · Hạn ${new Date(milestone.dueAt).toLocaleDateString()}`
                          : ''}
                      </p>
                      {milestone.description && <p>{milestone.description}</p>}
                    </div>
                    <div className={dashboardClasses("workspace-actions")}>
                      {milestone.status === 'PENDING' && isClient && (
                        <p className={dashboardClasses("muted")}>
                          {locale === 'en'
                            ? 'Online payments are not available yet.'
                            : 'Thanh toán trực tuyến hiện chưa khả dụng.'}
                        </p>
                      )}
                      {milestone.status === 'FUNDED' && isFreelancer && (
                        <button
                          className={dashboardClasses("button primary")}
                          disabled={busy === milestone.id}
                          onClick={() =>
                            void run(
                              milestone.id,
                              `/milestones/${milestone.id}/submit`,
                            )
                          }
                        >
                          Gửi nghiệm thu
                        </button>
                      )}
                      {milestone.status === 'SUBMITTED' && isClient && (
                        <>
                          <button
                            className={dashboardClasses("button primary")}
                            disabled={busy === milestone.id}
                            onClick={() =>
                              void run(
                                milestone.id,
                                `/milestones/${milestone.id}/release`,
                              )
                            }
                          >
                            Duyệt và giải ngân
                          </button>
                          <button
                            className={dashboardClasses("button")}
                            disabled={busy === milestone.id}
                            onClick={() =>
                              void run(
                                milestone.id,
                                `/milestones/${milestone.id}/refund`,
                              )
                            }
                          >
                            Hoàn escrow
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {contract.type === 'HOURLY' &&
              contract.status === 'ACTIVE' &&
              isFreelancer && (
                <form
                  className={dashboardClasses("contract-form")}
                  onSubmit={(event) => void submitTimeEntry(event, contract)}
                >
                  <h4>Gửi timesheet</h4>
                  <div className={dashboardClasses("contract-fields")}>
                    <label className={dashboardClasses("field contract-description")}>
                      Mô tả công việc
                      <input
                        value={timeValue.description}
                        onChange={(event) =>
                          updateDraft(
                            'timeDraft',
                            contract.id,
                            'description',
                            event.target.value,
                          )
                        }
                        minLength={5}
                        maxLength={1000}
                        required
                      />
                    </label>
                    <label className={dashboardClasses("field")}>
                      Thời lượng (phút)
                      <input
                        type="number"
                        min="1"
                        max="1440"
                        value={timeValue.minutes}
                        onChange={(event) =>
                          updateDraft(
                            'timeDraft',
                            contract.id,
                            'minutes',
                            event.target.value,
                          )
                        }
                        required
                      />
                    </label>
                    <label className={dashboardClasses("field")}>
                      Bắt đầu lúc
                      <input
                        type="datetime-local"
                        value={timeValue.startedAt}
                        onChange={(event) =>
                          updateDraft(
                            'timeDraft',
                            contract.id,
                            'startedAt',
                            event.target.value,
                          )
                        }
                        required
                      />
                    </label>
                  </div>
                  <button
                    className={dashboardClasses("button primary")}
                    disabled={busy === contract.id}
                  >
                    Gửi giờ làm
                  </button>
                </form>
              )}

            {contract.timeEntries.length > 0 && (
              <div className={dashboardClasses("contract-items")}>
                <h4>Timesheet</h4>
                {contract.timeEntries.map((entry) => (
                  <div className={dashboardClasses("contract-item")} key={entry.id}>
                    <div>
                      <strong>{entry.description}</strong>
                      <p className={dashboardClasses("muted")}>
                        {Math.floor(entry.minutes / 60)}g {entry.minutes % 60}p
                        · {new Date(entry.startedAt).toLocaleString()} ·{' '}
                        {statusLabel(entry.status, locale)}
                      </p>
                    </div>
                    {entry.status === 'SUBMITTED' && isClient && (
                      <div className={dashboardClasses("workspace-actions")}>
                        <button
                          className={dashboardClasses("button primary")}
                          disabled={busy === entry.id}
                          onClick={() =>
                            void run(
                              entry.id,
                              `/time-entries/${entry.id}/approve`,
                            )
                          }
                        >
                          Duyệt và thanh toán
                        </button>
                        <button
                          className={dashboardClasses("button")}
                          disabled={busy === entry.id}
                          onClick={() =>
                            void run(
                              entry.id,
                              `/time-entries/${entry.id}/reject`,
                            )
                          }
                        >
                          Từ chối
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {contract.status === 'ACTIVE' && isClient && (
              <button
                className={dashboardClasses("button soft")}
                disabled={busy === contract.id}
                onClick={() =>
                  void run(contract.id, `/contracts/${contract.id}/complete`)
                }
              >
                Hoàn tất hợp đồng
              </button>
            )}
            {contract.status === 'ACTIVE' && (
              <form
                className={dashboardClasses("cancel-form")}
                onSubmit={(event) => {
                  event.preventDefault();
                  const reason = cancelReasons[contract.id]?.trim() ?? '';
                  if (reason.length < 10) {
                    setError('Lý do hủy cần tối thiểu 10 ký tự sau khi bỏ khoảng trắng.');
                    return;
                  }
                  void run(
                    contract.id,
                    `/contracts/${contract.id}/cancellation-requests`,
                    { reason },
                  );
                }}
              >
                <label className={dashboardClasses("field")}>
                  Đề nghị hủy hợp đồng
                  <input
                    value={cancelReasons[contract.id] ?? ''}
                    onChange={(event) =>
                      setCancelReasons((items) => ({
                        ...items,
                        [contract.id]: event.target.value,
                      }))
                    }
                    minLength={10}
                    maxLength={1000}
                    placeholder="Lý do hủy"
                    required
                  />
                </label>
                <button
                  className={dashboardClasses("button")}
                  disabled={
                    busy === contract.id ||
                    latestCancellation?.status === 'PENDING'
                  }
                >
                  Gửi yêu cầu
                </button>
              </form>
            )}
            {latestCancellation && (
              <div className={dashboardClasses("offer-note")}>
                <strong>Yêu cầu hủy · {statusLabel(latestCancellation.status, locale)}</strong>
                <p>{latestCancellation.reason}</p>
                {latestCancellation.status === 'PENDING' &&
                  latestCancellation.requesterUserId !== userId && (
                    <div className={dashboardClasses("workspace-actions")}>
                      <button
                        className={dashboardClasses("button primary")}
                        disabled={busy === latestCancellation.id}
                        onClick={() =>
                          void run(
                            latestCancellation.id,
                            `/cancellation-requests/${latestCancellation.id}/respond`,
                            { accept: true },
                          )
                        }
                      >
                        Đồng ý hủy
                      </button>
                      <button
                        className={dashboardClasses("button")}
                        disabled={busy === latestCancellation.id}
                        onClick={() =>
                          void run(
                            latestCancellation.id,
                            `/cancellation-requests/${latestCancellation.id}/respond`,
                            { accept: false },
                          )
                        }
                      >
                        Từ chối
                      </button>
                    </div>
                  )}
              </div>
            )}

            {contract.status === 'COMPLETED' && (
              <div className={dashboardClasses("contract-review")}>
                <h4>Đánh giá đối tác</h4>
                {(myReview?.items ?? []).map((review) => (
                  <p key={review.id} className={dashboardClasses("muted")}>
                    {review.reviewerUserId === userId
                      ? 'Đánh giá của bạn'
                      : 'Đánh giá được công khai'}{' '}
                    · {review.rating}/5 · {review.comment}
                  </p>
                ))}
                {myReview?.canReview && (
                  <form
                    className={dashboardClasses("contract-review-form")}
                    onSubmit={(event) => void submitReview(event, contract)}
                  >
                    <label className={dashboardClasses("field")}>
                      Điểm đánh giá
                      <select
                        value={reviewDrafts[contract.id]?.rating ?? '5'}
                        onChange={(event) =>
                          setReviewDrafts((items) => ({
                            ...items,
                            [contract.id]: {
                              ...(items[contract.id] ?? {
                                rating: '5',
                                comment: '',
                              }),
                              rating: event.target.value,
                            },
                          }))
                        }
                      >
                        {[5, 4, 3, 2, 1].map((rating) => (
                          <option key={rating} value={rating}>
                            {rating} / 5
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className={dashboardClasses("field")}>
                      Nhận xét
                      <textarea
                        rows={2}
                        maxLength={2000}
                        value={reviewDrafts[contract.id]?.comment ?? ''}
                        onChange={(event) =>
                          setReviewDrafts((items) => ({
                            ...items,
                            [contract.id]: {
                              ...(items[contract.id] ?? {
                                rating: '5',
                                comment: '',
                              }),
                              comment: event.target.value,
                            },
                          }))
                        }
                      />
                    </label>
                    <button
                      className={dashboardClasses("button primary")}
                      disabled={busy === contract.id}
                    >
                      Gửi đánh giá
                    </button>
                  </form>
                )}
              </div>
            )}
          </article>
        );
      })}
      {contracts.length === 0 && (
        <div className={dashboardClasses("panel empty-state")}>
          <h3>Chưa có hợp đồng</h3>
          <p className={dashboardClasses("muted")}>
            Hợp đồng freelance sẽ xuất hiện khi khách hàng chấp nhận proposal.
          </p>
        </div>
      )}
    </div>
  );
}
