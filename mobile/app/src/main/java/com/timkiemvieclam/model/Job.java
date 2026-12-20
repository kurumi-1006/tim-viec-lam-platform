package com.timkiemvieclam.model;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.ParseException;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.TimeZone;

/**
 * Mô hình hiển thị việc làm được tạo từ một JSONObject trả về bởi mobile API.
 * Constructor chuẩn hóa tên công ty, địa điểm, lương và trạng thái trước khi card/detail đọc dữ liệu.
 * Dùng chung cho Home, kết quả tìm kiếm, việc đã lưu và màn chi tiết để các màn hình nhất quán.
 */
public class Job {
    // Các trường cơ bản mà thẻ việc và màn chi tiết hiển thị; chuỗi rỗng nghĩa là API không có giá trị.
    public final String id, title, company, companyLogoUrl, location, pay, type, description, category, status, currency;
    // Thông tin lịch làm việc và thời hạn tin tuyển dụng.
    public final String workArrangement, postedDate, closingDate, skills;
    // Mức lương thô đã chuẩn hóa; chỉ có số liệu khi currency phù hợp với app mobile (VND).
    public final String salaryMin, salaryMax;
    // Dữ liệu doanh nghiệp dùng ở phần chi tiết công ty trong màn chi tiết việc.
    public final String companyLocation, companyDescription, industry, companySize, companyWebsite;
    // ID và loại thực thể doanh nghiệp để mở/follow đúng công ty, tránh nhầm organization với client.
    public final String companyId, companyScope;
    // Cờ hiển thị làm từ xa/xác minh; hai bộ đếm phục vụ thông tin tổng quan.
    public final boolean remote, companyVerified;
    public final int minExperienceMonths, applicationCount;
    // Trạng thái cá nhân của user hiện tại; thay đổi sau khi lưu hoặc bỏ lưu việc.
    public boolean saved;

    /**
     * Đọc API JSON một lần và chuẩn hóa thành dữ liệu màn hình.
     * @param json object công việc do endpoint việc làm trả về; object này có thể chứa organization/client lồng nhau.
     */
    public Job(JSONObject json) {
        // Chuẩn hóa response tại đây để danh sách và chi tiết cùng dùng một kiểu dữ liệu hiển thị.
        // Giữ các giá trị mặc định có thể đọc được khi backend thiếu trường, để card không in "null".
        id = json.optString("id");
        title = json.optString("title", "Việc làm");

        // API có thể mô tả doanh nghiệp qua organization hoặc client; ưu tiên organization khi xác định hồ sơ công ty.
        JSONObject client = json.optJSONObject("client");
        JSONObject organization = json.optJSONObject("organization");
        String organizationId = text(organization, "id");
        companyId = !organizationId.isEmpty() ? organizationId : text(client, "id");
        companyScope = !organizationId.isEmpty()
                ? "organization" : "client";
        String companyName = firstNonEmpty(text(client, "companyName"), text(organization, "name"));
        company = companyName.isEmpty() ? "Doanh nghiệp" : companyName;
        String clientLogo = client == null || client.isNull("logoUrl") ? "" : client.optString("logoUrl", "");
        String organizationLogo = organization == null || organization.isNull("logoUrl")
                ? "" : organization.optString("logoUrl", "");
        companyLogoUrl = !clientLogo.isEmpty() ? clientLogo : organizationLogo;

        remote = json.optBoolean("isRemote", false);
        location = readLocation(json, remote);
        workArrangement = readArrangements(json, remote);
        companyLocation = text(client, "location");
        companyDescription = firstNonEmpty(text(organization, "descriptionVi"), text(organization, "description"));
        industry = firstNonEmpty(text(organization, "industryVi"), text(organization, "industry"));
        companySize = text(organization, "sizeBand");
        companyWebsite = text(organization, "website");
        companyVerified = "VERIFIED".equals(text(organization, "verificationStatus"));

        // Mobile chỉ hiển thị VND; nếu API trả loại tiền khác thì bỏ số tiền và dùng nhãn thỏa thuận,
        // tránh gắn nhãn VND sai cho giá trị USD hoặc đơn vị tiền tệ chưa hỗ trợ.
        boolean vnd = "VND".equalsIgnoreCase(json.optString("currency", "VND"));
        long min = vnd ? json.optLong("salaryMin", 0) : 0;
        long max = vnd ? json.optLong("salaryMax", 0) : 0;
        salaryMin = vnd ? amount(json, "salaryMin") : "";
        salaryMax = vnd ? amount(json, "salaryMax") : "";
        currency = "VND";
        String displayPay;
        if (min > 0 && max > 0) displayPay = money(min) + "–" + money(max) + " " + currency;
        else if (min > 0) displayPay = "Từ " + money(min) + " " + currency;
        else if (max > 0) displayPay = "Đến " + money(max) + " " + currency;
        else displayPay = "Thỏa thuận";
        pay = vnd ? json.optString("displayPay", displayPay) : "Thỏa thuận";

        String rawType = json.optString("employmentType", json.optString("type", ""));
        if ("PART_TIME".equals(rawType)) type = "Bán thời gian";
        else if ("FULL_TIME".equals(rawType)) type = "Toàn thời gian";
        else if ("INTERNSHIP".equals(rawType)) type = "Thực tập";
        else if ("CONTRACT".equals(rawType)) type = "Hợp đồng";
        else if ("TEMPORARY".equals(rawType)) type = "Thời vụ";
        else type = rawType.replace('_', ' ');

        description = json.optString("description", "");
        category = json.optString("category", "EMPLOYMENT");
        minExperienceMonths = json.has("minExperienceMonths") && !json.isNull("minExperienceMonths")
                ? json.optInt("minExperienceMonths", -1) : -1;
        JSONObject counts = json.optJSONObject("_count");
        applicationCount = counts == null ? json.optInt("applicationCount", 0)
                : counts.optInt("applications", 0);
        status = json.optString("status", "OPEN");
        postedDate = displayDate(firstNonEmpty(json.optString("publishedAt", ""), json.optString("createdAt", "")));
        closingDate = displayDate(json.optString("closesAt", ""));
        skills = readSkills(json.optJSONArray("skills"));
    }

    private static String amount(JSONObject json, String key) {
        // JSON có thể chứa null thật hoặc thiếu trường; trả chuỗi rỗng để không hiện chữ "null" trên UI.
        Object value = json.opt(key);
        return value == null || value == JSONObject.NULL ? "" : value.toString();
    }

    /**
     * Đọc một trường JSON dạng chữ an toàn với object lồng bị thiếu hoặc có giá trị null.
     * Quy ước của mô hình là dùng chuỗi rỗng cho dữ liệu không có, để các lớp giao diện
     * kiểm tra nội dung bằng isEmpty() thay vì phải phân biệt null, "null" và chuỗi thật.
     */
    private static String text(JSONObject json, String key) {
        // Chuẩn hóa các trường con tùy chọn, bao gồm giá trị null được một số API tuần tự hóa thành chuỗi.
        if (json == null) return "";
        Object value = json.opt(key);
        if (value == null || value == JSONObject.NULL) return "";
        String result = value.toString().trim();
        return "null".equalsIgnoreCase(result) ? "" : result;
    }

    /** Ghép các địa điểm duy nhất của việc; nếu API thiếu locations thì dùng trường location dự phòng. */
    private static String readLocation(JSONObject json, boolean remote) {
        // Duyệt toàn bộ địa điểm, loại trùng nhưng vẫn giữ thứ tự backend gửi để tạo nhãn ngắn và ổn định.
        JSONArray locations = json.optJSONArray("locations");
        if (locations == null || locations.length() == 0) {
            String fallback = json.optString("location", "");
            return fallback.isEmpty() && remote ? "Từ xa" : fallback;
        }
        LinkedHashSet<String> places = new LinkedHashSet<>();
        for (int i = 0; i < locations.length(); i++) {
            JSONObject item = locations.optJSONObject(i);
            if (item == null) continue;
            LinkedHashSet<String> parts = new LinkedHashSet<>();
            String city = item.optString("city", "");
            String region = item.optString("region", "");
            String countryCode = item.optString("countryCode", "");
            if (!city.isEmpty()) parts.add(city);
            if (!region.isEmpty()) parts.add(region);
            if ("VN".equalsIgnoreCase(countryCode)) parts.add("Việt Nam");
            else if (!countryCode.isEmpty()) parts.add(countryCode);
            String arrangement = item.optString("workArrangement", "");
            String place = join(parts, ", ");
            if ("REMOTE".equalsIgnoreCase(arrangement)) place = place.isEmpty() ? "Từ xa" : "Từ xa · " + place;
            if (!place.isEmpty()) places.add(place);
        }
        String result = join(places, " · ");
        return result.isEmpty() ? json.optString("location", remote ? "Từ xa" : "") : result;
    }

    /** Chuyển mã ONSITE/HYBRID/REMOTE thành nhãn ngắn để hiện ở card và detail. */
    private static String readArrangements(JSONObject json, boolean remote) {
        // Gộp các kiểu làm việc của mọi địa điểm; một tin có nhiều địa điểm có thể có nhiều cách làm.
        LinkedHashSet<String> values = new LinkedHashSet<>();
        JSONArray locations = json.optJSONArray("locations");
        if (locations != null) {
            for (int i = 0; i < locations.length(); i++) {
                JSONObject item = locations.optJSONObject(i);
                if (item == null) continue;
                String raw = item.optString("workArrangement", "").toUpperCase(Locale.ROOT);
                if ("ONSITE".equals(raw)) values.add("Tại văn phòng");
                else if ("HYBRID".equals(raw)) values.add("Linh hoạt (hybrid)");
                else if ("REMOTE".equals(raw)) values.add("Từ xa");
            }
        }
        if (values.isEmpty() && remote) values.add("Từ xa");
        return join(values, " · ");
    }

    /** Lấy tên kỹ năng từ mảng JSON và nối thành chuỗi cho giao diện. */
    private static String readSkills(JSONArray list) {
        // Chỉ đọc tên kỹ năng đã được backend nối với dữ liệu skill, kèm phân biệt bắt buộc/ưu tiên.
        if (list == null) return "";
        List<String> values = new ArrayList<>();
        for (int i = 0; i < list.length(); i++) {
            JSONObject row = list.optJSONObject(i);
            JSONObject skill = row == null ? null : row.optJSONObject("skill");
            if (skill == null) continue;
            String name = skill.optString("name", "");
            if (name.isEmpty()) continue;
            boolean required = row.optBoolean("isRequired", true);
            values.add(name + (required ? " (bắt buộc)" : " (ưu tiên)"));
        }
        return join(values, " · ");
    }

    /** Chuyển ngày ISO từ API thành nhãn thân thiện; dữ liệu không đọc được được giữ nguyên để không mất thông tin. */
    private static String displayDate(String raw) {
        // API có thể trả timestamp hoặc chỉ ngày; phần ngày ISO đầu chuỗi đủ để trình bày ngày đăng/hết hạn.
        if (raw == null || raw.isEmpty()) return "";
        String datePart = raw.length() >= 10 ? raw.substring(0, 10) : raw;
        SimpleDateFormat input = new SimpleDateFormat("yyyy-MM-dd", Locale.ROOT);
        input.setTimeZone(TimeZone.getTimeZone("UTC"));
        try {
            Date date = input.parse(datePart);
            return date == null ? raw : new SimpleDateFormat("dd/MM/yyyy", new Locale("vi", "VN")).format(date);
        } catch (ParseException ignored) {
            return raw;
        }
    }

    private static String firstNonEmpty(String first, String second) {
        return first == null || first.trim().isEmpty() ? (second == null ? "" : second) : first;
    }

    /** Nối các nhãn không rỗng theo đúng thứ tự, tránh dấu phân cách thừa ở đầu/cuối. */
    private static String join(Iterable<String> values, String separator) {
        StringBuilder result = new StringBuilder();
        for (String value : values) {
            if (value == null || value.trim().isEmpty()) continue;
            if (result.length() > 0) result.append(separator);
            result.append(value.trim());
        }
        return result.toString();
    }

    /** Định dạng số lương có dấu phân tách hàng nghìn theo thiết lập vùng của thiết bị. */
    private static String money(long amount) {
        return String.format(Locale.getDefault(), "%,d", amount);
    }
}
