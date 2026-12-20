package com.timkiemvieclam.fragment;

import android.os.Bundle;
import android.content.res.ColorStateList;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.ArrayAdapter;
import android.widget.Button;
import android.widget.ListView;
import android.widget.LinearLayout;
import android.widget.TextView;
import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.fragment.app.Fragment;
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout;
import com.google.android.material.button.MaterialButton;
import com.android.volley.Request;
import com.timkiemvieclam.R;
import com.timkiemvieclam.activity.MainActivity;
import com.timkiemvieclam.activity.ActivityHistoryActivity;
import com.timkiemvieclam.helper.SkeletonLoadingView;
import com.timkiemvieclam.helper.AppFeedback;
import com.timkiemvieclam.model.Job;
import com.timkiemvieclam.network.ApiClient;
import com.timkiemvieclam.network.SessionStore;
import org.json.JSONArray;
import org.json.JSONObject;
import java.util.ArrayList;
import java.util.List;

/**
 * Dùng chung tải dữ liệu và danh sách cho lịch sử ứng tuyển, việc đã lưu và các mục hoạt động.
 * Fragment con giữ layout riêng; lớp này chọn section và chuyển thao tác tới controller tương ứng.
 */
public class ActivityFragment extends Fragment {
    // Khóa Intent argument xác định section ban đầu của Fragment con.
    public static final String ARG_SECTION = "activity_section";
    // Khóa Bundle giữ section để Android không đưa người dùng về danh sách khác khi xoay máy.
    private static final String STATE_SECTION = "activity_current_section";
    // Khóa Bundle giữ bộ lọc ứng tuyển đang chọn.
    private static final String STATE_APPLICATION_FILTER = "activity_application_filter";
    // Các nhóm lọc trạng thái trình bày trên UI; giá trị là mã nội bộ, không phải nhãn hiển thị.
    private static final String[] APPLICATION_FILTERS = {"ALL", "IN_PROGRESS", "INTERVIEW", "RESULT"};
    // Các chuỗi để ArrayAdapter hiển thị; luôn được đồng bộ với records ở cùng vị trí.
    final List<String> rows = new ArrayList<>();
    // JSON hồ sơ ứng tuyển để controller mở chi tiết hoặc rút đơn không cần tải lại từng hàng.
    final List<JSONObject> records = new ArrayList<>();
    // Danh sách gốc từ API; lọc giao diện không xóa mất những hồ sơ ngoài bộ lọc hiện tại.
    private final List<JSONObject> allApplications = new ArrayList<>();
    // Adapter vẽ chuỗi rows; logic trạng thái vẫn nằm ở ActivityRecordController/API.
    ArrayAdapter<String> adapter;
    // Phân biệt đơn ứng tuyển với việc đã lưu để cùng một khung hiển thị nhiều section.
    private String section = "applications";
    // Tiêu đề chỉ hiện trên section đã lưu theo thiết kế bố cục hiện tại.
    TextView heading;
    // Các view trạng thái, bộ lọc và danh sách được gắn từ layout do subclass chọn.
    private View applicationStatusFilter;
    private Button[] applicationFilterButtons;
    private String applicationFilter = "ALL";
    private ListView activityList;
    private View activityEmptyState;
    private LinearLayout activityLoadingSkeleton;
    private TextView activityEmptyMessage;
    private Button activityEmptyAction;
    private SwipeRefreshLayout refreshLayout;

    /** Tạo Fragment con phù hợp section để dùng layout riêng nhưng giữ chung nghiệp vụ danh sách. */
    public static Fragment newInstance(String section) {
        String safeSection = section == null ? "applications" : section.trim().toLowerCase(java.util.Locale.ROOT);
        ActivityFragment fragment;
        switch (safeSection) {
            case "saved": fragment = new SavedJobsActivityFragment(); break;
            default: fragment = new ApplicationsActivityFragment(); safeSection = "applications"; break;
        }
        Bundle args = new Bundle();
        args.putString(ARG_SECTION, safeSection);
        fragment.setArguments(args);
        return fragment;
    }

    /** Cho phép subclass chọn XML riêng, nhờ vậy danh sách đã lưu và ứng tuyển giữ bố cục độc lập. */
    protected int screenLayoutResource() { return R.layout.fragment_activity; }

    @Override public void onCreate(@Nullable Bundle state) {
        super.onCreate(state);
        if (state != null) {
            section = state.getString(STATE_SECTION, getArguments() == null ? "applications" : getArguments().getString(ARG_SECTION, "applications"));
            applicationFilter = normalizeApplicationFilter(state.getString(STATE_APPLICATION_FILTER, "ALL"));
        } else if (getArguments() != null) {
            section = getArguments().getString(ARG_SECTION, "applications");
        }
    }

    @Override public void onSaveInstanceState(@NonNull Bundle outState) {
        outState.putString(STATE_SECTION, section);
        outState.putString(STATE_APPLICATION_FILTER, applicationFilter);
        super.onSaveInstanceState(outState);
    }

    @Nullable @Override public View onCreateView(@NonNull LayoutInflater inflater, @Nullable ViewGroup container, @Nullable Bundle state) {
        View view = inflater.inflate(screenLayoutResource(), container, false);
        refreshLayout = view.findViewById(R.id.activity_refresh);
        refreshLayout.setColorSchemeResources(R.color.accent);
        heading = view.findViewById(R.id.activity_heading);
        boolean savedJobs = "saved".equals(section);
        heading.setVisibility(savedJobs ? View.VISIBLE : View.GONE);
        if (savedJobs) {
            heading.setText("Việc làm đã lưu");
            heading.setTextSize(18);
        }
        view.findViewById(R.id.activity_subtitle).setVisibility(View.GONE);
        applicationStatusFilter = view.findViewById(R.id.application_status_filter);
        applicationFilterButtons = new Button[] {
                view.findViewById(R.id.application_filter_all), view.findViewById(R.id.application_filter_progress),
                view.findViewById(R.id.application_filter_interview), view.findViewById(R.id.application_filter_result)
        };
        for (int i = 0; i < applicationFilterButtons.length; i++) {
            final String filter = APPLICATION_FILTERS[i];
            applicationFilterButtons[i].setOnClickListener(v -> selectApplicationFilter(filter));
        }
        activityList = view.findViewById(R.id.activity_list);
        refreshLayout.setOnChildScrollUpCallback((parent, child) ->
                activityList != null && activityList.canScrollVertically(-1));
        refreshLayout.setOnRefreshListener(() -> refresh(true));
        activityLoadingSkeleton = view.findViewById(R.id.activity_loading_skeleton);
        activityEmptyState = view.findViewById(R.id.activity_empty_state);
        activityEmptyMessage = view.findViewById(R.id.activity_empty_message);
        activityEmptyAction = view.findViewById(R.id.activity_empty_action);
        activityEmptyAction.setOnClickListener(v -> {
            if (getActivity() instanceof MainActivity) {
                if (SessionStore.accessToken(requireContext()).isEmpty()) ((MainActivity) requireActivity()).openProfilePage();
                else ((MainActivity) requireActivity()).openJobs("");
            } else if (getActivity() instanceof ActivityHistoryActivity) {
                requireActivity().finish();
            }
        });
        adapter = new ArrayAdapter<String>(requireContext(), R.layout.row_activity, R.id.activity_row_text, rows) {
            @NonNull @Override public View getView(int position, @Nullable View convertView, @NonNull ViewGroup parent) {
                if (!"saved".equals(section) || position >= records.size()) {
                    return super.getView(position, convertView, parent);
                }
                View item = LayoutInflater.from(requireContext()).inflate(R.layout.row_saved_job, parent, false);
                Job job = new Job(records.get(position));
                job.saved = true;
                ((TextView) item.findViewById(R.id.saved_job_title)).setText(job.title);
                ((TextView) item.findViewById(R.id.saved_job_company)).setText(join(company(records.get(position)), job.location));
                ((TextView) item.findViewById(R.id.saved_job_pay)).setText(join(job.pay, job.type));
                item.findViewById(R.id.saved_job_details).setOnClickListener(v -> loadSavedDetails(job));
                item.findViewById(R.id.saved_job_remove).setOnClickListener(v -> removeSavedJob(job));
                item.setOnClickListener(v -> loadSavedDetails(job));
                return item;
            }
        };
        activityList.setAdapter(adapter);
        activityList.setOnItemClickListener((parent, row, position, id) -> {
            if (SessionStore.accessToken(requireContext()).isEmpty()) {
                if (getActivity() instanceof MainActivity) ((MainActivity) requireActivity()).openProfilePage();
                else requireActivity().finish();
                return;
            }
            if (position >= records.size()) return;
            JSONObject record = records.get(position);
            if ("saved".equals(section)) loadSavedDetails(new Job(record));
            else if ("applications".equals(section)) showApplication(record);
        });
        refresh(false); return view;
    }
    @Override public void onResume() { super.onResume(); refresh(false); }

    void refresh() { refresh(false); }

    private void refresh(boolean preserveContent) {
        if (adapter == null) return;
        configureSectionButtons();
        if (!preserveContent) {
            rows.clear(); records.clear(); adapter.notifyDataSetChanged();
            showList();
        }
        if (SessionStore.accessToken(requireContext()).isEmpty()) {
            heading.setText("Việc làm đã ứng tuyển");
            showEmpty("Đăng nhập để theo dõi việc làm đã ứng tuyển và các hoạt động của bạn.", "Đăng nhập ngay");
            finishPullToRefresh();
            return;
        }
        if (!preserveContent) showLoadingSkeleton();
        if ("saved".equals(section)) loadSaved();
        else loadApplications();
    }

    void finishPullToRefresh() {
        if (refreshLayout != null) refreshLayout.setRefreshing(false);
    }

    @Override public void onDestroyView() {
        refreshLayout = null;
        activityList = null;
        super.onDestroyView();
    }

    /** Chỉ hiện bộ lọc trạng thái trong danh sách ứng tuyển, không áp dụng nhầm lên danh sách đã lưu. */
    private void configureSectionButtons() {
        boolean showApplicationFilters = "applications".equals(section);
        applicationStatusFilter.setVisibility(showApplicationFilters ? View.VISIBLE : View.GONE);
        for (int i = 0; i < applicationFilterButtons.length; i++) {
            styleSectionButton(applicationFilterButtons[i], APPLICATION_FILTERS[i].equals(applicationFilter));
        }
    }

    /** Làm rõ lựa chọn đang áp dụng; trạng thái lọc vẫn được lưu riêng bằng applicationFilter. */
    private void styleSectionButton(Button button, boolean selected) {
        int backgroundColor = getResources().getColor(
                selected ? R.color.accent : R.color.card_background);
        int textColor = getResources().getColor(
                selected ? R.color.white : R.color.ink);
        button.setTextColor(textColor);
        button.setBackgroundTintList(ColorStateList.valueOf(backgroundColor));
        if (button instanceof MaterialButton) {
            ((MaterialButton) button).setStrokeColor(ColorStateList.valueOf(
                    getResources().getColor(selected ? R.color.accent : R.color.line)));
        }
    }

    public void openSection(String nextSection) {
        // Dùng lại khung hoạt động cho từng section mà không thêm tab gốc vào thanh điều hướng.
        section = "saved".equals(nextSection) || "notifications".equals(nextSection)
                ? nextSection : "applications";
        refresh();
    }

    /** Cập nhật bộ lọc đơn ứng tuyển và dựng lại danh sách từ dữ liệu gốc đã tải. */
    private void selectApplicationFilter(String nextFilter) {
        applicationFilter = nextFilter;
        configureSectionButtons();
        renderApplications();
    }

    /** Quy các mã trạng thái backend thành nhóm lọc ổn định để giữ tương thích Bundle cũ. */
    private String normalizeApplicationFilter(String savedFilter) {
        if ("SUBMITTED".equals(savedFilter) || "REVIEWING".equals(savedFilter) || "SHORTLISTED".equals(savedFilter)) return "IN_PROGRESS";
        if ("SUITABLE".equals(savedFilter) || "UNSUITABLE".equals(savedFilter)
                || "OFFERED".equals(savedFilter) || "HIRED".equals(savedFilter)
                || "REJECTED".equals(savedFilter) || "WITHDRAWN".equals(savedFilter)) return "RESULT";
        return java.util.Arrays.asList(APPLICATION_FILTERS).contains(savedFilter) ? savedFilter : "ALL";
    }

    /** Hiện trạng thái rỗng/lỗi; nút điều hướng theo yêu cầu đăng nhập hoặc mở tìm việc. */
    void showEmpty(String message, String action) {
        if (activityLoadingSkeleton != null) activityLoadingSkeleton.setVisibility(View.GONE);
        rows.clear(); records.clear();
        activityEmptyMessage.setText(message);
        activityEmptyAction.setText(action);
        activityEmptyAction.setVisibility(action == null || action.isEmpty() ? View.GONE : View.VISIBLE);
        activityEmptyAction.setOnClickListener(v -> {
            if (getActivity() instanceof MainActivity) {
                if (SessionStore.accessToken(requireContext()).isEmpty()) ((MainActivity) requireActivity()).openProfilePage();
                else ((MainActivity) requireActivity()).openJobs("");
            } else if (getActivity() instanceof ActivityHistoryActivity) {
                requireActivity().finish();
            }
        });
        activityList.setVisibility(View.GONE);
        activityEmptyState.setVisibility(View.VISIBLE);
        if (adapter != null) adapter.notifyDataSetChanged();
    }

    /** Chuyển skeleton/empty state về danh sách sau khi có dữ liệu để hiển thị. */
    void showList() {
        if (activityList == null || activityEmptyState == null) return;
        if (activityLoadingSkeleton != null) activityLoadingSkeleton.setVisibility(View.GONE);
        activityList.setVisibility(View.VISIBLE);
        activityEmptyState.setVisibility(View.GONE);
    }

    /** Báo trạng thái tải riêng, tránh nhầm danh sách chưa nhận dữ liệu với kết quả rỗng. */
    private void showLoadingSkeleton() {
        if (activityLoadingSkeleton == null) return;
        activityList.setVisibility(View.GONE);
        activityEmptyState.setVisibility(View.GONE);
        activityLoadingSkeleton.setVisibility(View.VISIBLE);
        SkeletonLoadingView.show(activityLoadingSkeleton, 4, false);
    }

    private SavedJobsController savedJobsController;
    /** Khởi tạo controller lưu việc theo nhu cầu để tránh dựng đối tượng thừa ở section ứng tuyển. */
    private SavedJobsController savedJobs() { if (savedJobsController == null) savedJobsController = new SavedJobsController(this); return savedJobsController; }
    void removeSavedJob(Job job) { savedJobs().removeSavedJob(job); }
    void promptProfile(String action) {
        if (getActivity() instanceof MainActivity) ((MainActivity) requireActivity()).openProfilePage();
        else if (isAdded()) requireActivity().finish();
    }
    /** Chuyển tải danh sách đã lưu sang controller; endpoint trả dữ liệu riêng của người dùng hiện tại. */
    private void loadSaved() { savedJobs().loadSaved(); }
    private void loadSavedDetails(Job selectedJob) { savedJobs().loadSavedDetails(selectedJob); }

    /** Ghép thông tin tùy chọn mà không thêm dấu phân cách thừa khi thiếu một giá trị. */
    private String join(String first, String second) {
        if (first == null || first.isEmpty()) return second == null ? "" : second;
        return second == null || second.isEmpty() ? first : first + " · " + second;
    }
    int dp(int value) { return (int) (value * getResources().getDisplayMetrics().density + 0.5f); }

    /** Tải lịch sử ứng tuyển đã xác thực; máy chủ chỉ trả hồ sơ của tài khoản trong phiên. */
    private void loadApplications() {
        if (!isAdded() || getView() == null || heading == null) return;
        heading.setText("Đơn ứng tuyển của bạn");
        ApiClient.request(requireContext(), Request.Method.GET, "applications/mine?page=1&limit=100", null, true, response -> {
            // Không dùng View hoặc cập nhật danh sách nếu người dùng đã rời tab trong lúc chờ API.
            if (!isAdded() || getView() == null) return;
            JSONArray items = ApiClient.items(response);
            allApplications.clear();
            for (int i = 0; i < items.length(); i++) { JSONObject app = items.optJSONObject(i); if (app != null) allApplications.add(app); }
            renderApplications();
            finishPullToRefresh();
        }, this::failLoad);
    }

    /** Lọc trạng thái tại thiết bị rồi đồng bộ hai danh sách hàng và JSON theo cùng thứ tự. */
    private void renderApplications() {
        if (adapter == null || !isAdded()) return;
        rows.clear(); records.clear();
        for (JSONObject app : allApplications) {
            String status = app.optString("status", "SUBMITTED");
            boolean matches = "ALL".equals(applicationFilter)
                    || ("IN_PROGRESS".equals(applicationFilter) &&
                        ("SUBMITTED".equals(status) || "REVIEWING".equals(status) || "SHORTLISTED".equals(status)))
                    || ("INTERVIEW".equals(applicationFilter) && "INTERVIEW".equals(status))
                    || ("RESULT".equals(applicationFilter) &&
                        ("OFFERED".equals(status) || "HIRED".equals(status) || "REJECTED".equals(status) || "WITHDRAWN".equals(status)));
            if (matches) addApplication(app);
        }
        if (rows.isEmpty()) {
            showEmpty(allApplications.isEmpty() ? "Hiện tại không có công việc nào nằm trong danh sách này!" : "Không có đơn ứng tuyển ở trạng thái này.", allApplications.isEmpty() ? "" : "Danh sách việc làm");
        } else showList();
        adapter.notifyDataSetChanged();
    }

    private ActivityRecordController recordController;
    /** Tạo controller lịch sử khi cần; class này giữ nội dung chi tiết và thao tác rút đơn. */
    private ActivityRecordController activityRecords() { if (recordController == null) recordController = new ActivityRecordController(this); return recordController; }
    private void addApplication(JSONObject app) { activityRecords().addApplication(app); }
    private void showApplication(JSONObject application) { activityRecords().showApplication(application); }

    /** Đọc tên công ty từ dạng ClientProfile; giá trị dự phòng tránh in null trong lịch sử. */
    String company(JSONObject job) { JSONObject client = job.optJSONObject("client"); return client == null ? "Doanh nghiệp" : client.optString("companyName", "Doanh nghiệp"); }
    void failLoad(com.android.volley.VolleyError error) {
        if (!isAdded() || getView() == null) return;
        if (refreshLayout != null && refreshLayout.isRefreshing() && !rows.isEmpty()) {
            AppFeedback.show(getView(), "Không làm mới được dữ liệu. " + ApiClient.errorMessage(error),
                    AppFeedback.Kind.ERROR);
            finishPullToRefresh();
            return;
        }
        showLoadingFailure("Không tải được dữ liệu. " + ApiClient.errorMessage(error));
        finishPullToRefresh();
    }
    /** Chuyển lỗi tải thành trạng thái có thể thử lại thay vì để skeleton quay vô hạn. */
    private void showLoadingFailure(String message) {
        if (!isAdded() || getView() == null) return;
        showEmpty(message, "Thử lại");
        activityEmptyAction.setOnClickListener(v -> refresh());
        AppFeedback.retry(getView(), message, "Thử lại", v -> refresh());
    }
    void fail(com.android.volley.VolleyError error) {
        if (isAdded() && getView() != null) AppFeedback.show(getView(), ApiClient.errorMessage(error), AppFeedback.Kind.ERROR);
    }
    void toast(String value) { if (isAdded() && getView() != null) AppFeedback.show(getView(), value); }
}
