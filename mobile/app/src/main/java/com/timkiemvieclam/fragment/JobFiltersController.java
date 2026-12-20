package com.timkiemvieclam.fragment;


/**
 * Điều phối trạng thái lọc của màn hình tìm việc.
 *
 * Lớp này chuyển tiêu chí hiện tại vào hộp lọc và nhận lựa chọn trả về; JobsFragment
 * vẫn là nơi sở hữu truy vấn, danh sách kết quả và cập nhật chế độ hiển thị.
 */
final class JobFiltersController {
    private final JobsFragment owner;
    JobFiltersController(JobsFragment owner) { this.owner = owner; }

    void updateFilterButton() {
        // Số tiêu chí đang bật chỉ dùng làm mô tả trợ năng; vị trí không tính nếu đang ở trạng thái “tất cả”.
        if (owner.filterButton == null) return;
        int count = 0;
        String location = owner.locationSearch == null ? "Tất cả địa điểm"
                : owner.locationSearch.getText().toString().trim();
        if (!location.isEmpty() && !"Tất cả địa điểm".equals(location)) count++;
        if (!owner.selectedJobType.isEmpty() || !owner.selectedArrangement.isEmpty()) count++;
        if (!owner.selectedIndustry.isEmpty()) count++;
        if (!owner.selectedExperience.isEmpty()) count++;
        if (!owner.selectedAmountMin.isEmpty() || !owner.selectedAmountMax.isEmpty()) count++;
        owner.filterButton.setContentDescription(count == 0 ? "Bộ lọc việc làm" : "Bộ lọc việc làm, " + count + " tiêu chí đang bật");
    }

    void showFilters() {
        // Sao chép trạng thái hiện tại để hộp lọc mở ra đúng lựa chọn đang áp dụng.
        JobFilterDialog.Selection current = new JobFilterDialog.Selection();
        current.jobType = owner.selectedJobType;
        current.arrangement = owner.selectedArrangement;
        current.currency = owner.selectedCurrency;
        current.industry = owner.selectedIndustry;
        current.experience = owner.selectedExperience;
        current.amountMin = owner.selectedAmountMin;
        current.amountMax = owner.selectedAmountMax;
        current.location = owner.locationSearch == null
                ? "Tất cả địa điểm" : owner.locationSearch.getText().toString();
        new JobFilterDialog(owner.requireContext()).show(owner.availableIndustries,
                owner.availableLocations, current,
                new JobFilterDialog.Listener() {
                    @Override public void onReset() {
                        // Xóa đồng bộ toàn bộ tiêu chí, đưa màn hình về kết quả mặc định và tải lại dữ liệu.
                        owner.locationSearch.setText("Tất cả địa điểm");
                        owner.selectedJobType = "";
                        owner.selectedArrangement = "";
                        owner.selectedCurrency = "";
                        owner.selectedIndustry = "";
                        owner.selectedExperience = "";
                        owner.selectedAmountMin = "";
                        owner.selectedAmountMax = "";
                        owner.resultsMode = true;
                        owner.updateScreenMode();
                        owner.updateFilterButton();
                        owner.loadJobs(owner.search.getText().toString().trim());
                    }

                    @Override public void onApply(JobFilterDialog.Selection selection) {
                        // Chỉ khi người dùng áp dụng mới thay trạng thái tìm kiếm và phát sinh truy vấn mới.
                        owner.locationSearch.setText(selection.location);
                        owner.selectedJobType = selection.jobType;
                        owner.selectedArrangement = selection.arrangement;
                        owner.selectedCurrency = selection.currency;
                        owner.selectedIndustry = selection.industry;
                        owner.selectedExperience = selection.experience;
                        owner.selectedAmountMin = selection.amountMin;
                        owner.selectedAmountMax = selection.amountMax;
                        owner.resultsMode = true;
                        owner.updateFilterButton();
                        owner.updateScreenMode();
                        owner.loadJobs(owner.search.getText().toString().trim());
                    }
                });
    }
}
