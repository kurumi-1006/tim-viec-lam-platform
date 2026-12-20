package com.timkiemvieclam.helper;

import android.content.Context;
import android.database.Cursor;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.provider.OpenableColumns;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Đọc tệp do người dùng chọn và đóng gói multipart trên worker thread trước khi Volley tải lên.
 * Activity/Fragment truyền Uri, giới hạn và callback; class không tự quyết định endpoint hoặc sửa hồ sơ.
 * Tách I/O khỏi main thread để thao tác đọc file lớn không làm đứng giao diện.
 */
public final class MultipartUpload {
    /** Callback trả bytes đã đóng gói hoặc thông báo lỗi về UI thread. */
    public interface Callback {
        /** body là toàn bộ multipart request; boundary phải được gửi cùng Content-Type. */
        void onReady(byte[] body, String boundary);
        /** message giải thích vì sao không đọc/kiểm tra/đóng gói được file. */
        void onError(String message);
    }

    // Hai worker giới hạn số lần đọc tệp đồng thời, tránh tạo quá nhiều thread khi user thao tác nhanh.
    private static final ExecutorService FILE_IO = Executors.newFixedThreadPool(2);
    // Callback giao diện phải chạy trên main thread vì Android View không thread-safe.
    private static final Handler MAIN = new Handler(Looper.getMainLooper());

    private MultipartUpload() { }

    /**
     * Đọc Uri bất đồng bộ, áp MIME/kích thước, tạo multipart bytes rồi gọi callback.
     * fieldName phải trùng tên trường file mà endpoint backend mong đợi; callback nhận kết quả ở main thread.
     */
    public static void prepare(Context context, Uri uri, String fieldName, String fileName,
                               boolean imageOnly, String unsupportedTypeError, long maxBytes,
                               String sizeError, Callback callback) {
        // Đọc nội dung Uri do document provider cấp trên worker trước khi tạo multipart bytes.
        Context appContext = context.getApplicationContext();
        FILE_IO.execute(() -> {
            try (InputStream input = appContext.getContentResolver().openInputStream(uri)) {
                if (input == null) throw new IOException("Không mở được tệp đã chọn.");
                ByteArrayOutputStream file = new ByteArrayOutputStream();
                // Đọc theo từng khối 8 KiB để không phải yêu cầu provider trả cả file trong một lần.
                byte[] buffer = new byte[8192];
                int count;
                while ((count = input.read(buffer)) != -1) {
                    file.write(buffer, 0, count);
                    // Dừng ngay khi vượt ngưỡng thay vì tiếp tục chiếm RAM cho file không hợp lệ.
                    if (file.size() > maxBytes) throw new IOException(sizeError);
                }

                String boundary = "TimViecLam-" + UUID.randomUUID();
                String resolvedName = fileName == null || fileName.isEmpty()
                        ? displayName(appContext, uri) : fileName;
                byte[] fileBytes = file.toByteArray();
                String resolvedMime = UploadMime.detect(fileBytes, imageOnly, unsupportedTypeError);
                String safeName = resolvedName.replace("\"", "").replace("\r", "").replace("\n", "");
                ByteArrayOutputStream body = new ByteArrayOutputStream(fileBytes.length + 512);
                body.write(("--" + boundary + "\r\nContent-Disposition: form-data; name=\""
                        + fieldName + "\"; filename=\"" + safeName + "\"\r\nContent-Type: "
                        + resolvedMime + "\r\n\r\n").getBytes(StandardCharsets.UTF_8));
                body.write(fileBytes);
                body.write(("\r\n--" + boundary + "--\r\n").getBytes(StandardCharsets.UTF_8));
                byte[] payload = body.toByteArray();
                MAIN.post(() -> callback.onReady(payload, boundary));
            } catch (IOException | SecurityException | IllegalArgumentException error) {
                String message = error.getMessage();
                MAIN.post(() -> callback.onError(message == null || message.isEmpty()
                        ? "Không đọc được tệp đã chọn." : message));
            }
        });
    }

    /** Lấy tên file từ document provider; nếu provider không cấp tên thì dùng nhãn dự phòng. */
    private static String displayName(Context context, Uri uri) {
        try (Cursor cursor = context.getContentResolver().query(uri, null, null, null, null)) {
            if (cursor != null && cursor.moveToFirst()) {
                int column = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                if (column >= 0) {
                    String name = cursor.getString(column);
                    if (name != null && !name.isEmpty()) return name;
                }
            }
        } catch (Exception ignored) { }
        return "upload";
    }
}
