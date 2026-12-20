package com.timkiemvieclam.adapter;


import com.timkiemvieclam.activity.MainActivity;
import androidx.annotation.NonNull;
import androidx.fragment.app.Fragment;
import androidx.fragment.app.FragmentManager;
import androidx.fragment.app.FragmentStatePagerAdapter;

import com.timkiemvieclam.fragment.HomeFragment;
import com.timkiemvieclam.fragment.JobsFragment;
import com.timkiemvieclam.fragment.ProfileFragment;
import com.timkiemvieclam.fragment.ActivityFragment;

/**
 * Adapter nối bốn vị trí của ViewPager trong MainActivity với bốn Fragment gốc.
 * MainActivity tạo adapter; ViewPager gọi getItem(position) khi cần trang tương ứng.
 * Tập trung ánh xạ ở đây để menu dưới và nội dung trang dùng cùng một thứ tự ổn định.
 */
public class TimViecLamPagerAdapter extends FragmentStatePagerAdapter {
    /** Nhận FragmentManager của Activity cha và chính sách giữ trang do ViewPager quản lý. */
    public TimViecLamPagerAdapter(@NonNull FragmentManager manager, int behavior) {
        super(manager, behavior);
    }

    /** Tạo nội dung cho một mục tab; chỉ bốn mục gốc được giữ trong thanh điều hướng. */
    @NonNull
    @Override
    public Fragment getItem(int position) {
        // Bốn trang: Trang chủ, Việc làm, Đã lưu (section của ActivityFragment), Tài khoản.
        if (position == 0) return new HomeFragment();
        if (position == 1) return new JobsFragment();
        if (position == 2) return (Fragment) ActivityFragment.newInstance("saved");
        return new ProfileFragment();
    }

    /** Số trang phải khớp số mục điều hướng và ánh xạ trong getItem(). */
    @Override
    public int getCount() {
        return 4;
    }
}
