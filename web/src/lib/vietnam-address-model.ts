export type VietnamWard = {
  name: string;
  code: string;
  codename: string;
  division_type: string;
};

export type VietnamDistrict = {
  name: string;
  code: string;
  codename: string;
  division_type: string;
  wards: VietnamWard[];
};

export type VietnamProvince = {
  name: string;
  code: string;
  codename: string;
  division_type: string;
  districts: VietnamDistrict[];
};

export type VietnamAddressSelection = {
  provinceCode: string;
  districtCode: string;
  wardCode: string;
};

function isWard(value: unknown): value is VietnamWard {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as VietnamWard).name === 'string' &&
    typeof (value as VietnamWard).code === 'string' &&
    typeof (value as VietnamWard).codename === 'string' &&
    typeof (value as VietnamWard).division_type === 'string'
  );
}

function isDistrict(value: unknown): value is VietnamDistrict {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as VietnamDistrict).name === 'string' &&
    typeof (value as VietnamDistrict).code === 'string' &&
    typeof (value as VietnamDistrict).codename === 'string' &&
    typeof (value as VietnamDistrict).division_type === 'string' &&
    Array.isArray((value as VietnamDistrict).wards) &&
    (value as VietnamDistrict).wards.every(isWard)
  );
}

function isProvince(value: unknown): value is VietnamProvince {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as VietnamProvince).name === 'string' &&
    typeof (value as VietnamProvince).code === 'string' &&
    typeof (value as VietnamProvince).codename === 'string' &&
    typeof (value as VietnamProvince).division_type === 'string' &&
    Array.isArray((value as VietnamProvince).districts) &&
    (value as VietnamProvince).districts.every(isDistrict)
  );
}

export function parseVietnamProvinceData(data: unknown): VietnamProvince[] {
  if (!Array.isArray(data) || data.length === 0 || !data.every(isProvince)) {
    throw new Error('Vietnam address data is invalid');
  }
  return data;
}

function normalize(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLocaleLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function containsName(value: string, name: string, codename: string) {
  const normalizedValue = ` ${normalize(value)} `;
  const normalizedName = normalize(name);
  const withoutDivisionPrefix = normalizedName.replace(
    /^(thanh pho|tinh|quan|huyen|thi xa|phuong|xa|thi tran)\s+/,
    '',
  );
  const normalizedCodename = normalize(codename.replaceAll('_', ' '));
  return [normalizedName, withoutDivisionPrefix, normalizedCodename].some(
    (candidate) =>
      candidate.length > 0 && normalizedValue.includes(` ${candidate} `),
  );
}

export function resolveVietnamAddress(
  value: string,
  provinces: VietnamProvince[],
): VietnamAddressSelection | null {
  const province = provinces.find((item) =>
    containsName(value, item.name, item.codename),
  );
  if (!province) return null;

  const district = province.districts.find((item) =>
    containsName(value, item.name, item.codename),
  );
  const ward = district?.wards.find((item) =>
    containsName(value, item.name, item.codename),
  );

  return {
    provinceCode: province.code,
    districtCode: district?.code ?? '',
    wardCode: ward?.code ?? '',
  };
}

export function extractVietnamAddressDetail(
  value: string,
  provinces: VietnamProvince[],
) {
  const selection = resolveVietnamAddress(value, provinces);
  if (!selection) return '';

  const province = provinces.find(
    (item) => item.code === selection.provinceCode,
  );
  const district = province?.districts.find(
    (item) => item.code === selection.districtCode,
  );
  const ward = district?.wards.find((item) => item.code === selection.wardCode);
  const administrativeUnits = [ward, district, province].filter(
    (item): item is VietnamWard | VietnamDistrict | VietnamProvince =>
      Boolean(item),
  );
  const parts = value
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
  const firstAdministrativePart = parts.findIndex((part) =>
    administrativeUnits.some((unit) =>
      containsName(part, unit.name, unit.codename),
    ),
  );

  return firstAdministrativePart > 0
    ? parts.slice(0, firstAdministrativePart).join(', ')
    : '';
}

export function composeVietnamAddress(
  province?: string,
  district?: string,
  ward?: string,
  detail?: string,
) {
  return [detail?.trim(), ward, district, province].filter(Boolean).join(', ');
}
