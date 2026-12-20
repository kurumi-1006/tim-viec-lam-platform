package com.timkiemvieclam.fragment;

import android.view.View;
import android.widget.TextView;


import com.timkiemvieclam.R;
import com.timkiemvieclam.helper.AppLanguage;
import com.timkiemvieclam.network.SessionStore;


/**
 * Điều khiển các thành phần tĩnh của trang Tài khoản như ngôn ngữ và nhãn menu.
 * Được ProfileFragment gọi; cập nhật view hiện có, còn lưu lựa chọn ngôn ngữ do AppLanguage đảm nhiệm.
 * Tách phần hiển thị account khỏi fragment chính để fragment không phải chứa mọi xử lý menu.
 */
final class ProfileAccountDisplayController {
  // Fragment có các view cần đổi nhãn và cung cấp Context khi mở hộp chọn ngôn ngữ.
  private final ProfileFragment owner;
  /** Nhận Fragment sở hữu trang Tài khoản để controller tác động đúng cây view. */
  ProfileAccountDisplayController(ProfileFragment owner) { this.owner=owner; }

    /** Mở hộp chọn VI/EN và lưu lựa chọn; AppLanguage sẽ áp dụng lại trên giao diện. */
    void showLanguageSelector() {
        if (!owner.isAdded()) return;
        boolean english = AppLanguage.isEnglish(owner.requireContext());
        String[] options = english
                ? new String[]{"Tiếng Việt", "English"}
                : new String[]{"Tiếng Việt", "English"};
        new com.timkiemvieclam.helper.LocalizedAlertDialogBuilder(owner.requireContext())
                .setTitle(english ? "App language" : "Ngôn ngữ ứng dụng")
                .setSingleChoiceItems(options, english ? 1 : 0, (dialog, which) -> {
                    AppLanguage.set(owner.requireContext(), which == 1 ? "en" : "vi");
                    dialog.dismiss();
                })
                .setNegativeButton(english ? "Cancel" : "Hủy", null)
                .show();
    }

    /** Đổi các nhãn tài khoản đang hiển thị theo ngôn ngữ đã lưu. */
    void applyAccountLanguage() {
        if (!owner.isAdded() || owner.getView() == null) return;
        boolean en = AppLanguage.isEnglish(owner.requireContext());
        owner.setLabel(R.id.account_profile_heading, en ? "My profile" : "Hồ sơ của tôi");
        owner.setLabel(R.id.menu_my_profile, en ? "My profile" : "Profile của tôi");
        owner.setLabel(R.id.menu_uploaded_resumes, en ? "Uploaded resumes" : "CV của tôi");
        owner.setLabel(R.id.job_search_menu_heading, en ? "Job search" : "Quản lý tìm việc");
        owner.setLabel(R.id.menu_applications, en ? "Applied jobs" : "Việc làm đã ứng tuyển");
        owner.setLabel(R.id.candidate_interaction_heading, en ? "Employer interactions" : "Tương tác với nhà tuyển dụng");
        owner.setLabel(R.id.menu_followed_companies, en ? "Followed companies" : "Công ty đang theo dõi");
        owner.setLabel(R.id.career_tools_heading, en ? "Career tools" : "Công cụ nghề nghiệp");
        owner.setLabel(R.id.menu_ai_assistant, en ? "Navi · Career assistant" : "Navi · Trợ lý nghề nghiệp");
        owner.setLabel(R.id.app_settings_heading, en ? "App settings" : "Ứng dụng");
        owner.setLabel(R.id.menu_language, en ? "Language · English / Tiếng Việt" : "Ngôn ngữ · Tiếng Việt / English");
        owner.setLabel(R.id.home_logout, en ? "Sign out" : "Đăng xuất");
        TextView accountName = owner.findProfileView(R.id.home_account_name);
        TextView accountEmail = owner.findProfileView(R.id.home_account_email);
        if (accountName != null && SessionStore.accessToken(owner.requireContext()).isEmpty())
            accountName.setText(en ? "Please sign in" : "Vui lòng đăng nhập");
        if (accountEmail != null && SessionStore.accessToken(owner.requireContext()).isEmpty())
            accountEmail.setText(en ? "Sign in to manage your profile" : "Đăng nhập để quản lý hồ sơ");
    }

    void updateRoleUi() {
        if (!owner.isAdded() || owner.getView() == null) return;
        boolean loggedIn = !SessionStore.accessToken(owner.requireContext()).isEmpty();
        String currentPage = owner.pageNavigator.currentPage();
        boolean home = "home".equals(currentPage);
        boolean resumes = "resumes".equals(currentPage);
        boolean profileDetails = "profile".equals(currentPage);
        boolean companies = "companies".equals(currentPage);
        owner.accountHome.setVisibility(home ? View.VISIBLE : View.GONE);
        owner.cvUploadPage.setVisibility(resumes ? View.VISIBLE : View.GONE);
        owner.profileDetailsPage.setVisibility(profileDetails ? View.VISIBLE : View.GONE);
        owner.companyFollowingPage.setVisibility(companies ? View.VISIBLE : View.GONE);
        owner.homeLoginButton.setVisibility(loggedIn ? View.GONE : View.VISIBLE);
        owner.homeLogoutButton.setVisibility(home && loggedIn ? View.VISIBLE : View.GONE);
        owner.resumesMenuItem.setVisibility(View.VISIBLE);
        View jobSearchMenu = owner.findProfileView(R.id.job_search_menu_group);
        View jobSearchHeading = owner.findProfileView(R.id.job_search_menu_heading);
        View candidateInteraction = owner.findProfileView(R.id.candidate_interaction_group);
        View candidateInteractionHeading = owner.findProfileView(R.id.candidate_interaction_heading);
        boolean showCandidateMenu = home;
        if (jobSearchMenu != null) jobSearchMenu.setVisibility(showCandidateMenu ? View.VISIBLE : View.GONE);
        if (jobSearchHeading != null) jobSearchHeading.setVisibility(showCandidateMenu ? View.VISIBLE : View.GONE);
        if (candidateInteraction != null) candidateInteraction.setVisibility(showCandidateMenu ? View.VISIBLE : View.GONE);
        if (candidateInteractionHeading != null) candidateInteractionHeading.setVisibility(showCandidateMenu ? View.VISIBLE : View.GONE);
        String displayName = SessionStore.displayName(owner.requireContext());
        owner.homeAccountName.setText(loggedIn && !displayName.isEmpty() ? displayName : "Vui lòng đăng nhập");
        owner.profileDetailName.setText(loggedIn && !displayName.isEmpty() ? displayName : "Hồ sơ ứng viên");
        if (!loggedIn) owner.homeAccountEmail.setText("Đăng nhập để quản lý hồ sơ");
        owner.applyAccountLanguage();
    }
}
