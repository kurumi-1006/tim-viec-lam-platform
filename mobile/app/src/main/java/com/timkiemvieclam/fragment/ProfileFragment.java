package com.timkiemvieclam.fragment;


import com.timkiemvieclam.activity.AiAssistantActivity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.EditText;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ImageView;
import android.widget.RadioGroup;
import android.widget.CheckBox;
import android.widget.ScrollView;
import android.widget.TextView;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.fragment.app.Fragment;
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout;

import com.timkiemvieclam.activity.MainActivity;
import com.timkiemvieclam.R;
import com.timkiemvieclam.helper.AppFeedback;
import com.timkiemvieclam.helper.ProfilePageNavigator;
import com.timkiemvieclam.network.SessionStore;

import org.json.JSONArray;
import org.json.JSONObject;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Tab Tài khoản tổng hợp thông tin phiên; từng nhóm hồ sơ được mở và chỉnh sửa riêng.
 */
public class ProfileFragment extends Fragment {
    // Danh sách địa điểm dùng trong form hồ sơ/ứng tuyển; các dialog đọc cùng nguồn lựa chọn.
    static final String[] VIETNAM_PROVINCES = {
            "Hà Nội", "Hải Phòng", "Huế", "Đà Nẵng", "Cần Thơ", "Thành phố Hồ Chí Minh",
            "An Giang", "Bắc Ninh", "Cà Mau", "Cao Bằng", "Đắk Lắk", "Điện Biên",
            "Đồng Nai", "Đồng Tháp", "Gia Lai", "Hà Tĩnh", "Hưng Yên", "Khánh Hòa",
            "Lai Châu", "Lâm Đồng", "Lạng Sơn", "Lào Cai", "Nghệ An", "Ninh Bình",
            "Phú Thọ", "Quảng Ngãi", "Quảng Ninh", "Quảng Trị", "Sơn La", "Tây Ninh",
            "Thái Nguyên", "Thanh Hóa", "Tuyên Quang", "Vĩnh Long"
    };
    // Các trang nội bộ trong Fragment: trang tài khoản, upload CV, chi tiết và theo dõi công ty.
    View accountHome;
    View cvUploadPage;
    View profileDetailsPage;
    // Form chỉnh sửa động: title/hint và các trường được dựng theo editorKind.
    LinearLayout profileEditorForm;
    TextView profileEditorTitle;
    TextView profileEditorHint;
    Button profileEditorSave;
    View homeLoginButton;
    View homeLogoutButton;
    View resumesMenuItem;
    Button resumeUploadButton;
    Button cvPageUploadButton;
    LinearLayout resumeList;
    View resumeEmptyState;
    LinearLayout resumeSkeleton;
    ImageView homeUserAvatar;
    ImageView profileDetailAvatar;
    View companyFollowingPage;
    LinearLayout companyFollowingList;
    TextView companyFollowingEmpty;
    TextView homeAccountName;
    TextView homeAccountEmail;
    TextView profileDetailName;
    LinearLayout companyFollowingEmptyState;
    Button companyFollowingBrowse;
    // Nhóm section tương ứng các tab hồ sơ; index được quản lý bởi ProfileCategoryController.
    final View[] profileCategorySections = new View[4];
    // Giữ EditText theo key dữ liệu để controller đọc/ghi form mà không tìm view lặp lại.
    final Map<String, EditText> editorFields = new LinkedHashMap<>();
    CheckBox editorCurrentJob;
    String editorKind = "";
    // Response profile gần nhất; controller dùng để render và lấy dữ liệu trước khi sửa.
    JSONObject currentProfileData;
    // Bộ điều hướng nội bộ hồ sơ; không tạo Fragment/Activity mới cho từng trang con.
    final ProfilePageNavigator pageNavigator = new ProfilePageNavigator();
    boolean avatarUploading;
    boolean resumeUploading;
    private SwipeRefreshLayout refreshLayout;
    // Số thứ tự lần tải profile, giúp bỏ callback cũ nếu user vào/ra màn hình liên tục.
    int profileLoadGeneration;
    // Android trả Uri tệp qua các launcher này sau khi user chọn CV hoặc ảnh avatar.
    ActivityResultLauncher<String[]> resumePicker;
    ActivityResultLauncher<String[]> avatarPicker;

    @Override
    public void onCreate(@Nullable Bundle state) {
        super.onCreate(state);
        resumePicker = registerForActivityResult(new ActivityResultContracts.OpenDocument(), uri -> {
            if (uri != null && isAdded()) uploadResume(uri);
        });
        avatarPicker = registerForActivityResult(new ActivityResultContracts.OpenDocument(), uri -> {
            if (uri != null && isAdded()) uploadAvatar(uri);
        });
        if (state != null) pageNavigator.restoreState(state);
    }

    /** Nạp bố cục gốc của tab; các trang con được điều khiển bên trong Fragment này. */
    @Nullable
    @Override
    public View onCreateView(@NonNull LayoutInflater inflater, @Nullable ViewGroup container,
                             @Nullable Bundle state) {
        View root = inflater.inflate(R.layout.fragment_profile, container, false);
        return root;
    }

    private boolean profileViewsInitialized;

    private void initializeProfileUi(View root) {
        refreshLayout = root.findViewById(R.id.profile_refresh);
        refreshLayout.setColorSchemeResources(R.color.accent);
        ScrollView profileScroll = root.findViewById(R.id.profile_scroll);
        if (profileScroll != null) {
            profileScroll.setClipToPadding(false);
            profileScroll.post(() -> {
                if (!isAdded()) return;
                profileScroll.setPadding(profileScroll.getPaddingLeft(), profileScroll.getPaddingTop(),
                        profileScroll.getPaddingRight(), dp(24));
            });
        }

        cvPageUploadButton = findProfileView(R.id.cv_page_upload);
        resumeUploadButton = cvPageUploadButton;
        resumeList = findProfileView(R.id.resume_list);
        resumeEmptyState = findProfileView(R.id.cv_empty_state);
        resumeSkeleton = findProfileView(R.id.resume_skeleton);
        accountHome = findProfileView(R.id.account_home);
        cvUploadPage = findProfileView(R.id.cv_upload_page);
        profileDetailsPage = findProfileView(R.id.profile_details_page);
        homeAccountName = findProfileView(R.id.home_account_name);
        homeAccountEmail = findProfileView(R.id.home_account_email);
        homeLoginButton = findProfileView(R.id.home_login_button);
        homeLogoutButton = findProfileView(R.id.home_logout);
        resumesMenuItem = findProfileView(R.id.menu_uploaded_resumes);
        profileDetailName = findProfileView(R.id.profile_detail_name);
        profileCategorySections[0] = findProfileView(R.id.profile_section_intro);
        profileCategorySections[1] = findProfileView(R.id.profile_section_experience);
        profileCategorySections[2] = findProfileView(R.id.profile_section_education);
        profileCategorySections[3] = findProfileView(R.id.profile_section_skills);
        homeUserAvatar = findProfileView(R.id.home_user_avatar);
        profileDetailAvatar = findProfileView(R.id.profile_detail_avatar);
        companyFollowingPage = findProfileView(R.id.company_following_page);
        companyFollowingList = findProfileView(R.id.company_following_list);
        companyFollowingEmpty = findProfileView(R.id.company_following_empty);
        companyFollowingEmptyState = findProfileView(R.id.company_following_empty_state);
        companyFollowingBrowse = findProfileView(R.id.company_following_browse);
        editorController = new ProfileEditorController(this);
        dataController = new ProfileDataController(this);
        sessionController = new ProfileSessionController(this);
        mediaController = new ProfileMediaController(this);
        companiesController = new ProfileCompaniesController(this);
        categoryController = new ProfileCategoryController(this);
        accountDisplay = new ProfileAccountDisplayController(this);
        activityHistoryController = new ProfileActivityHistoryController(this);
        refreshLayout.setOnRefreshListener(() -> {
            String page = pageNavigator.currentPage();
            if ("companies".equals(page)) {
                loadFollowedCompanies(this::finishPullToRefresh);
            } else if (ProfilePageNavigator.HOME.equals(page) || "profile".equals(page)
                    || "resumes".equals(page)) {
                loadProfile(this::finishPullToRefresh);
            } else {
                finishPullToRefresh();
            }
        });
        companyFollowingBrowse.setOnClickListener(v -> {
            if (getActivity() instanceof MainActivity) ((MainActivity) getActivity()).openJobs("");
        });

        homeLoginButton.setOnClickListener(v -> openLogin());
        homeLogoutButton.setOnClickListener(v -> logout());
        findProfileView(R.id.menu_my_profile).setOnClickListener(v -> showPage("profile"));
        findProfileView(R.id.menu_uploaded_resumes).setOnClickListener(v -> {
            if (!requireLogin()) return;
            showPage("resumes");
            loadProfile();
        });
        findProfileView(R.id.menu_applications).setOnClickListener(v -> openActivitySection("applications"));
        findProfileView(R.id.menu_followed_companies).setOnClickListener(v -> showPage("companies"));
        findProfileView(R.id.menu_language).setOnClickListener(v -> showLanguageSelector());
        findProfileView(R.id.menu_ai_assistant).setOnClickListener(v -> {
            if (!requireLogin()) return;
            startActivity(new Intent(requireContext(), com.timkiemvieclam.activity.AiAssistantActivity.class));
        });
        findProfileView(R.id.company_following_back).setOnClickListener(v -> navigateBackWithinProfile());
        findProfileView(R.id.company_following_browse).setOnClickListener(v -> {
            if (getActivity() instanceof MainActivity) ((MainActivity) getActivity()).openJobs("");
        });
        findProfileView(R.id.cv_page_back).setOnClickListener(v -> navigateBackWithinProfile());
        findProfileView(R.id.profile_details_back).setOnClickListener(v -> navigateBackWithinProfile());
        cvPageUploadButton.setOnClickListener(v -> selectResume());

        resumeUploadButton.setOnClickListener(v -> selectResume());
        homeUserAvatar.setOnClickListener(v -> selectAvatar());
        profileDetailAvatar.setOnClickListener(v -> selectAvatar());
        findProfileView(R.id.profile_detail_avatar_action).setOnClickListener(v -> selectAvatar());
    }

    @SuppressWarnings("unchecked")
    <T extends View> T findProfileView(int id) {
        View root = getView();
        return root == null ? null : (T) root.findViewById(id);
    }

    @Override
    public void onResume() {
        super.onResume();
        if (!profileViewsInitialized && getView() != null) {
            initializeProfileUi(getView());
            profileViewsInitialized = true;
        }
        updateRoleUi();
        loadProfile();
    }

    @Override
    public void onDestroyView() {
        profileViewsInitialized = false;
        refreshLayout = null;
        super.onDestroyView();
    }

    @Override
    public void onSaveInstanceState(@NonNull Bundle outState) {
        pageNavigator.saveState(outState);
        super.onSaveInstanceState(outState);
    }

    /** Chỉ trả các trang con về trang tài khoản khi người dùng rời tab Tài khoản. */
    public void resetToHome() {
        if (!isAdded() || ProfilePageNavigator.HOME.equals(pageNavigator.currentPage())) return;
        pageNavigator.resetToHome();
        updateRoleUi();
    }

    void openProfileEditorForCategory(int category) {
        if (!requireLogin()) return;
        String[] candidateKinds = {"intro", "experience", "education", "skills"};
        openProfileEditor(candidateKinds[Math.min(category, candidateKinds.length - 1)]);
    }

    private ProfileEditorController editorController;
    private void openProfileEditor(String kind) { if (editorController != null) editorController.openProfileEditor(kind); }

    private ProfileDataController dataController;
    void loadProfile() { if (dataController != null) dataController.loadProfile(); }
    void loadProfile(Runnable onComplete) {
        if (dataController != null) dataController.loadProfile(onComplete);
        else if (onComplete != null) onComplete.run();
    }
    String skillNamesForEdit(JSONArray values) { return dataController == null ? "" : dataController.skillNamesForEdit(values); }
    String optionalText(JSONObject value, String key) { return dataController == null ? "" : dataController.optionalText(value, key); }
    private ProfileSessionController sessionController;
    private void logout() { if (sessionController != null) sessionController.logout(); }

    void updateRoleUi() { if (accountDisplay != null) accountDisplay.updateRoleUi(); }

    private void showLanguageSelector() { if (accountDisplay != null) accountDisplay.showLanguageSelector(); }
    void applyAccountLanguage() { if (accountDisplay != null) accountDisplay.applyAccountLanguage(); }

    void setLabel(int id, String text) {
        TextView label = findProfileView(id);
        if (label != null) label.setText(text);
    }

    void showPage(String page) {
        if (("profile".equals(page) || "resumes".equals(page) || "companies".equals(page)) && !requireLogin()) return;
        pageNavigator.navigateTo(page);
        showCurrentPage(page);
    }

    private void showCurrentPage(String page) {
        // Chuyển từng trang hồ sơ tới loader chuyên trách để không trộn các form chỉnh sửa.
        updateRoleUi();
        if ("profile".equals(page)) loadProfile();
        if ("companies".equals(page)) loadFollowedCompanies();
    }

    boolean navigateBackWithinProfile() {
        if (!isAdded()) return false;
        String page = pageNavigator.navigateBack();
        if (page == null) return false;
        showCurrentPage(page);
        return true;
    }

    /** Đưa các trang hồ sơ con về đúng trang cha trước khi rời khỏi thẻ tài khoản. */
    public boolean handleBackPress() {
        return navigateBackWithinProfile();
    }

    private ProfileMediaController mediaController;
    private ProfileCompaniesController companiesController;
    private ProfileCategoryController categoryController;
    private ProfileAccountDisplayController accountDisplay;

    private void selectResume() { if (mediaController != null) mediaController.selectResume(); }
    void renderResumes(JSONArray items) { if (mediaController != null) mediaController.renderResumes(items); }
    void showUserAvatar(String url) { if (mediaController != null) mediaController.showUserAvatar(url); }
    private void selectAvatar() { if (mediaController != null) mediaController.selectAvatar(); }
    private void uploadResume(Uri uri) { if (mediaController != null) mediaController.uploadResume(uri); }
    private void uploadAvatar(Uri uri) { if (mediaController != null) mediaController.uploadAvatar(uri); }
    void loadFollowedCompanies() { if (companiesController != null) companiesController.loadFollowedCompanies(); }
    void loadFollowedCompanies(Runnable onComplete) {
        if (companiesController != null) companiesController.loadFollowedCompanies(onComplete);
        else if (onComplete != null) onComplete.run();
    }
    void renderProfileCategory(JSONObject profile) { if (categoryController != null) categoryController.renderProfileCategory(profile); }

    private ProfileActivityHistoryController activityHistoryController;
    boolean requireLogin() { return activityHistoryController != null && activityHistoryController.requireLogin(); }
    private void openLogin() { if (activityHistoryController != null) activityHistoryController.openLogin(); }
    private void openActivitySection(String section) { if (activityHistoryController != null) activityHistoryController.openActivitySection(section); }

    int dp(int value) { return (int) (value * getResources().getDisplayMetrics().density + 0.5f); }

    void finishPullToRefresh() {
        if (refreshLayout != null) refreshLayout.setRefreshing(false);
    }

    void toast(String value) {
        if (isAdded() && getView() != null) AppFeedback.show(getView(), value);
    }
}
