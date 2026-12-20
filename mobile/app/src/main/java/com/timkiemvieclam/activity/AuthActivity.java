package com.timkiemvieclam.activity;

import com.timkiemvieclam.R;

import android.os.Bundle;
import android.view.View;
import android.widget.Button;
import android.widget.TextView;

import androidx.appcompat.app.AppCompatActivity;
import androidx.core.content.ContextCompat;
import androidx.credentials.ClearCredentialStateRequest;
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.ClearCredentialException;
import androidx.credentials.exceptions.GetCredentialException;

import com.android.volley.Request;
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;
import com.timkiemvieclam.helper.MobileAuthSession;
import com.timkiemvieclam.helper.SystemBarInsets;
import com.timkiemvieclam.network.ApiClient;
import com.timkiemvieclam.network.AuthApiClient;

import org.json.JSONException;
import org.json.JSONObject;

/**
 * Màn hình đăng nhập native bằng Google; không triển khai email OTP hoặc đăng ký email tại đây.
 * Được mở từ luồng cần tài khoản, lấy nonce từ backend, nhận credential qua Credential Manager,
 * gửi ID token về backend xác minh rồi nhờ MobileAuthSession lưu phiên.
 * Các thao tác provider nằm trong Activity này để vòng đời đăng nhập và lỗi được quản lý tại một nơi.
 */
public class AuthActivity extends AppCompatActivity {
    // TextView hiển thị trạng thái/lỗi ngay dưới lựa chọn đăng nhập.
    private TextView message;
    // Nút bắt đầu Google flow; bị khóa tạm trong lúc gọi backend/provider.
    private Button googleButton;
    // Ngăn lặp vô hạn khi Google yêu cầu xóa trạng thái credential cũ rồi thử lại.
    private boolean retriedAfterGoogleReauthFailure;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        setContentView(R.layout.activity_auth);
        SystemBarInsets.apply(findViewById(R.id.auth_root));
        message = findViewById(R.id.auth_message);
        googleButton = findViewById(R.id.auth_google);

        googleButton.setOnClickListener(v -> {
            retriedAfterGoogleReauthFailure = false;
            startGoogleSignIn();
        });
    }

    /** Lấy nonce mới từ API trước để ràng buộc credential Google với lần đăng nhập hiện tại. */
    private void startGoogleSignIn() {
        String clientId = getString(R.string.google_web_client_id).trim();
        if (clientId.isEmpty()) {
            showMessage("Hiện chưa thể đăng nhập Google. Vui lòng thử lại sau.");
            return;
        }
        setBusy(true, "Đang kết nối Google…");
        ApiClient.request(this, Request.Method.GET, "auth/mobile/google/nonce", null, false,
                response -> {
                    JSONObject data = ApiClient.data(response);
                    String nonce = data == null ? "" : data.optString("nonce", "");
                    if (nonce.isEmpty()) setBusy(false, "Không tạo được phiên xác thực Google. Hãy thử lại.");
                    else requestGoogleCredential(clientId, nonce);
                }, error -> setBusy(false, ApiClient.errorMessage(error)));
    }

    /** Mở Credential Manager; clientId xác định ứng dụng và nonce chống tái sử dụng token cũ. */
    private void requestGoogleCredential(String clientId, String nonce) {
        GetSignInWithGoogleOption option = new GetSignInWithGoogleOption.Builder(clientId)
                .setNonce(nonce).build();
        GetCredentialRequest request = new GetCredentialRequest.Builder().addCredentialOption(option).build();
        CredentialManager manager = CredentialManager.create(this);
        manager.getCredentialAsync(this, request, null, ContextCompat.getMainExecutor(this),
                new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                    @Override public void onResult(GetCredentialResponse response) {
                        retriedAfterGoogleReauthFailure = false;
                        Credential credential = response.getCredential();
                        if (!(credential instanceof CustomCredential)
                                || !GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(credential.getType())) {
                            setBusy(false, "Không thể xác nhận tài khoản Google. Vui lòng thử lại.");
                            return;
                        }
                        try {
                            GoogleIdTokenCredential google = GoogleIdTokenCredential.createFrom(credential.getData());
                            verifyGoogleToken(google.getIdToken(), nonce);
                        } catch (Exception error) {
                            setBusy(false, "Không đọc được thông tin xác thực Google.");
                        }
                    }

                    @Override public void onError(GetCredentialException error) {
                        setBusy(false, googleErrorMessage(error));
                        String detail = error.getMessage();
                        if (!retriedAfterGoogleReauthFailure && detail != null
                                && detail.toLowerCase(java.util.Locale.ROOT).contains("account reauth failed")) {
                            retriedAfterGoogleReauthFailure = true;
                            clearGoogleCredentialState(AuthActivity.this::startGoogleSignIn);
                        }
                    }
                });
    }

    /** Chuyển lỗi provider thành lời nhắn dễ hiểu thay vì đưa nguyên exception lên giao diện. */
    private String googleErrorMessage(GetCredentialException error) {
        String detail = error.getMessage();
        if (detail != null && detail.toLowerCase(java.util.Locale.ROOT).contains("no provider dependencies found")) {
            return "Thiết bị chưa có Google Credential provider tương thích. Hãy cập nhật Google Play Services.";
        }
        return "Đăng nhập Google chưa hoàn tất. Kiểm tra tài khoản và Google Play Services.";
    }

    /** Gửi ID token và nonce lên backend để server xác thực; app không tự tin email từ Google UI. */
    private void verifyGoogleToken(String idToken, String nonce) {
        JSONObject body = new JSONObject();
        try {
            body.put("idToken", idToken);
            body.put("nonce", nonce);
        } catch (JSONException error) {
            setBusy(false, "Không tạo được yêu cầu đăng nhập Google.");
            return;
        }
        AuthApiClient.request(this, "google/verify", body,
                response -> completeSignIn(response),
                error -> setBusy(false, "Không thể xác minh tài khoản Google: " + ApiClient.errorMessage(error)));
    }

    /** Xóa trạng thái xác thực của nhà cung cấp trước khi thử lại; luôn gọi callback dù xóa thành công hay lỗi. */
    private void clearGoogleCredentialState(Runnable after) {
        CredentialManager.create(this).clearCredentialStateAsync(new ClearCredentialStateRequest(), null,
                ContextCompat.getMainExecutor(this), new CredentialManagerCallback<Void, ClearCredentialException>() {
                    @Override public void onResult(Void result) { after.run(); }
                    @Override public void onError(ClearCredentialException error) { after.run(); }
                });
    }

    /** Chuyển response xác thực cho helper lưu session rồi trả kết quả về màn hình gọi. */
    private void completeSignIn(JSONObject response) {
        MobileAuthSession.complete(this, response, new MobileAuthSession.Listener() {
            @Override public void onMessage(String text) {
                if (text.startsWith("Đã đăng nhập") || text.startsWith("Đăng nhập")) {
                    com.timkiemvieclam.helper.AppFeedback.makeToast(AuthActivity.this, text,
                            android.widget.Toast.LENGTH_LONG).show();
                } else setBusy(false, text);
            }
            @Override public void onComplete() {
                setBusy(false, "");
                setResult(RESULT_OK);
                finish();
            }
        });
    }

    /** Khóa/mở nút Google và cập nhật dòng trạng thái để user biết request còn đang chạy hay không. */
    private void setBusy(boolean value, String status) {
        googleButton.setEnabled(!value);
        googleButton.setText(value ? "Đang kết nối Google…" : "Tiếp tục với Google");
        showMessage(status);
    }

    /** Hiện thông báo dưới form; chuỗi rỗng sẽ ẩn vùng này. */
    private void showMessage(String value) {
        message.setText(value);
        message.setVisibility(value == null || value.isEmpty() ? View.GONE : View.VISIBLE);
    }
}
