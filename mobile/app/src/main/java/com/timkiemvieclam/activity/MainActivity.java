package com.timkiemvieclam.activity;

import com.timkiemvieclam.R;

import android.os.Bundle;
import android.view.MenuItem;
import android.view.inputmethod.EditorInfo;
import android.view.inputmethod.InputMethodManager;
import android.content.Context;
import android.content.Intent;
import android.widget.EditText;
import android.widget.ImageButton;

import androidx.activity.OnBackPressedCallback;
import androidx.annotation.NonNull;
import androidx.appcompat.app.AppCompatActivity;
import androidx.fragment.app.FragmentStatePagerAdapter;
import androidx.fragment.app.Fragment;
import androidx.viewpager.widget.ViewPager;

import com.google.android.material.bottomnavigation.BottomNavigationView;
import com.timkiemvieclam.adapter.TimViecLamPagerAdapter;
import com.timkiemvieclam.helper.SystemBarInsets;
import com.timkiemvieclam.helper.AppLanguage;
import com.timkiemvieclam.fragment.JobsFragment;
import com.timkiemvieclam.fragment.ProfileFragment;
import com.timkiemvieclam.fragment.ActivityFragment;

/**
 * Màn hình khởi chạy của app. Activity tạo thanh điều hướng bốn tab, kết nối pager với các Fragment,
 * nhận thao tác tìm kiếm ở header và mở các Activity con như thông báo hoặc đăng nhập.
 * Dữ liệu tab được adapter cung cấp; các Fragment tự tải dữ liệu nghiệp vụ qua API.
 * Tách màn hình gốc này khỏi từng tab giúp mỗi Fragment quản lý giao diện và vòng đời riêng.
 */
public class MainActivity extends AppCompatActivity {
    // Khóa lưu tab đang chọn để khôi phục đúng màn hình sau khi Android tạo lại Activity.
    private static final String STATE_CURRENT_TAB = "main_current_tab";
    // ViewPager chứa bốn màn hình chính.
    private ViewPager viewPager;
    // Thanh điều hướng cố định phía dưới; mỗi mục chọn một trang trong viewPager.
    private BottomNavigationView bottomNavigation;
    // Ô tìm kiếm ở header; nhấn vào mở tìm kiếm công khai, không tự gate đăng nhập.
    private EditText topSearch;
    // Trang trước đó để biết lúc rời tab Tài khoản có cần reset trang con hay không.
    private int lastSelectedPage;

    /** Khởi tạo shell chính, khôi phục tab và nối sự kiện giữa thanh điều hướng với ViewPager. */
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_main);
        getWindow().setStatusBarColor(getColor(R.color.navigation_background));
        SystemBarInsets.apply(findViewById(R.id.main));
        viewPager = findViewById(R.id.view_pager);
        bottomNavigation = findViewById(R.id.bottom_navigation);
        bottomNavigation.setItemActiveIndicatorEnabled(false);
        bottomNavigation.setBackgroundResource(R.color.navigation_background);
        bottomNavigation.setBackgroundTintList(android.content.res.ColorStateList.valueOf(getColor(R.color.navigation_background)));
        applyNavigationLanguage();
        topSearch = findViewById(R.id.top_search_input);
        ImageButton notifications = findViewById(R.id.notifications_button);
        viewPager.setAdapter(new TimViecLamPagerAdapter(getSupportFragmentManager(),
                FragmentStatePagerAdapter.BEHAVIOR_RESUME_ONLY_CURRENT_FRAGMENT));
        // Thứ tự page trong adapter phải khớp với bốn ID của bottom navigation bên dưới.
        int restoredPage = savedInstanceState == null ? 0
                : savedInstanceState.getInt(STATE_CURRENT_TAB, 0);
        if (restoredPage < 0 || restoredPage > 3) restoredPage = 0;
        lastSelectedPage = restoredPage;
        viewPager.setCurrentItem(restoredPage, false);
        int[] navigationIds = {R.id.nav_home, R.id.nav_jobs, R.id.nav_saved, R.id.nav_profile};
        bottomNavigation.setSelectedItemId(navigationIds[restoredPage]);
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override public void handleOnBackPressed() {
                // Ưu tiên đóng trang con đang mở trong Jobs/Profile; nếu không có thì quay Home,
                // chỉ thoát ứng dụng khi người dùng đã ở Home.
                int page = viewPager == null ? 0 : viewPager.getCurrentItem();
                Fragment fragment = getSupportFragmentManager().findFragmentByTag(
                        "android:switcher:" + viewPager.getId() + ":" + page);
                if (page == 1 && fragment instanceof JobsFragment
                        && ((JobsFragment) fragment).handleBackPress()) return;
                if (page == 3 && fragment instanceof ProfileFragment
                        && ((ProfileFragment) fragment).handleBackPress()) return;
                if (page != 0) {
                    openHome();
                    return;
                }
                finish();
            }
        });

        topSearch.setOnEditorActionListener((text, actionId, event) -> {
            if (actionId == EditorInfo.IME_ACTION_SEARCH || actionId == EditorInfo.IME_ACTION_DONE) {
                ((InputMethodManager) getSystemService(Context.INPUT_METHOD_SERVICE))
                        .hideSoftInputFromWindow(topSearch.getWindowToken(), 0);
                topSearch.clearFocus();
                openJobsSearch(topSearch.getText().toString().trim());
                return true;
            }
            return false;
        });
        topSearch.setOnClickListener(v -> openJobSearchFromHeader());
        topSearch.setOnTouchListener((view, event) -> {
            if (event.getAction() == android.view.MotionEvent.ACTION_UP) openJobSearchFromHeader();
            return true;
        });
        notifications.setOnClickListener(v -> startActivity(new Intent(this, NotificationActivity.class)));

        viewPager.addOnPageChangeListener(new ViewPager.SimpleOnPageChangeListener() {
            @Override
            public void onPageSelected(int position) {
                if (lastSelectedPage == 3 && position != 3) {
                    Fragment profile = getSupportFragmentManager().findFragmentByTag(
                            "android:switcher:" + viewPager.getId() + ":3");
                    if (profile instanceof ProfileFragment) ((ProfileFragment) profile).resetToHome();
                }
                lastSelectedPage = position;
                int[] ids = {R.id.nav_home, R.id.nav_jobs, R.id.nav_saved, R.id.nav_profile};
                bottomNavigation.setSelectedItemId(ids[position]);
                setPageChrome(position);
            }
        });
        bottomNavigation.setOnItemSelectedListener(new BottomNavigationView.OnItemSelectedListener() {
            @Override
            public boolean onNavigationItemSelected(@NonNull MenuItem item) {
                int id = item.getItemId();
                if (id == R.id.nav_home) viewPager.setCurrentItem(0);
                else if (id == R.id.nav_jobs) viewPager.setCurrentItem(1);
                else if (id == R.id.nav_saved) viewPager.setCurrentItem(2);
                else if (id == R.id.nav_profile) viewPager.setCurrentItem(3);
                return true;
            }
        });
        setPageChrome(viewPager.getCurrentItem());
    }

    /** Đặt nhãn tab theo ngôn ngữ đã lưu trước khi người dùng nhìn thấy menu. */
    private void applyNavigationLanguage() {
        if (bottomNavigation == null) return;
        boolean en = AppLanguage.isEnglish(this);
        bottomNavigation.getMenu().findItem(R.id.nav_home).setTitle(en ? "Home" : "Trang chủ");
        bottomNavigation.getMenu().findItem(R.id.nav_jobs).setTitle(en ? "Jobs" : "Việc làm");
        bottomNavigation.getMenu().findItem(R.id.nav_saved).setTitle(en ? "Saved" : "Đã lưu");
        bottomNavigation.getMenu().findItem(R.id.nav_profile).setTitle(en ? "Account" : "Tài khoản");
    }

    /** Lưu tab được chọn để khi xoay màn hình hoặc Android khôi phục app không mất vị trí. */
    @Override
    protected void onSaveInstanceState(@NonNull Bundle outState) {
        if (viewPager != null) outState.putInt(STATE_CURRENT_TAB, viewPager.getCurrentItem());
        super.onSaveInstanceState(outState);
    }

    /** Chuyển thao tác tìm kiếm ở header sang luồng tìm kiếm công khai. */
    private void openJobSearchFromHeader() {
        // Tìm kiếm trên header là công khai; mở Activity tìm kiếm riêng, không đi qua gate của tab Jobs.
        String query = topSearch.getText().toString().trim();
            ((InputMethodManager) getSystemService(Context.INPUT_METHOD_SERVICE))
                    .hideSoftInputFromWindow(topSearch.getWindowToken(), 0);
            topSearch.clearFocus();
            openJobsSearch(query);
    }

    /** Chuyển query từ header sang trang tìm kiếm độc lập; không yêu cầu đăng nhập. */
    private void openJobsSearch(String query) {
        if (viewPager == null) return;
        // Pager cần tạo/đính Fragment trước khi gọi API mở ô nhập, nên đóng gói thao tác này.
        Runnable activateSearch = () -> {
            Fragment fragment = getSupportFragmentManager().findFragmentByTag(
                    "android:switcher:" + viewPager.getId() + ":1");
            if (fragment instanceof JobsFragment) {
                ((JobsFragment) fragment).openSearchInput(query);
            } else {
                viewPager.postDelayed(() -> {
                    Fragment retry = getSupportFragmentManager().findFragmentByTag(
                            "android:switcher:" + viewPager.getId() + ":1");
                    if (retry instanceof JobsFragment) ((JobsFragment) retry).openSearchInput(query);
                }, 160);
            }
        };
        if (viewPager.getCurrentItem() == 1) {
            viewPager.postDelayed(activateSearch, 120);
            return;
        }
        // Listener dạng mảng để Lambda có thể tự gỡ listener sau khi đã chuyển sang tab Jobs.
        final ViewPager.OnPageChangeListener[] listener = new ViewPager.OnPageChangeListener[1];
        listener[0] = new ViewPager.SimpleOnPageChangeListener() {
            @Override public void onPageSelected(int position) {
                if (position != 1) return;
                viewPager.removeOnPageChangeListener(listener[0]);
                viewPager.postDelayed(activateSearch, 120);
            }
        };
        viewPager.addOnPageChangeListener(listener[0]);
        viewPager.setCurrentItem(1, true);
    }

    /** Chọn tab Tài khoản để mở các trang hồ sơ của ứng viên. */
    public void openProfilePage() {
        if (viewPager != null) viewPager.setCurrentItem(3);
    }

    /** Quay về tab Trang chủ mà không tạo Activity mới. */
    public void openHome() {
        if (viewPager != null) viewPager.setCurrentItem(0, true);
    }

    /** Đồng bộ phần vỏ màn hình với tab hiện tại; bottom navigation luôn được giữ cố định. */
    private void setPageChrome(int position) {
        android.view.View shellSearch = findViewById(R.id.title_text);
        if (shellSearch != null) shellSearch.setVisibility(position == 0 ? android.view.View.VISIBLE : android.view.View.GONE);
        if (bottomNavigation != null) bottomNavigation.setVisibility(android.view.View.VISIBLE);
    }

    /** Mở tab Đã lưu và chọn đúng phân mục việc làm đã lưu. */
    public void openSavedJobs() {
        if (viewPager == null) return;
        viewPager.setCurrentItem(2, true);
        viewPager.post(() -> {
            Fragment fragment = getSupportFragmentManager().findFragmentByTag(
                    "android:switcher:" + viewPager.getId() + ":2");
            if (fragment instanceof ActivityFragment) ((ActivityFragment) fragment).openSection("saved");
        });
    }

    /** Mở tab Việc làm rồi chuyển truy vấn cho Fragment sau khi pager tạo xong trang. */
    public void openJobs(String query) {
        if (viewPager == null) return;
        viewPager.setCurrentItem(1, true);
        viewPager.post(() -> {
            Fragment fragment = getSupportFragmentManager().findFragmentByTag(
                    "android:switcher:" + viewPager.getId() + ":1");
            if (fragment instanceof JobsFragment) {
                ((JobsFragment) fragment).openWith(query);
            } else {
                viewPager.postDelayed(() -> {
                    Fragment retry = getSupportFragmentManager().findFragmentByTag(
                            "android:switcher:" + viewPager.getId() + ":1");
                    if (retry instanceof JobsFragment) ((JobsFragment) retry).openWith(query);
                }, 160);
            }
        });
    }

}
