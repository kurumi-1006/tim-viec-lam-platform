/** Province and centrally governed city names following the 2025 reorganization. */
export const VIETNAM_PROVINCES = [
  'An Giang',
  'Bắc Ninh',
  'Cà Mau',
  'Cao Bằng',
  'Cần Thơ',
  'Đà Nẵng',
  'Đắk Lắk',
  'Điện Biên',
  'Đồng Nai',
  'Đồng Tháp',
  'Gia Lai',
  'Hà Nội',
  'Hà Tĩnh',
  'Hải Phòng',
  'Hưng Yên',
  'Huế',
  'Khánh Hòa',
  'Lai Châu',
  'Lâm Đồng',
  'Lạng Sơn',
  'Lào Cai',
  'Nghệ An',
  'Ninh Bình',
  'Phú Thọ',
  'Quảng Ngãi',
  'Quảng Ninh',
  'Quảng Trị',
  'Sơn La',
  'Tây Ninh',
  'Thái Nguyên',
  'Thanh Hóa',
  'Thành phố Hồ Chí Minh',
  'Tuyên Quang',
  'Vĩnh Long',
] as const;

const LEGACY_PROVINCE_NAMES: Record<string, (typeof VIETNAM_PROVINCES)[number]> = {
  'Bà Rịa - Vũng Tàu': 'Thành phố Hồ Chí Minh',
  'Bà Rịa-Vũng Tàu': 'Thành phố Hồ Chí Minh',
  'Bạc Liêu': 'Cà Mau',
  'Bắc Giang': 'Bắc Ninh',
  'Bắc Kạn': 'Thái Nguyên',
  'Bến Tre': 'Vĩnh Long',
  'Bình Định': 'Gia Lai',
  'Bình Dương': 'Thành phố Hồ Chí Minh',
  'Bình Phước': 'Đồng Nai',
  'Bình Thuận': 'Lâm Đồng',
  'Hà Giang': 'Tuyên Quang',
  'Hà Nam': 'Ninh Bình',
  'Hải Dương': 'Hải Phòng',
  'Hậu Giang': 'Cần Thơ',
  'Hòa Bình': 'Phú Thọ',
  'Kiên Giang': 'An Giang',
  'Kon Tum': 'Quảng Ngãi',
  'Long An': 'Tây Ninh',
  'Nam Định': 'Ninh Bình',
  'Ninh Thuận': 'Khánh Hòa',
  'Phú Yên': 'Đắk Lắk',
  'Quảng Bình': 'Quảng Trị',
  'Quảng Nam': 'Đà Nẵng',
  'Sóc Trăng': 'Cần Thơ',
  'Thái Bình': 'Hưng Yên',
  'Tiền Giang': 'Đồng Tháp',
  'Trà Vinh': 'Vĩnh Long',
  'Vĩnh Phúc': 'Phú Thọ',
  'Yên Bái': 'Lào Cai',
  'Đắk Nông': 'Lâm Đồng',
};

function normalizeProvinceName(value: string) {
  return value
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLocaleLowerCase('vi-VN')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const PROVINCE_NAME_LOOKUP = new Map<string, (typeof VIETNAM_PROVINCES)[number]>();
for (const province of VIETNAM_PROVINCES) {
  PROVINCE_NAME_LOOKUP.set(normalizeProvinceName(province), province);
}
for (const [legacyName, currentName] of Object.entries(LEGACY_PROVINCE_NAMES)) {
  PROVINCE_NAME_LOOKUP.set(normalizeProvinceName(legacyName), currentName);
}
for (const alias of ['TP. Hồ Chí Minh', 'TP Hồ Chí Minh', 'Hồ Chí Minh']) {
  PROVINCE_NAME_LOOKUP.set(normalizeProvinceName(alias), 'Thành phố Hồ Chí Minh');
}

export function currentVietnamProvinceName(value: string) {
  return PROVINCE_NAME_LOOKUP.get(normalizeProvinceName(value)) ?? null;
}
