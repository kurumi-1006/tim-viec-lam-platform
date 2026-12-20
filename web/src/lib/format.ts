export function formatMoney(value?: number | string | null, currency = 'VND') {
  if (value == null) return 'Thỏa thuận';
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency,
    maximumFractionDigits: currency === 'VND' ? 0 : 2,
  }).format(Number(value));
}
