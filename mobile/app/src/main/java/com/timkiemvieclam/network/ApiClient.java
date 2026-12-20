package com.timkiemvieclam.network;

import android.content.Context;

import com.android.volley.AuthFailureError;
import com.android.volley.DefaultRetryPolicy;
import com.android.volley.Request;
import com.android.volley.RequestQueue;
import com.android.volley.VolleyError;
import com.android.volley.toolbox.JsonObjectRequest;

import org.json.JSONObject;
import org.json.JSONArray;
import org.json.JSONException;

import java.util.HashMap;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * Client HTTP mobile: tạo URL, gắn phiên khi cần, phân tích response và chuyển lỗi về callback.
 */
public final class ApiClient {
    // Đánh dấu đang có request làm mới phiên; dùng chung để các HTTP 401 không tự refresh song song.
    private static boolean refreshInProgress;
    // Giữ các request đang chờ kết quả refresh để sau đó cùng retry hoặc cùng nhận lỗi.
    private static final List<RefreshCallback> refreshCallbacks = new ArrayList<>();
    // Callback báo cho từng request biết refresh token có thành công hay không.
    private interface RefreshCallback { void complete(boolean refreshed); }

    /** Lấy hàng đợi Volley dùng chung của ứng dụng để tái sử dụng worker và cache. */
    private static RequestQueue queue(Context context) {
        return AppRequestQueue.get(context);
    }
    /**
     * Gửi request JSON tiêu chuẩn tới mobile API.
     * @param context context để lấy queue và session; nên truyền Activity/Fragment context còn hợp lệ
     * @param method phương thức HTTP của Volley như GET, POST hoặc PATCH
     * @param path đường dẫn tương đối sau mobile base URL, ví dụ "jobs/saved"
     * @param body JSON body; GET hoặc request không có body truyền null
     * @param authenticated true nếu endpoint cần access token; false cho dữ liệu công khai
     * @param success callback nhận JSON khi server trả thành công
     * @param failure callback nhận lỗi mạng hoặc HTTP
     */
    public static void request(Context context, int method, String path, JSONObject body, boolean authenticated,
                               com.android.volley.Response.Listener<JSONObject> success,
                               com.android.volley.Response.ErrorListener failure) {
        request(context, method, path, body, authenticated, null, success, failure);
    }
    /**
     * Gửi request JSON có thể kèm header bổ sung. Nếu authenticated=true, client gắn access token
     * và chỉ refresh/retry một lần khi server trả HTTP 401.
     * @param additionalHeaders header riêng của endpoint, có thể null nếu không cần
     */
    public static void request(Context context, int method, String path, JSONObject body, boolean authenticated,
                               Map<String, String> additionalHeaders,
                               com.android.volley.Response.Listener<JSONObject> success,
                               com.android.volley.Response.ErrorListener failure) {
        requestInternal(context, method, path, body, authenticated, additionalHeaders, success, failure, false, false);
    }

    /**
     * Gửi thao tác có tác dụng phụ mà không để Volley tự phát lại khi timeout.
     * Request được chờ tối đa 120 giây; lỗi 401 vẫn đi qua luồng làm mới phiên có kiểm soát.
     * Cách này tránh gửi trùng tin nhắn khi AI còn đang xử lý request đầu tiên.
     */
    public static void requestWithoutAutomaticRetry(Context context, int method, String path, JSONObject body,
                                                    boolean authenticated,
                                                    com.android.volley.Response.Listener<JSONObject> success,
                                                    com.android.volley.Response.ErrorListener failure) {
        requestInternal(context, method, path, body, authenticated, null, success, failure, false, true);
    }

    /**
     * Gửi bytes multipart lên endpoint; boundary phải khớp header Content-Type.
     * @param multipartBody phần thân đã được MultipartUpload đóng gói
     * @param authenticated endpoint có yêu cầu phiên đăng nhập hay không
     */
    public static void requestMultipart(Context context, int method, String path, byte[] multipartBody,
                                        String boundary, boolean authenticated,
                                        com.android.volley.Response.Listener<JSONObject> success,
                                        com.android.volley.Response.ErrorListener failure) {
        requestMultipartInternal(context, method, path, multipartBody, boundary, authenticated,
                success, failure, false);
    }

    private static void requestMultipartInternal(Context context, int method, String path, byte[] multipartBody,
                                                 String boundary, boolean authenticated,
                                                 com.android.volley.Response.Listener<JSONObject> success,
                                                 com.android.volley.Response.ErrorListener failure, boolean retried) {
        // Tải tệp vẫn dùng base URL mobile như request JSON; boundary trong header phải khớp phần thân đã đóng gói.
        // Multipart có cùng quy tắc định tuyến/xác thực với JSON nhưng body đã được tạo từ bytes tệp.
        String url = ApiConfig.MOBILE_API_BASE_URL + path.replace(" ", "%20");
        com.android.volley.Response.ErrorListener requestFailure = error -> {
            // Chỉ refresh khi endpoint cần đăng nhập và máy chủ thực sự trả 401; lỗi mạng khác không thử lại vô ích.
            if (authenticated && !retried && error.networkResponse != null
                    && error.networkResponse.statusCode == 401
                    && !SessionStore.refreshToken(context).isEmpty()) {
                refreshSession(context, refreshed -> {
                    if (refreshed) requestMultipartInternal(context, method, path, multipartBody, boundary,
                            true, success, failure, true);
                    else failure.onErrorResponse(error);
                });
            } else failure.onErrorResponse(error);
        };
        JsonObjectRequest request = new JsonObjectRequest(method, url, null, success, requestFailure) {
            @Override public String getBodyContentType() {
                return "multipart/form-data; boundary=" + boundary;
            }
            @Override public byte[] getBody() { return multipartBody; }
            @Override public Map<String, String> getHeaders() throws AuthFailureError {
                // Không đặt Content-Type ở đây vì getBodyContentType() cần kèm boundary multipart chính xác.
                Map<String, String> headers = new HashMap<>();
                headers.put("Accept", "application/json");
                if (authenticated) {
                    String token = SessionStore.accessToken(context);
                    if (!token.isEmpty()) headers.put("Authorization", "Bearer " + token);
                }
                return headers;
            }
        };
        request.setShouldCache(false);
        queue(context).add(request);
    }

    private static void requestInternal(Context context, int method, String path, JSONObject body, boolean authenticated,
                                        Map<String, String> additionalHeaders,
                                        com.android.volley.Response.Listener<JSONObject> success,
                                        com.android.volley.Response.ErrorListener failure, boolean retried,
                                        boolean withoutAutomaticRetry) {
        // Cờ retried bảo đảm request chỉ được thử lại tối đa một lần sau refresh, tránh vòng lặp 401 vô hạn.
        // Mọi endpoint tương đối đều nối với base URL mobile tại một điểm duy nhất.
        String url = ApiConfig.MOBILE_API_BASE_URL + path.replace(" ", "%20");
        com.android.volley.Response.ErrorListener requestFailure = error -> {
            // Các request yêu cầu phiên cùng chờ một lần refresh; request công khai chuyển lỗi thẳng về màn hình.
            if (authenticated && !retried && error.networkResponse != null
                    && error.networkResponse.statusCode == 401
                    && !SessionStore.refreshToken(context).isEmpty()) {
                refreshSession(context, refreshed -> {
                    if (refreshed) requestInternal(context, method, path, body, authenticated,
                            additionalHeaders, success, failure, true, withoutAutomaticRetry);
                    else failure.onErrorResponse(error);
                });
            } else failure.onErrorResponse(error);
        };
        JsonObjectRequest request = new JsonObjectRequest(method, url, body, success, requestFailure) {
            @Override public Map<String, String> getHeaders() throws AuthFailureError {
                // Access token chỉ gửi tới endpoint đánh dấu authenticated; dữ liệu công khai không kèm danh tính.
                Map<String, String> headers = new HashMap<>();
                headers.put("Accept", "application/json");
                if (authenticated) {
                    String token = SessionStore.accessToken(context);
                    if (!token.isEmpty()) headers.put("Authorization", "Bearer " + token);
                }
                if (additionalHeaders != null) headers.putAll(additionalHeaders);
                return headers;
            }
        };
        request.setShouldCache(false);
        if (withoutAutomaticRetry) {
            // AI có thể mất vài giây; retry POST sẽ đụng khóa request đầu và hiện nhầm lỗi 409.
            request.setRetryPolicy(new DefaultRetryPolicy(120_000, 0, DefaultRetryPolicy.DEFAULT_BACKOFF_MULT));
        }
        queue(context).add(request);
    }

    /** Gộp các lỗi 401 đồng thời để chỉ thực hiện một lần xoay refresh token. */
    private static void refreshSession(Context context, RefreshCallback callback) {
        // Gộp các lỗi 401 đến cùng lúc để chỉ xoay refresh token một lần.
        synchronized (refreshCallbacks) {
            refreshCallbacks.add(callback);
            if (refreshInProgress) return;
            refreshInProgress = true;
        }
        // Backend dùng refresh token xoay vòng: response mới thay cả access token lẫn refresh token cũ.
        JSONObject body = new JSONObject();
        try { body.put("refreshToken", SessionStore.refreshToken(context)); }
        catch (JSONException ignored) { }
        JsonObjectRequest request = new JsonObjectRequest(Request.Method.POST,
                ApiConfig.MOBILE_API_BASE_URL + "auth/refresh", body, response -> {
            JSONObject data = data(response);
            String access = data == null ? "" : data.optString("accessToken", "");
            String refresh = data == null ? "" : data.optString("refreshToken", "");
            boolean ok = !access.isEmpty() && !refresh.isEmpty();
            if (ok) SessionStore.updateTokens(context, access, refresh);
            finishRefresh(context, ok);
        }, error -> finishRefresh(context, false));
        request.setShouldCache(false);
        queue(context).add(request);
    }

    private static void finishRefresh(Context context, boolean refreshed) {
        // Chụp danh sách callback trước khi mở khóa để mỗi request đang đợi nhận đúng một kết quả.
        List<RefreshCallback> callbacks;
        synchronized (refreshCallbacks) {
            callbacks = new ArrayList<>(refreshCallbacks);
            refreshCallbacks.clear();
            refreshInProgress = false;
        }
        // Nếu refresh thất bại thì phiên cũ không còn dùng được, vì vậy xóa token và yêu cầu đăng nhập lại.
        // Xóa phiên trước khi retry callback để request tiếp theo không gửi credential đã hết hạn.
        if (!refreshed) SessionStore.clear(context);
        for (RefreshCallback callback : callbacks) callback.complete(refreshed);
    }
    /** Trích object `data` từ response envelope của API. */
    public static JSONObject data(JSONObject envelope) {
        return envelope == null ? new JSONObject() : envelope.optJSONObject("data");
    }
    /**
     * Trích danh sách từ cả hai dạng response đang dùng: `data: []` và `data.items: []`.
     * Trả mảng rỗng thay vì null để adapter không phải xử lý thêm nhánh null.
     */
    public static JSONArray items(JSONObject envelope) {
        // Chuẩn hóa hai kiểu response phổ biến về JSONArray rỗng khi API thiếu data để caller không phải null-check.
        if (envelope == null) return new JSONArray();
        Object data = envelope.opt("data");
        if (data instanceof JSONArray) return (JSONArray) data;
        if (data instanceof JSONObject) return ((JSONObject) data).optJSONArray("items");
        return new JSONArray();
    }
    /**
     * Chuyển lỗi Volley thành thông báo tiếng Việt; ưu tiên message server, sau đó phân loại timeout/mất mạng.
     * @param error lỗi callback nhận được; có thể null
     * @return nội dung có thể hiển thị thay vì stack trace kỹ thuật
     */
    public static String errorMessage(VolleyError error) {
        // Chỉ hiển thị thông điệp nghiệp vụ dễ hiểu, tránh đưa lỗi hệ thống lên giao diện.
        if (error == null) return "Lỗi không xác định";
        if (error.networkResponse != null) {
            try {
                JSONObject body = error.networkResponse.data == null ? new JSONObject()
                        : new JSONObject(new String(error.networkResponse.data, java.nio.charset.StandardCharsets.UTF_8));
                JSONObject details = body.optJSONObject("error");
                String message = details != null ? details.optString("message", "") : body.optString("message", "");
                if (message.matches(".*[àáạảãâăđèéẹẻẽêìíịỉĩòóọỏõôơùúụủũưỳýỵỷỹÀÁẠẢÃÂĂĐÈÉẸẺẼÊÌÍỊỈĨÒÓỌỎÕÔƠÙÚỤỦŨƯỲÝỴỶỸ].*")
                        && !message.matches("(?is).*(backend|server|token|exception|prisma|sql|http|redis|stack trace|máy chủ|\\bapi\\b|gradle|nonce|endpoint|json).*")) return message;
            } catch (JSONException ignored) { }
            switch (error.networkResponse.statusCode) {
                case 400:
                case 422: return "Vui lòng kiểm tra thông tin đã nhập và thử lại.";
                case 401: return "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.";
                case 403: return "Bạn không có quyền thực hiện thao tác này.";
                case 404: return "Không tìm thấy thông tin bạn yêu cầu.";
                case 409: return "Thông tin đã thay đổi hoặc thao tác đã được thực hiện. Vui lòng kiểm tra lại.";
                case 429: return "Bạn thao tác quá nhanh. Vui lòng thử lại sau.";
                case 503: return "Dịch vụ tạm thời chưa khả dụng. Vui lòng thử lại sau.";
                default: return "Không thể hoàn tất yêu cầu. Vui lòng thử lại.";
            }
        }
        if (error instanceof com.android.volley.TimeoutError)
            return "Kết nối quá thời gian chờ. Vui lòng thử lại.";
        if (error instanceof com.android.volley.NoConnectionError)
            return "Không thể kết nối. Vui lòng kiểm tra mạng.";
        return "Không thể hoàn tất yêu cầu. Vui lòng thử lại.";
    }
    private ApiClient() { }
}
