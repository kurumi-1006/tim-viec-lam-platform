package com.timkiemvieclam.network;

import com.timkiemvieclam.BuildConfig;

/** Cấu hình URL gốc mà mọi request API của ứng dụng Android sử dụng. */
public final class ApiConfig {
    // URL mobile được Gradle nạp từ cấu hình môi trường; emulator Android dùng 10.0.2.2 để gọi máy host.
    // Không ghép cứng URL web ở đây để app Android luôn gọi đúng nhóm endpoint dành cho mobile.
    public static final String MOBILE_API_BASE_URL = BuildConfig.MOBILE_API_BASE_URL;

    private ApiConfig() { }
}
