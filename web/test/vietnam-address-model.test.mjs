import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import {
  composeVietnamAddress,
  parseVietnamProvinceData,
  resolveVietnamAddress,
} from '../src/lib/vietnam-address-model.ts';
import {
  currentVietnamProvinceName,
  VIETNAM_PROVINCES,
} from '../src/lib/vietnam-provinces.ts';

const rawData = await readFile(
  new URL('../public/data/vietnam-provinces.json', import.meta.url),
  'utf8',
);
const provinces = parseVietnamProvinceData(JSON.parse(rawData));

test('address dataset contains all three administrative levels', () => {
  assert.equal(provinces.length, 63);
  assert.equal(
    provinces.reduce((total, province) => total + province.districts.length, 0),
    696,
  );
  assert.equal(
    provinces.reduce(
      (provinceTotal, province) =>
        provinceTotal +
        province.districts.reduce(
          (districtTotal, district) => districtTotal + district.wards.length,
          0,
        ),
      0,
    ),
    10051,
  );
});

test('job location filter lists 34 current provinces and maps legacy province names', () => {
  assert.equal(VIETNAM_PROVINCES.length, 34);
  assert.equal(new Set(VIETNAM_PROVINCES).size, 34);
  assert.equal(currentVietnamProvinceName('Bình Dương'), 'Thành phố Hồ Chí Minh');
  assert.equal(currentVietnamProvinceName('Quảng Nam'), 'Đà Nẵng');
  assert.equal(currentVietnamProvinceName('TP. Hồ Chí Minh'), 'Thành phố Hồ Chí Minh');
  assert.equal(currentVietnamProvinceName('Singapore'), null);
});

test('address resolution restores province, district, and ward selections', () => {
  const selection = resolveVietnamAddress(
    'Phường Bến Nghé, Quận 1, Thành phố Hồ Chí Minh',
    provinces,
  );
  assert.ok(selection);
  const province = provinces.find((item) => item.code === selection.provinceCode);
  const district = province?.districts.find(
    (item) => item.code === selection.districtCode,
  );
  const ward = district?.wards.find((item) => item.code === selection.wardCode);
  assert.equal(province?.name, 'Thành phố Hồ Chí Minh');
  assert.equal(district?.name, 'Quận 1');
  assert.equal(ward?.name, 'Phường Bến Nghé');
});

test('province-only and district-only values remain valid partial selections', () => {
  const hanoi = resolveVietnamAddress('Hà Nội', provinces);
  assert.ok(hanoi);
  assert.ok(hanoi.provinceCode);
  assert.equal(hanoi.districtCode, '');
  assert.equal(hanoi.wardCode, '');

  const baDinh = resolveVietnamAddress('Quận Ba Đình, Hà Nội', provinces);
  assert.ok(baDinh);
  assert.equal(baDinh.provinceCode, hanoi.provinceCode);
  assert.ok(baDinh.districtCode);
  assert.equal(baDinh.wardCode, '');
});

test('non-Vietnam locations can keep the manual-entry path', () => {
  assert.equal(resolveVietnamAddress('Singapore', provinces), null);
});

test('address composition keeps the selected levels in postal order', () => {
  assert.equal(
    composeVietnamAddress(
      'Thành phố Hồ Chí Minh',
      'Quận 1',
      'Phường Bến Nghé',
    ),
    'Phường Bến Nghé, Quận 1, Thành phố Hồ Chí Minh',
  );
  assert.equal(composeVietnamAddress('Thành phố Hồ Chí Minh', 'Quận 1'), 'Quận 1, Thành phố Hồ Chí Minh');
  assert.equal(composeVietnamAddress('Thành phố Hồ Chí Minh'), 'Thành phố Hồ Chí Minh');
});

test('malformed address payloads are rejected before rendering selectors', () => {
  assert.throws(() => parseVietnamProvinceData([]), /invalid/);
  assert.throws(() => parseVietnamProvinceData([{ name: 'Hà Nội' }]), /invalid/);
});
