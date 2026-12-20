package com.timkiemvieclam.fragment;

import org.junit.Test;

import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

/** Kiểm tra phản hồi tìm việc chỉ được cập nhật giao diện còn tồn tại và vẫn là truy vấn mới nhất. */
public class JobResultsControllerTest {

    @Test
    public void responseIsIgnoredAfterFragmentIsDetached() {
        assertFalse(JobResultsController.isResponseCurrent(3, 3, false, false));
    }

    @Test
    public void responseIsIgnoredAfterViewIsDestroyed() {
        assertFalse(JobResultsController.isResponseCurrent(3, 3, true, false));
    }

    @Test
    public void olderSearchResponseIsIgnored() {
        assertFalse(JobResultsController.isResponseCurrent(2, 3, true, true));
    }

    @Test
    public void latestResponseCanUpdateAttachedFragment() {
        assertTrue(JobResultsController.isResponseCurrent(3, 3, true, true));
    }
}
