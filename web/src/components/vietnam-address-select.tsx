'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  composeVietnamAddress,
  extractVietnamAddressDetail,
  parseVietnamProvinceData,
  resolveVietnamAddress,
} from '@/lib/vietnam-address-model';
import type { VietnamProvince } from '@/lib/vietnam-address-model';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

let provincesRequest: Promise<VietnamProvince[]> | undefined;

function loadVietnamProvinces() {
  if (!provincesRequest) {
    provincesRequest = fetch('/data/vietnam-provinces.json', {
      cache: 'force-cache',
    })
      .then(async (response) => {
        if (!response.ok) throw new Error('Vietnam address data is unavailable');
        const data: unknown = await response.json();
        return parseVietnamProvinceData(data);
      })
      .catch((error: unknown) => {
        provincesRequest = undefined;
        throw error;
      });
  }
  return provincesRequest;
}

export function VietnamAddressSelect({
  id,
  value,
  onChange,
  locale = 'vi',
  maxLength = 180,
  includeDetails = false,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  locale?: string;
  maxLength?: number;
  includeDetails?: boolean;
}) {
  const baseId = id;
  const en = locale === 'en';
  const [provinces, setProvinces] = useState<VietnamProvince[]>([]);
  const [manualEntry, setManualEntry] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [loadAttempt, setLoadAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    void loadVietnamProvinces()
      .then((items) => {
        if (active) {
          setProvinces(items);
          setLoadError(false);
          setIsLoading(false);
        }
      })
      .catch(() => {
        if (active) {
          setLoadError(true);
          setIsLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [loadAttempt]);

  const resolvedAddress = provinces.length
    ? resolveVietnamAddress(value, provinces)
    : null;
  const provinceCode = manualEntry ? '' : resolvedAddress?.provinceCode ?? '';
  const districtCode = manualEntry ? '' : resolvedAddress?.districtCode ?? '';
  const wardCode = manualEntry ? '' : resolvedAddress?.wardCode ?? '';
  const addressDetail =
    includeDetails && provinces.length
      ? extractVietnamAddressDetail(value, provinces)
      : '';
  const usesManualEntry =
    loadError ||
    manualEntry ||
    (Boolean(value.trim()) && provinces.length > 0 && !resolvedAddress);
  const selectedProvince = provinces.find((item) => item.code === provinceCode);
  const selectedDistrict = selectedProvince?.districts.find(
    (item) => item.code === districtCode,
  );

  const labels = en
    ? {
        province: 'Province / city',
        location: 'Location',
        district: 'District',
        ward: 'Ward',
        chooseProvince: 'Choose province or city',
        chooseDistrict: 'Choose district',
        chooseWard: 'Choose ward',
        clear: 'Clear selection',
        other: 'Enter a different location',
        vietnam: 'Choose a Vietnam address',
        loading: 'Loading address list…',
        unavailable: 'Address list unavailable. Enter a location manually.',
        retry: 'Try loading the address list again',
        placeholder: 'City, province, or address',
        detail: 'Detailed address (optional)',
        detailPlaceholder: 'House number, street, building, floor…',
        detailHint: 'Add a house number, street name, or building if useful.',
      }
    : {
        province: 'Tỉnh / thành phố',
        location: 'Địa điểm',
        district: 'Quận / huyện',
        ward: 'Phường / xã',
        chooseProvince: 'Chọn tỉnh hoặc thành phố',
        chooseDistrict: 'Chọn quận hoặc huyện',
        chooseWard: 'Chọn phường hoặc xã',
        clear: 'Bỏ chọn',
        other: 'Nhập địa điểm khác',
        vietnam: 'Chọn địa chỉ tại Việt Nam',
        loading: 'Đang tải danh sách địa chỉ…',
        unavailable: 'Không tải được danh sách. Hãy nhập địa điểm thủ công.',
        retry: 'Thử tải lại danh sách địa chỉ',
        placeholder: 'Thành phố, tỉnh hoặc địa chỉ',
        detail: 'Địa chỉ chi tiết (không bắt buộc)',
        detailPlaceholder: 'Số nhà, tên đường, tòa nhà, tầng…',
        detailHint: 'Có thể nhập số nhà, tên đường hoặc tên tòa nhà.',
      };

  if (usesManualEntry) {
    return (
      <div className="space-y-2">
        <Label htmlFor={baseId}>{labels.location}</Label>
        <Input
          id={baseId}
          maxLength={maxLength}
          placeholder={labels.placeholder}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
        {loadError && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <p className="text-xs text-muted-foreground" role="status">
              {isLoading ? labels.loading : labels.unavailable}
            </p>
            <Button
              className="h-auto px-0 text-xs"
              onClick={() => {
                setIsLoading(true);
                setLoadAttempt((attempt) => attempt + 1);
              }}
              disabled={isLoading}
              size="sm"
              type="button"
              variant="link"
            >
              {labels.retry}
            </Button>
          </div>
        )}
        {!loadError && provinces.length > 0 && (
          <Button
            className="h-auto px-0 text-xs"
            onClick={() => {
              onChange('');
              setManualEntry(false);
            }}
            size="sm"
            type="button"
            variant="link"
          >
            {labels.vietnam}
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="min-w-0 space-y-2">
          <Label htmlFor={`${baseId}-province`}>{labels.province}</Label>
          <Select
            disabled={!provinces.length}
            value={provinceCode}
            onValueChange={(code) => {
              if (code === '__clear__') {
                setManualEntry(false);
                onChange('');
                return;
              }
              const province = provinces.find((item) => item.code === code);
              onChange(composeVietnamAddress(province?.name, undefined, undefined, addressDetail));
            }}
          >
            <SelectTrigger className="w-full" id={`${baseId}-province`}>
              <SelectValue placeholder={provinces.length ? labels.chooseProvince : labels.loading} />
            </SelectTrigger>
            <SelectContent position="popper" align="start">
              {provinceCode && <SelectItem value="__clear__">{labels.clear}</SelectItem>}
              {provinces.map((province) => (
                <SelectItem key={province.code} value={province.code}>
                  {province.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="min-w-0 space-y-2">
          <Label htmlFor={`${baseId}-district`}>{labels.district}</Label>
          <Select
            disabled={!selectedProvince}
            value={districtCode}
            onValueChange={(code) => {
              if (code === '__clear__') {
                onChange(composeVietnamAddress(selectedProvince?.name, undefined, undefined, addressDetail));
                return;
              }
              const district = selectedProvince?.districts.find(
                (item) => item.code === code,
              );
              onChange(
                composeVietnamAddress(selectedProvince?.name, district?.name, undefined, addressDetail),
              );
            }}
          >
            <SelectTrigger className="w-full" id={`${baseId}-district`}>
              <SelectValue placeholder={labels.chooseDistrict} />
            </SelectTrigger>
            <SelectContent position="popper" align="start">
              {districtCode && <SelectItem value="__clear__">{labels.clear}</SelectItem>}
              {selectedProvince?.districts.map((district) => (
                <SelectItem key={district.code} value={district.code}>
                  {district.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="min-w-0 space-y-2">
          <Label htmlFor={`${baseId}-ward`}>{labels.ward}</Label>
          <Select
            disabled={!selectedDistrict}
            value={wardCode}
            onValueChange={(code) => {
              if (code === '__clear__') {
                onChange(
                  composeVietnamAddress(
                    selectedProvince?.name,
                    selectedDistrict?.name,
                    undefined,
                    addressDetail,
                  ),
                );
                return;
              }
              const ward = selectedDistrict?.wards.find(
                (item) => item.code === code,
              );
              onChange(
                composeVietnamAddress(
                  selectedProvince?.name,
                  selectedDistrict?.name,
                  ward?.name,
                  addressDetail,
                ) || value,
              );
            }}
          >
            <SelectTrigger className="w-full" id={`${baseId}-ward`}>
              <SelectValue placeholder={labels.chooseWard} />
            </SelectTrigger>
            <SelectContent position="popper" align="start">
              {wardCode && <SelectItem value="__clear__">{labels.clear}</SelectItem>}
              {selectedDistrict?.wards.map((ward) => (
                <SelectItem key={ward.code} value={ward.code}>
                  {ward.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      {includeDetails && (
        <div className="space-y-2">
          <Label htmlFor={`${baseId}-detail`}>{labels.detail}</Label>
          <Input
            id={`${baseId}-detail`}
            disabled={!selectedProvince}
            maxLength={Math.max(
              0,
              maxLength -
                composeVietnamAddress(
                  selectedProvince?.name,
                  selectedDistrict?.name,
                  selectedDistrict?.wards.find((item) => item.code === wardCode)?.name,
                ).length -
                2,
            )}
            placeholder={labels.detailPlaceholder}
            value={addressDetail}
            onChange={(event) =>
              onChange(
                composeVietnamAddress(
                  selectedProvince?.name,
                  selectedDistrict?.name,
                  selectedDistrict?.wards.find((item) => item.code === wardCode)?.name,
                  event.target.value,
                ),
              )
            }
          />
          <p className="text-xs text-muted-foreground">{labels.detailHint}</p>
        </div>
      )}
      <Button
        className="h-auto px-0 text-xs"
        onClick={() => setManualEntry(true)}
        size="sm"
        type="button"
        variant="link"
      >
        {labels.other}
      </Button>
    </div>
  );
}
