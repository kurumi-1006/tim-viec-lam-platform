package com.timkiemvieclam.fragment;

import com.timkiemvieclam.R;

/** Fragment mỏng cho việc đã lưu; phần tải dữ liệu và render dùng chung nằm trong ActivityFragment. */
public final class SavedJobsActivityFragment extends ActivityFragment {
    @Override protected int screenLayoutResource() { return R.layout.fragment_activity_saved; }
}