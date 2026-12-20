package com.timkiemvieclam.helper;

import android.content.Context;
import android.content.SharedPreferences;
import android.text.Spanned;
import android.view.View;
import android.view.ViewGroup;
import android.widget.TextView;
import android.widget.EditText;

import androidx.appcompat.app.AppCompatDelegate;
import androidx.core.os.LocaleListCompat;

import com.timkiemvieclam.R;

import java.util.Map;

/** Lưu lựa chọn ngôn ngữ và dịch các chuỗi giao diện do ứng dụng quản lý. */
public final class AppLanguage {
    // Tên kho lưu thiết lập nội bộ; dùng preferences riêng thay vì ghi vào vùng dữ liệu chia sẻ công khai.
    private static final String PREFS = "workbridge_preferences";
    // Khóa lưu mã ngôn ngữ ngắn vi/en để khởi tạo lại nhất quán sau khi app mở lại.
    private static final String KEY_LANGUAGE = "app_language";
    // Bản dịch chính xác cho nhãn cố định Việt → Anh.
    private static final Map<String, String> VI_TO_EN = AppLanguageDictionary.VI_TO_EN;
    // Bản dịch chính xác chiều ngược lại Anh → Việt.
    private static final Map<String, String> EN_TO_VI = AppLanguageDictionary.EN_TO_VI;
    // Bản dịch tiền tố cho thông báo có phần động phía sau, ví dụ số lượng hoặc tên tệp.
    private static final Map<String, String> VI_PREFIX_TO_EN = AppLanguageDictionary.VI_PREFIX_TO_EN;
    // Bản dịch tiền tố chiều ngược để giữ nguyên dữ liệu động trong câu.
    private static final Map<String, String> EN_PREFIX_TO_VI = AppLanguageDictionary.EN_PREFIX_TO_VI;

    private AppLanguage() { }

    /** Đọc ngôn ngữ đã chọn; cài đặt mới mặc định dùng tiếng Việt. */
    public static String get(Context context) {
        return preferences(context).getString(KEY_LANGUAGE, "vi");
    }

    /** Trả trạng thái ngôn ngữ để các màn hình chọn nhãn, không thay thế việc dịch chuỗi. */
    public static boolean isEnglish(Context context) { return "en".equals(get(context)); }

    /** Chuẩn hóa lựa chọn chỉ nhận en hoặc vi rồi cập nhật locale Android và bộ nhớ ứng dụng. */
    public static void set(Context context, String languageTag) {
        String language = "en".equals(languageTag) ? "en" : "vi";
        preferences(context).edit().putString(KEY_LANGUAGE, language).apply();
        AppCompatDelegate.setApplicationLocales(LocaleListCompat.forLanguageTags(language));
    }

    /** Dịch nhãn cố định của ứng dụng; giữ nguyên nội dung động do server trả về. */
    public static String text(Context context, String source) {
        return localize(source, isEnglish(context));
    }

    /** Ưu tiên bản dịch trùng toàn câu, sau đó thử tiền tố để bảo toàn phần dữ liệu thay đổi. */
    private static String localize(String source, boolean english) {
        if (source == null) return "";
        String value = source;
        if (english) {
            String exact = VI_TO_EN.get(value);
            if (exact != null) return exact;
            for (Map.Entry<String, String> entry : VI_PREFIX_TO_EN.entrySet()) {
                if (value.startsWith(entry.getKey())) return entry.getValue() + value.substring(entry.getKey().length());
            }
            return value;
        }
        String exact = EN_TO_VI.get(value);
        if (exact != null) return exact;
        for (Map.Entry<String, String> entry : EN_PREFIX_TO_VI.entrySet()) {
            if (value.startsWith(entry.getKey())) return entry.getValue() + value.substring(entry.getKey().length());
        }
        return value;
    }

    /** Áp dụng bản dịch cho TextView tĩnh và được tạo động trong cây giao diện Activity. */
    public static void applyToViewTree(Context context, View view) {
        applyToViewTree(context, view, isEnglish(context));
    }

    /** Duyệt cây View theo cách đệ quy để đổi các nhãn động mà không cần Activity thay layout. */
    private static void applyToViewTree(Context context, View view, boolean english) {
        if (view == null) return;
        if (view instanceof TextView) applyToTextView(context, (TextView) view, english);
        CharSequence description = view.getContentDescription();
        if (description != null && !(description instanceof Spanned)) {
            String localized = localize(description.toString(), english);
            if (!localized.contentEquals(description)) view.setContentDescription(localized);
        }
        if (view instanceof ViewGroup) {
            ViewGroup group = (ViewGroup) view;
            for (int i = 0; i < group.getChildCount(); i++) applyToViewTree(context, group.getChildAt(i), english);
        }
    }

    /** Lưu chuỗi gốc vào tag rồi dịch lại từ gốc, tránh dịch chồng từ bản đã dịch trước đó. */
    private static void applyToTextView(Context context, TextView view, boolean english) {
        if (view.getText() instanceof Spanned || view instanceof EditText) {
            applyHint(view, english);
            return;
        }
        Object raw = view.getTag(R.id.app_language_text_state);
        TextState state = raw instanceof TextState ? (TextState) raw : null;
        String current = view.getText().toString();
        if (state == null) {
            state = new TextState(current, current, english);
            view.setTag(R.id.app_language_text_state, state);
        } else if (current.equals(state.lastRendered) && state.english == english) {
            applyHint(view, english);
            return;
        } else if (!current.equals(state.lastRendered)) {
            // Màn hình/adapter có thể đổi text sau inflate; nội dung mới được xem là nguồn để dịch lại.
            state.source = current;
        }
        String rendered = localize(state.source, english);
        if (!current.equals(rendered)) view.setText(rendered);
        state.lastRendered = rendered;
        state.english = english;

        applyHint(view, english);
    }

    /** Dịch hint độc lập với text vì hai thuộc tính có thể đổi theo vòng đời khác nhau. */
    private static void applyHint(TextView view, boolean english) {
        CharSequence hint = view.getHint();
        if (hint != null && !(hint instanceof Spanned)) {
            Object hintRaw = view.getTag(R.id.app_language_hint_state);
            TextState hintState = hintRaw instanceof TextState ? (TextState) hintRaw : null;
            String currentHint = hint.toString();
            if (hintState == null) {
                hintState = new TextState(currentHint, currentHint, english);
                view.setTag(R.id.app_language_hint_state, hintState);
            } else if (currentHint.equals(hintState.lastRendered) && hintState.english == english) {
                return;
            } else if (!currentHint.equals(hintState.lastRendered)) {
                hintState.source = currentHint;
            }
            String translatedHint = localize(hintState.source, english);
            if (!currentHint.equals(translatedHint)) view.setHint(translatedHint);
            hintState.lastRendered = translatedHint;
            hintState.english = english;
        }
    }

    /** Dùng application context để preferences không giữ Activity sau khi màn hình bị hủy. */
    private static SharedPreferences preferences(Context context) {
        return context.getApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    /** Giữ nguồn, kết quả cuối và ngôn ngữ để nhận biết nội dung đã bị màn hình cập nhật. */
    private static final class TextState {
        // Chuỗi nguyên gốc trước khi dịch; luôn là nguồn cho lần đổi ngôn ngữ tiếp theo.
        String source;
        // Nội dung hiện tại view đã nhận từ helper, giúp phân biệt với text mới do adapter đặt.
        String lastRendered;
        // Ngôn ngữ đã dùng để tạo lastRendered.
        boolean english;
        TextState(String source, String lastRendered, boolean english) {
            this.source = source;
            this.lastRendered = lastRendered;
            this.english = english;
        }
    }
}
