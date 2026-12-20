package com.timkiemvieclam.network;

import android.content.Context;

import com.android.volley.DefaultRetryPolicy;
import com.android.volley.Request;
import com.android.volley.Response;
import com.android.volley.toolbox.JsonObjectRequest;

import org.json.JSONObject;


/**
 * Bộ gửi các yêu cầu xác thực trước khi ứng dụng có phiên đăng nhập.
 *
 * Các endpoint OAuth của mobile không dùng bearer token vì token chỉ được cấp sau
 * khi xác thực thành công. Những API cần phiên sau đăng nhập phải đi qua ApiClient.
 */
public final class AuthApiClient {
    /** Callback trả phần data đã được bóc khỏi response envelope của máy chủ. */
    public interface SuccessListener {
        /** Nhận nội dung xác thực thành công để Activity hoàn tất phiên. */
        void onResponse(JSONObject body);
    }

    public static void request(Context context, String path, JSONObject body,
                               SuccessListener success, Response.ErrorListener failure) {
        // Gắn path vào nhóm endpoint mobile; không thêm access token ở giai đoạn chưa tạo phiên.
        String url = ApiConfig.MOBILE_API_BASE_URL + "auth/mobile/" + path;
        JsonObjectRequest request = new JsonObjectRequest(Request.Method.POST, url, body,
                response -> success.onResponse(ApiClient.data(response)), failure);
        request.setShouldCache(false);
        request.setRetryPolicy(new DefaultRetryPolicy(20000, 0, 1.0f));
        AppRequestQueue.get(context).add(request);
    }

    private AuthApiClient() { }
}
