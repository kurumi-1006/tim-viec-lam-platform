package com.timkiemvieclam.helper;

import android.os.Bundle;

import java.util.ArrayList;
import java.util.ArrayDeque;
import java.util.Deque;

/**
 * Quản lý ngăn xếp các trang con bên trong tab Tài khoản.
 * Việc điều hướng này chỉ đổi vùng nội dung trong ProfileFragment, không tạo Activity
 * mới cho từng mục; trạng thái được lưu vào Bundle để khôi phục khi Android tạo lại màn hình.
 */
public final class ProfilePageNavigator {
    public static final String HOME = "home";
    private static final String STATE_CURRENT_PAGE = "profile_nav_current_page";
    private static final String STATE_HISTORY = "profile_nav_history";

    private final Deque<String> history = new ArrayDeque<>();
    private String currentPage = HOME;

    public String currentPage() { return currentPage; }

    /** Lưu trang hiện tại và lịch sử quay lại vào trạng thái vòng đời của Fragment sở hữu. */
    public void saveState(Bundle outState) {
        outState.putString(STATE_CURRENT_PAGE, currentPage);
        outState.putStringArrayList(STATE_HISTORY, new ArrayList<>(history));
    }

    /** Khôi phục đúng thứ tự ngăn xếp: phần tử mới nhất trong lịch sử được đưa lên đầu stack. */
    public void restoreState(Bundle state) {
        if (state == null) return;
        String restoredPage = state.getString(STATE_CURRENT_PAGE);
        restoreState(restoredPage, state.getStringArrayList(STATE_HISTORY));
    }

    void restoreState(String restoredPage, ArrayList<String> restoredHistory) {
        if (restoredPage == null || restoredPage.trim().isEmpty()) return;
        if ("views".equals(restoredPage) || "job_preferences".equals(restoredPage)
                || "profile_editor".equals(restoredPage)) {
            resetToHome();
            return;
        }
        currentPage = restoredPage;
        history.clear();
        if (restoredHistory != null) {
            for (int i = restoredHistory.size() - 1; i >= 0; i--) {
                String page = restoredHistory.get(i);
                if (page != null && !page.trim().isEmpty() && !"views".equals(page)
                        && !"job_preferences".equals(page) && !"profile_editor".equals(page)) history.push(page);
            }
        }
    }

    public String navigateTo(String page) {
        if (page == null || page.trim().isEmpty()) {
            throw new IllegalArgumentException("Profile page must not be empty.");
        }
        if (!currentPage.equals(page)) {
            history.push(currentPage);
            currentPage = page;
        }
        return currentPage;
    }

    /** Quay lại trang trước; trả null khi đã ở trang gốc Tài khoản. */
    public String navigateBack() {
        if (history.isEmpty()) return null;
        currentPage = history.pop();
        return currentPage;
    }

    /** Xóa lịch sử trang con khi rời tab Tài khoản hoặc mở màn hình lịch sử riêng. */
    public void resetToHome() {
        history.clear();
        currentPage = HOME;
    }

}
