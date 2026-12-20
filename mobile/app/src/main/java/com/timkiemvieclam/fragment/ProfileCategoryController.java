package com.timkiemvieclam.fragment;

import android.view.View;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

import com.timkiemvieclam.R;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Render bốn nhóm nội dung hồ sơ: giới thiệu, kinh nghiệm, học vấn và kỹ năng.
 * Nhận JSON profile từ ProfileFragment/ProfileDataController, chọn nhãn và trường dữ liệu phù hợp,
 * rồi cập nhật section XML và nút thêm/sửa. Tách renderer này giúp mỗi category có mapping riêng.
 */
final class ProfileCategoryController {
  // Fragment giữ các section XML và callback mở form chỉnh sửa.
  private final ProfileFragment owner;
  /** Giữ tham chiếu tới Fragment chứa các view hồ sơ cần render. */
  ProfileCategoryController(ProfileFragment owner) { this.owner = owner; }

  /** Ánh xạ dữ liệu profile vào section đang dùng; dữ liệu rỗng hiện empty state và nút thêm. */
  void renderProfileCategory(JSONObject profile) {
    if (!owner.isAdded() || owner.profileCategorySections[0] == null) return;
    if (profile != null) owner.currentProfileData = profile;

    // Các mảng cùng index mô tả cùng một category để vòng lặp bên dưới render theo vị trí.
    String[] titles = {"Giới thiệu", "Kinh nghiệm", "Học vấn", "Kỹ năng"};
    String[] empty = {
        "Chưa có thông tin giới thiệu bản thân",
        "Chưa có thông tin kinh nghiệm",
        "Chưa có thông tin học vấn",
        "Chưa có kỹ năng"
    };
    String[] addLabels = {"Cập nhật giới thiệu", "Thêm kinh nghiệm", "Thêm học vấn", "Cập nhật kỹ năng"};
    JSONObject freelancer = owner.currentProfileData == null
        ? null : owner.currentProfileData.optJSONObject("freelancer");
    String[] contents = new String[4];
    contents[0] = owner.optionalText(freelancer, "bio");
    contents[1] = profileRows(freelancer == null ? null : freelancer.optJSONArray("workExperience"), "title", "companyName");
    contents[2] = profileRows(freelancer == null ? null : freelancer.optJSONArray("education"), "institution", "degree");
    contents[3] = owner.skillNamesForEdit(freelancer == null ? null : freelancer.optJSONArray("skills"));

    for (int i = 0; i < owner.profileCategorySections.length; i++) {
      final int category = i;
      View section = owner.profileCategorySections[i];
      section.setVisibility(View.VISIBLE);
      TextView title = section.findViewById(R.id.profile_category_title);
      LinearLayout skeleton = section.findViewById(R.id.profile_category_skeleton);
      TextView content = section.findViewById(R.id.profile_category_content);
      TextView emptyState = section.findViewById(R.id.profile_category_empty);
      Button add = section.findViewById(R.id.profile_category_add);
      if (skeleton != null) skeleton.setVisibility(View.GONE);
      title.setText(titles[i]);
      content.setText(contents[i]);
      content.setVisibility(contents[i].isEmpty() ? View.GONE : View.VISIBLE);
      emptyState.setText(contents[i].isEmpty() ? empty[i] : "");
      emptyState.setVisibility(contents[i].isEmpty() ? View.VISIBLE : View.GONE);
      add.setText(addLabels[i]);
      add.setVisibility(View.VISIBLE);
      add.setOnClickListener(v -> owner.openProfileEditorForCategory(category));
    }
  }

  private String profileRows(JSONArray items, String primaryKey, String secondaryKey) {
    if (items == null || items.length() == 0) return "";
    StringBuilder result = new StringBuilder();
    for (int i = 0; i < items.length(); i++) {
      JSONObject item = items.optJSONObject(i);
      if (item == null) continue;
      String primary = owner.optionalText(item, primaryKey);
      String secondary = owner.optionalText(item, secondaryKey);
      if (primary.isEmpty() && secondary.isEmpty()) continue;
      if (result.length() > 0) result.append("\n\n");
      result.append(primary);
      if (!secondary.isEmpty()) result.append("\n").append(secondary);
    }
    return result.toString();
  }
}
