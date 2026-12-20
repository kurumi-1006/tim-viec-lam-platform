package com.timkiemvieclam.fragment;


import com.timkiemvieclam.activity.JobSearchActivity;
import android.os.Bundle;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.EditText;
import android.widget.ImageButton;
import android.widget.ListView;
import android.widget.LinearLayout;
import android.widget.TextView;
import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.fragment.app.Fragment;
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout;
import com.android.volley.VolleyError;
import com.timkiemvieclam.R;
import com.timkiemvieclam.activity.MainActivity;
import com.timkiemvieclam.activity.ActivityHistoryActivity;
import com.timkiemvieclam.adapter.JobAdapter;
import com.timkiemvieclam.helper.SkeletonLoadingView;
import com.timkiemvieclam.helper.AppFeedback;
import com.timkiemvieclam.model.Job;
import com.timkiemvieclam.network.ApiClient;
import com.timkiemvieclam.network.SessionStore;
import java.util.ArrayList;
import java.util.List;

/**
 * Tab Việc làm điều phối tìm kiếm công khai; quyền xem và quyền tương tác được kiểm tra riêng.
 */
public class JobsFragment extends Fragment {
    // Khóa arguments và trạng thái vòng đời; giữ điều kiện tìm kiếm khi Android tái tạo Fragment.
    private static final String ARG_INITIAL_QUERY = "initial_query";
    private static final String STATE_QUERY = "jobs_query";
    private static final String STATE_LOCATION = "jobs_location";
    private static final String STATE_JOB_TYPE = "jobs_type";
    private static final String STATE_ARRANGEMENT = "jobs_arrangement";
    private static final String STATE_CURRENCY = "jobs_currency";
    private static final String STATE_AMOUNT_MIN = "jobs_amount_min";
    private static final String STATE_AMOUNT_MAX = "jobs_amount_max";
    private static final String STATE_INDUSTRY = "jobs_industry";
    private static final String STATE_EXPERIENCE = "jobs_experience";
    // Adapter và danh sách kết quả được chia sẻ với controller để cập nhật UI mà không gọi lại findViewById.
    JobAdapter adapter;
    final List<Job> visibleJobs = new ArrayList<>();
    // Hai ô nhập độc lập: từ khóa công việc và địa điểm; không gộp để có thể lọc từng tiêu chí.
    EditText search;
    EditText locationSearch;
    // Nhãn kết quả và tiêu đề được đổi theo chế độ trang đích/tìm kiếm.
    TextView caption, heading;
    // Trạng thái rỗng có thể hiển thị lỗi, không có kết quả hoặc yêu cầu đăng nhập tùy luồng.
    private View emptyState;
    private TextView emptyTitle, emptyMessage;
    Button emptyAction;
    // Các nút thao tác của màn tìm kiếm; nút tạo tin chỉ xuất hiện theo vai trò/quyền được phép.
    Button createJobButton;
    ImageButton filterButton;
    private ImageButton savedJobsButton;
    private Button searchButton;
    TextView resultsCount;
    TextView resultsLocation;
    TextView searchSubtitle;
    private View searchLanding, resultsSummary, resultsToolbar;
    private LinearLayout loadingSkeleton;
    private ListView jobsList;
    private SwipeRefreshLayout refreshLayout;
    // Phân biệt trang giới thiệu tìm việc với trang kết quả; tìm từ Home mở thẳng chế độ kết quả.
    boolean resultsMode;
    // Tập lựa chọn được API trả về hoặc đang áp dụng vào truy vấn hiện tại.
    final List<String> availableLocations = new ArrayList<>();
    final List<String> availableIndustries = new ArrayList<>();
    String selectedJobType = "";
    String selectedArrangement = "";
    String selectedCurrency = "";
    String selectedAmountMin = "";
    String selectedAmountMax = "";
    String selectedIndustry = "";
    String selectedExperience = "";

    /** Tạo luồng tìm kiếm công khai, không bật gate cấu hình gợi ý cá nhân hóa. */
    public static JobsFragment newPublicSearch(String query) {
        JobsFragment fragment = new JobsFragment();
        Bundle args = new Bundle();
        args.putString(ARG_INITIAL_QUERY, query == null ? "" : query);
        fragment.setArguments(args);
        return fragment;
    }

    /** Nhận từ khóa từ nơi điều hướng rồi tải kết quả tương ứng. */
    public void openWith(String query) {
        resultsMode = true;
        if (search != null) {
            search.setText(query == null ? "" : query);
            updateScreenMode();
            loadJobs(search.getText().toString().trim());
        }
    }

    /** Đưa con trỏ vào ô tìm kiếm và giữ nguyên truy vấn do màn hình gọi truyền vào. */
    public void openSearchInput(String query) {
        // Tìm kiếm bắt đầu từ Trang chủ dùng chung danh sách công khai của tab Việc làm.
        resultsMode = true;
        if (search == null) return;
        search.setText(query == null ? "" : query);
        updateScreenMode();
        loadJobs(search.getText().toString().trim());
        search.postDelayed(() -> {
            if (!isAdded() || search == null || !search.isShown()) return;
            search.requestFocus();
            search.requestFocusFromTouch();
            search.setSelection(search.getText().length());
            android.view.inputmethod.InputMethodManager keyboard = (android.view.inputmethod.InputMethodManager)
                    requireContext().getSystemService(android.content.Context.INPUT_METHOD_SERVICE);
            if (keyboard != null) keyboard.showSoftInput(search,
                    android.view.inputmethod.InputMethodManager.SHOW_IMPLICIT);
        }, 200);
    }

    @Nullable @Override public View onCreateView(@NonNull LayoutInflater inflater, @Nullable ViewGroup container, @Nullable Bundle state) {
        if (state != null) {
            resultsMode = true;
            selectedJobType = state.getString(STATE_JOB_TYPE, "");
            selectedArrangement = state.getString(STATE_ARRANGEMENT, "");
            selectedCurrency = state.getString(STATE_CURRENCY, "");
            selectedAmountMin = state.getString(STATE_AMOUNT_MIN, "");
            selectedAmountMax = state.getString(STATE_AMOUNT_MAX, "");
            selectedIndustry = state.getString(STATE_INDUSTRY, "");
            selectedExperience = state.getString(STATE_EXPERIENCE, "");
        }
        View view = inflater.inflate(R.layout.fragment_jobs, container, false);
        refreshLayout = view.findViewById(R.id.jobs_refresh);
        refreshLayout.setColorSchemeResources(R.color.accent);
        heading = view.findViewById(R.id.jobs_heading);
        search = view.findViewById(R.id.search_input);
        locationSearch = view.findViewById(R.id.location_input);
        if (state != null) {
            search.setText(state.getString(STATE_QUERY, ""));
            locationSearch.setText(state.getString(STATE_LOCATION, "Tất cả địa điểm"));
        }
        ListView list = view.findViewById(R.id.jobs_list);
        jobsList = list;
        refreshLayout.setOnChildScrollUpCallback((parent, child) ->
                jobsList != null && jobsList.canScrollVertically(-1));
        refreshLayout.setOnRefreshListener(() ->
                loadJobs(search == null ? "" : search.getText().toString().trim(), false));
        searchButton = view.findViewById(R.id.search_button);
        filterButton = view.findViewById(R.id.filter_button);
        savedJobsButton = view.findViewById(R.id.saved_jobs_button);
        View back = view.findViewById(R.id.back_to_search);
        searchLanding = view.findViewById(R.id.search_landing);
        resultsToolbar = view.findViewById(R.id.results_toolbar);
        loadingSkeleton = view.findViewById(R.id.jobs_loading_skeleton);
        resultsSummary = view.findViewById(R.id.results_summary);
        searchSubtitle = view.findViewById(R.id.search_subtitle);
        resultsCount = view.findViewById(R.id.results_count);
        resultsLocation = view.findViewById(R.id.results_location);
        createJobButton = view.findViewById(R.id.create_job_button);
        caption = view.findViewById(R.id.list_caption);
        emptyState = view.findViewById(R.id.jobs_empty_state);
        emptyTitle = view.findViewById(R.id.jobs_empty_title);
        emptyMessage = view.findViewById(R.id.jobs_empty_message);
        emptyAction = view.findViewById(R.id.jobs_empty_action);
        list.setEmptyView(emptyState);
        emptyAction.setOnClickListener(v -> loadJobs(search.getText().toString().trim()));
        createJobButton.setVisibility(View.GONE);
        heading.setText("Tìm công việc phù hợp");
        interactionController = new JobInteractionController(this);
        adapter = new JobAdapter(requireContext(), visibleJobs, this::toggleSaved, this::showJob);
        list.setAdapter(adapter);
        searchButton.setOnClickListener(v -> {
            resultsMode = true;
            updateScreenMode();
            loadJobs(search.getText().toString().trim());
        });
        filterButton.setOnClickListener(v -> showFilters());
        savedJobsButton.setVisibility(View.VISIBLE);
        savedJobsButton.setOnClickListener(v -> {
            if (SessionStore.accessToken(requireContext()).isEmpty()) {
                promptLogin("xem việc làm đã lưu");
                return;
            }
            if (getActivity() instanceof MainActivity) {
                ((MainActivity) requireActivity()).openSavedJobs();
                return;
            }
            android.content.Intent intent = new android.content.Intent(requireContext(),
                    ActivityHistoryActivity.class);
            intent.putExtra(ActivityHistoryActivity.EXTRA_SECTION, "saved");
            startActivity(intent);
        });
        back.setVisibility(getActivity() instanceof com.timkiemvieclam.activity.JobSearchActivity ? View.VISIBLE : View.GONE);
        back.setOnClickListener(v -> {
            if (getActivity() instanceof com.timkiemvieclam.activity.JobSearchActivity) {
                requireActivity().finish();
                return;
            }
            if (getActivity() instanceof MainActivity) {
                ((MainActivity) getActivity()).openHome();
            }
        });
        locationSearch.setOnClickListener(v -> showLocationPicker());
        search.setOnEditorActionListener((text, actionId, event) -> {
            if (actionId == android.view.inputmethod.EditorInfo.IME_ACTION_SEARCH
                    || actionId == android.view.inputmethod.EditorInfo.IME_ACTION_DONE) {
                resultsMode = true;
                updateScreenMode();
                loadJobs(search.getText().toString().trim());
                ((android.view.inputmethod.InputMethodManager) requireContext().getSystemService(android.content.Context.INPUT_METHOD_SERVICE))
                        .hideSoftInputFromWindow(search.getWindowToken(), 0);
                return true;
            }
            return false;
        });
        if (state == null) locationSearch.setText("Tất cả địa điểm");
        Bundle args = getArguments();
        if (state == null) {
            resultsMode = true;
            if (args != null) search.setText(args.getString(ARG_INITIAL_QUERY, ""));
        }
        updateScreenMode();
        return view;
    }

    @Override public void onViewCreated(@NonNull View view, @Nullable Bundle state) {
        super.onViewCreated(view, state);
        loadJobs(search.getText().toString().trim());
    }

    @Override public void onSaveInstanceState(@NonNull Bundle outState) {
        outState.putString(STATE_QUERY, search == null ? "" : search.getText().toString());
        outState.putString(STATE_LOCATION, locationSearch == null ? "Tất cả địa điểm" : locationSearch.getText().toString());
        outState.putString(STATE_JOB_TYPE, selectedJobType);
        outState.putString(STATE_ARRANGEMENT, selectedArrangement);
        outState.putString(STATE_CURRENCY, selectedCurrency);
        outState.putString(STATE_AMOUNT_MIN, selectedAmountMin);
        outState.putString(STATE_AMOUNT_MAX, selectedAmountMax);
        outState.putString(STATE_INDUSTRY, selectedIndustry);
        outState.putString(STATE_EXPERIENCE, selectedExperience);
        super.onSaveInstanceState(outState);
    }

    @Override public void onDestroyView() {
        refreshLayout = null;
        jobsList = null;
        super.onDestroyView();
    }

    private boolean hasResumed;

    @Override public void onResume() {
        super.onResume();
        if (hasResumed && adapter != null && search != null) {
            loadJobs(search.getText().toString().trim());
        }
        hasResumed = true;
    }

    /** Nút quay lại từ luồng tìm kiếm về Trang chủ; tab Việc làm vẫn giữ chế độ kết quả công khai. */
    public boolean handleBackPress() {
        if (!isAdded()) return false;
        if (getActivity() instanceof com.timkiemvieclam.activity.JobSearchActivity) {
            requireActivity().finish();
            return true;
        }
        if (getActivity() instanceof MainActivity) {
            ((MainActivity) getActivity()).openHome();
            return true;
        }
        return false;
    }

    void updateScreenMode() {
        if (searchLanding == null) return;
        searchLanding.setVisibility(resultsMode ? View.GONE : View.VISIBLE);
        resultsToolbar.setVisibility(View.VISIBLE);
        resultsSummary.setVisibility(resultsMode ? View.VISIBLE : View.GONE);
        caption.setVisibility(resultsMode ? View.GONE : View.VISIBLE);
        searchButton.setVisibility(resultsMode ? View.GONE : View.VISIBLE);
        if (jobsList != null) {
            jobsList.setVisibility(View.VISIBLE);
            emptyState.setVisibility(View.VISIBLE);
        }
    }
    private void showLocationPicker() {
        JobLocationPickerDialog.show(requireContext(), JobLocationPickerDialog.VIETNAM_PROVINCES, availableLocations,
                locationSearch.getText().toString(), location -> {
                    locationSearch.setText(location);
                    if (resultsMode) loadJobs(search.getText().toString().trim());
                });
    }
    private JobResultsController resultsController;
    void loadJobs(String query) { loadJobs(query, true); }
    void loadJobs(String query, boolean showLoading) {
        if (resultsController == null) resultsController = new JobResultsController(this);
        resultsController.loadJobs(query, showLoading);
    }

    void finishPullToRefresh() {
        if (refreshLayout != null) refreshLayout.setRefreshing(false);
    }

    void setEmptyState(String title, String message, String action, boolean enabled) {
        if (emptyTitle == null) return;
        hideLoadingSkeleton();
        emptyTitle.setText(title);
        emptyMessage.setText(message);
        emptyAction.setText(action);
        emptyAction.setEnabled(enabled);
    }

    void showLoadingSkeleton() {
        if (loadingSkeleton == null) return;
        emptyState.setVisibility(View.GONE);
        jobsList.setVisibility(View.GONE);
        loadingSkeleton.setVisibility(View.VISIBLE);
        SkeletonLoadingView.show(loadingSkeleton, 5, false);
    }

    void hideLoadingSkeleton() {
        if (loadingSkeleton == null) return;
        loadingSkeleton.setVisibility(View.GONE);
        if (jobsList != null) jobsList.setVisibility(View.VISIBLE);
    }

    void updateFilterButton() { if (filtersController == null) filtersController = new JobFiltersController(this); filtersController.updateFilterButton(); }

    private JobFiltersController filtersController;
    void showFilters() { if (filtersController == null) filtersController = new JobFiltersController(this); filtersController.showFilters(); }

    void loadSavedFlags() { if (interactionController != null) interactionController.loadSavedFlags(); }

    private JobInteractionController interactionController;
    private void showJob(Job job) { if (interactionController != null) interactionController.showJob(job); }
    private void toggleSaved(Job job) { if (interactionController != null) interactionController.toggleSaved(job); }
    void promptLogin(String action) { if (interactionController != null) interactionController.promptLogin(action); }

    void showError(String prefix, VolleyError error) {
        if (caption != null && (error == null || error.networkResponse == null)) caption.setText("Không thể kết nối. Vui lòng kiểm tra mạng và thử lại.");
        toast(prefix + ". " + ApiClient.errorMessage(error));
    }
    void toast(String message) { if (isAdded() && getView() != null) AppFeedback.show(getView(), message); }
}
