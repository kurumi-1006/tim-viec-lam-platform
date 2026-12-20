package com.timkiemvieclam.adapter;

import android.content.Context;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.BaseAdapter;
import android.widget.TextView;
import android.widget.ImageView;
import android.widget.ImageButton;
import com.squareup.picasso.Callback;

import com.timkiemvieclam.R;
import com.timkiemvieclam.model.Job;
import com.timkiemvieclam.network.RemoteImageLoader;

import java.util.List;

/**
 * Biến từng đối tượng Job thành một hàng trong ListView và chuyển click về màn hình sở hữu danh sách.
 * Danh sách Job, Context và callback được truyền vào constructor; adapter không tự gọi API.
 * Tách adapter giúp nhiều màn hình dùng chung cách trình bày thẻ việc và xử lý ảnh/logo.
 */
public class JobAdapter extends BaseAdapter {
    /** Giao diện callback để màn hình quyết định hành vi khi người dùng lưu/bỏ lưu một việc. */
    public interface SaveListener { void onSave(Job job); }
    /** Giao diện callback để màn hình điều hướng tới chi tiết của việc được chọn. */
    public interface OpenListener { void onOpen(Job job); }

    private static final class ViewHolder {
        // Nhóm thông tin chính người tìm việc cần đọc khi lướt danh sách.
        final TextView title;
        final TextView company;
        final TextView meta;
        final TextView fallback;
        final ImageView logo;
        final ImageButton save;

        /** Lấy view con một lần khi tạo hàng; các lần cuộn sau tái sử dụng tham chiếu này. */
        ViewHolder(View row) {
            title = row.findViewById(R.id.job_title);
            company = row.findViewById(R.id.job_company);
            meta = row.findViewById(R.id.job_meta);
            logo = row.findViewById(R.id.job_logo);
            fallback = row.findViewById(R.id.job_logo_fallback);
            save = row.findViewById(R.id.job_save_button);
        }
    }

    // Context dùng inflate layout và nạp tài nguyên của từng hàng.
    private final Context context;
    // Nguồn dữ liệu đang hiển thị; vị trí trong ListView ánh xạ trực tiếp sang phần tử ở đây.
    private final List<Job> jobs;
    // Callback do Fragment/Activity cung cấp; adapter chỉ phát sự kiện, không sở hữu nghiệp vụ lưu.
    private final SaveListener saveListener;
    // Callback mở chi tiết việc khi người dùng chạm vào hàng.
    private final OpenListener openListener;
    // Ẩn/hiện nút trái tim tùy màn hình có cho phép thao tác lưu hay không.
    private boolean allowSave = true;

    /** Dùng khi danh sách không có thao tác lưu, chẳng hạn danh sách gợi ý chỉ đọc. */
    public JobAdapter(Context context, List<Job> jobs) {
        this(context, jobs, job -> { });
    }

    /** Nhận callback lưu; callback mở chi tiết mặc định không thực hiện gì nếu màn chỉ cần lưu. */
    public JobAdapter(Context context, List<Job> jobs, SaveListener saveListener) {
        this(context, jobs, saveListener, job -> { });
    }

    /** Tạo adapter đầy đủ; quyền lưu và điều hướng do màn hình gọi quyết định. */
    public JobAdapter(Context context, List<Job> jobs, SaveListener saveListener, OpenListener openListener) {
        this.context = context;
        this.jobs = jobs;
        this.saveListener = saveListener;
        this.openListener = openListener;
    }

    /** Bật/tắt thao tác lưu mà không thay đổi dữ liệu hoặc quyền trên máy chủ. */
    public void setAllowSave(boolean allowSave) {
        // Tìm kiếm công khai vẫn hiện thẻ việc cho khách nhưng không mở quyền lưu dành cho tài khoản.
        this.allowSave = allowSave;
        notifyDataSetChanged();
    }

    /** Trả số hàng để ListView tính vùng cuộn và tái sử dụng item. */
    @Override
    public int getCount() {
        return jobs.size();
    }

    /** Trả công việc tương ứng vị trí hiện tại trong nguồn danh sách. */
    @Override
    public Object getItem(int position) {
        return jobs.get(position);
    }

    /** ID ổn định theo mã công việc để ListView nhận diện phần tử. */
    @Override
    public long getItemId(int position) {
        return jobs.get(position).id.hashCode();
    }

    /** Tạo hoặc tái sử dụng một hàng rồi gắn dữ liệu và sự kiện cho đúng công việc. */
    @Override
    public View getView(int position, View convertView, ViewGroup parent) {
        // ListView tái sử dụng row cũ khi cuộn; ViewHolder tránh tìm lại các view mỗi lần bind.
        View row = convertView;
        ViewHolder holder;
        if (row == null) {
            row = LayoutInflater.from(context).inflate(R.layout.row_job, parent, false);
            holder = new ViewHolder(row);
            row.setTag(holder);
        } else {
            holder = (ViewHolder) row.getTag();
        }
        // Ghép dữ liệu của job ở vị trí hiện tại vào hàng đang xuất hiện trên màn hình.
        Job job = jobs.get(position);
        row.setOnClickListener(v -> openListener.onOpen(job));
        holder.title.setText(job.title);
        holder.company.setText(job.location.isEmpty() ? job.company : job.company + " · " + job.location);
        holder.meta.setText(job.pay + (job.type.isEmpty() ? "" : " · " + job.type));
        ImageView logo = holder.logo;
        TextView fallback = holder.fallback;
        fallback.setText(initials(job.company));
        if (job.companyLogoUrl == null || job.companyLogoUrl.trim().isEmpty()) {
            RemoteImageLoader.load("", logo, 160, 160, false, 0, null);
            logo.setVisibility(View.GONE);
            fallback.setVisibility(View.VISIBLE);
        } else {
            logo.setVisibility(View.VISIBLE);
            fallback.setVisibility(View.GONE);
            RemoteImageLoader.load(job.companyLogoUrl, logo, 160, 160, false, 0, new Callback() {
                @Override public void onSuccess() { }
                @Override public void onError(Exception error) {
                    logo.setVisibility(View.GONE);
                    fallback.setVisibility(View.VISIBLE);
                }
            });
        }
        ImageButton save = holder.save;
        save.setVisibility(allowSave ? View.VISIBLE : View.GONE);
        save.setImageResource(job.saved ? R.drawable.ic_job_heart_filled : R.drawable.ic_job_heart);
        save.setContentDescription(job.saved ? "Bỏ lưu việc làm" : "Lưu việc làm");
        save.setOnClickListener(v -> saveListener.onSave(job));
        return row;
    }

    /** Tạo chữ viết tắt dự phòng khi công ty chưa có logo hoặc ảnh không tải được. */
    private String initials(String company) {
        if (company == null || company.trim().isEmpty()) return "WB";
        String[] parts = company.trim().split("\\s+");
        return parts.length > 1 ? ("" + parts[0].charAt(0) + parts[1].charAt(0)).toUpperCase(java.util.Locale.ROOT)
                : company.substring(0, Math.min(2, company.length())).toUpperCase(java.util.Locale.ROOT);
    }
}
