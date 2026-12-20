package com.timkiemvieclam.helper;

import android.content.Context;
import android.content.DialogInterface;
import android.annotation.SuppressLint;
import android.view.View;

import androidx.appcompat.app.AlertDialog;

/** Tạo dialog dùng chung với nhãn nút và danh sách lựa chọn theo ngôn ngữ ứng dụng. */
public final class LocalizedAlertDialogBuilder extends AlertDialog.Builder {
    // Builder gốc không giữ Context truy cập được; giữ context để dịch nội dung trước khi hiển thị.
    private final Context context;

    /** Tạo builder Material/AppCompat và gắn ngữ cảnh ngôn ngữ của ứng dụng. */
    public LocalizedAlertDialogBuilder(Context context) {
        super(context);
        this.context = context;
    }

    @Override public AlertDialog.Builder setTitle(CharSequence title) {
        return super.setTitle(localize(title));
    }

    @Override public AlertDialog.Builder setMessage(CharSequence message) {
        return super.setMessage(localize(message));
    }

    @Override public AlertDialog.Builder setPositiveButton(CharSequence text, DialogInterface.OnClickListener listener) {
        return super.setPositiveButton(localize(text), listener);
    }

    @Override public AlertDialog.Builder setNegativeButton(CharSequence text, DialogInterface.OnClickListener listener) {
        return super.setNegativeButton(localize(text), listener);
    }

    @Override public AlertDialog.Builder setNeutralButton(CharSequence text, DialogInterface.OnClickListener listener) {
        return super.setNeutralButton(localize(text), listener);
    }

    @SuppressLint("RestrictedApi")
    @Override public AlertDialog.Builder setView(View view) {
        AppLanguage.applyToViewTree(context, view);
        return super.setView(view);
    }

    @SuppressLint("RestrictedApi")
    @Override public AlertDialog.Builder setView(View view, int left, int top, int right, int bottom) {
        AppLanguage.applyToViewTree(context, view);
        return super.setView(view, left, top, right, bottom);
    }

    @Override public AlertDialog.Builder setItems(CharSequence[] items, DialogInterface.OnClickListener listener) {
        return super.setItems(localize(items), listener);
    }

    @Override public AlertDialog.Builder setSingleChoiceItems(CharSequence[] items, int checkedItem,
                                                               DialogInterface.OnClickListener listener) {
        return super.setSingleChoiceItems(localize(items), checkedItem, listener);
    }

    @Override public AlertDialog.Builder setMultiChoiceItems(CharSequence[] items, boolean[] checkedItems,
                                                              DialogInterface.OnMultiChoiceClickListener listener) {
        return super.setMultiChoiceItems(localize(items), checkedItems, listener);
    }

    /** Dịch một nhãn dialog, đồng thời để nguyên null để tương thích cách dùng Builder gốc. */
    private CharSequence localize(CharSequence value) {
        return value == null ? null : AppLanguage.text(context, value.toString());
    }

    /** Dịch từng lựa chọn trong menu mà không thay đổi thứ tự ánh xạ tới callback. */
    private CharSequence[] localize(CharSequence[] values) {
        if (values == null) return null;
        CharSequence[] translated = new CharSequence[values.length];
        for (int i = 0; i < values.length; i++) translated[i] = localize(values[i]);
        return translated;
    }
}
