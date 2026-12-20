import { PrismaClient } from '@prisma/client';

/**
 * Them bo du lieu mau danh rieng cho ban web.
 * Script chi chay voi database timvieclam o moi truong phat trien, khong sua
 * hoac xoa cac tai khoan va tin dang khong thuoc bo du lieu nay.
 */
const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error('Thieu DATABASE_URL, dung seed de tranh ghi nham database.');

const database = new URL(databaseUrl);
const allowedHosts = new Set(['localhost', '127.0.0.1', 'postgres']);
if (!allowedHosts.has(database.hostname) || database.pathname !== '/timvieclam') {
  throw new Error('Seed web chi duoc phep chay voi database timvieclam cuc bo.');
}
if (process.env.NODE_ENV === 'production') {
  throw new Error('Khong chay du lieu mau trong production.');
}

const prisma = new PrismaClient();
const now = new Date();
const closeDate = new Date(now.getTime() + 45 * 24 * 60 * 60 * 1000);

function jobDescription(overview, responsibilities, requirements, benefits, application) {
  return [
    'Mô tả công việc', overview,
    'Trách nhiệm chính', ...responsibilities.map((item) => `- ${item}`),
    'Yêu cầu', ...requirements.map((item) => `- ${item}`),
    'Quyền lợi', ...benefits.map((item) => `- ${item}`),
    'Quy trình ứng tuyển', ...application.map((item) => `- ${item}`),
  ].join('\n');
}

const companies = [
  {
    id: 'a1000000-0000-4000-8000-000000000001',
    userId: 'a2000000-0000-4000-8000-000000000001',
    slug: 'sao-bac-digital',
    name: 'Sao Bắc Digital',
    industry: 'Công nghệ thông tin',
    logoUrl: '/company-logos/sao-bac-digital.svg',
    sizeBand: '100–500 nhân viên',
    location: 'Hà Nội, Việt Nam',
    website: 'https://saobac.example',
    intro: 'Đội ngũ công nghệ phát triển nền tảng số cho doanh nghiệp Việt Nam, chú trọng chất lượng sản phẩm và môi trường học hỏi.',
  },
  {
    id: 'a1000000-0000-4000-8000-000000000002',
    userId: 'a2000000-0000-4000-8000-000000000002',
    slug: 'moc-mac-foods',
    name: 'Mộc Mạc Foods',
    industry: 'Thực phẩm và đồ uống',
    logoUrl: '/company-logos/moc-mac-foods.svg',
    sizeBand: '50–200 nhân viên',
    location: 'TP. Hồ Chí Minh, Việt Nam',
    website: 'https://mocmacfoods.example',
    intro: 'Doanh nghiệp thực phẩm nội địa đang mở rộng hệ thống phân phối và đầu tư vào thương mại điện tử.',
  },
  {
    id: 'a1000000-0000-4000-8000-000000000003',
    userId: 'a2000000-0000-4000-8000-000000000003',
    slug: 'an-tam-finance',
    name: 'An Tâm Finance',
    industry: 'Tài chính và ngân hàng',
    logoUrl: '/company-logos/an-tam-finance.svg',
    sizeBand: '500–1.000 nhân viên',
    location: 'TP. Hồ Chí Minh, Việt Nam',
    website: 'https://antamfinance.example',
    intro: 'Tổ chức tài chính số tập trung vào dịch vụ thuận tiện, minh bạch và an toàn cho khách hàng cá nhân.',
  },
  {
    id: 'a1000000-0000-4000-8000-000000000004',
    userId: 'a2000000-0000-4000-8000-000000000004',
    slug: 'bien-xanh-logistics',
    name: 'Biển Xanh Logistics',
    industry: 'Vận tải và logistics',
    logoUrl: '/company-logos/bien-xanh-logistics.svg',
    sizeBand: '200–500 nhân viên',
    location: 'Đà Nẵng, Việt Nam',
    website: 'https://bienxanhlogistics.example',
    intro: 'Đơn vị vận hành chuỗi cung ứng và giao nhận tại nhiều tỉnh thành, ứng dụng dữ liệu để tối ưu vận hành.',
  },
];

const roles = [
  {
    id: 'a3000000-0000-4000-8000-000000000001', company: 0,
    title: 'Frontend Developer – React', salaryMin: 22000000, salaryMax: 38000000,
    city: 'Hà Nội', experience: 24, arrangement: 'HYBRID',
    description: jobDescription(
      'Sao Bắc Digital đang phát triển các sản phẩm quản trị doanh nghiệp và cần bổ sung Frontend Developer cho nhóm sản phẩm. Bạn sẽ làm việc cùng product owner, UX/UI designer và kỹ sư backend để đưa thiết kế đã thống nhất thành giao diện ổn định, dễ sử dụng trên desktop và thiết bị di động. Vị trí làm việc hybrid tại Hà Nội, trao đổi lịch lên văn phòng với nhóm trong tuần.',
      ['Phát triển và bảo trì các trang, biểu mẫu, bảng dữ liệu và luồng quản trị bằng React và TypeScript.', 'Tích hợp REST API, xử lý trạng thái tải, dữ liệu rỗng, lỗi và xác thực dữ liệu đầu vào.', 'Phối hợp với designer để kiểm tra responsive, khả năng truy cập bàn phím và tính nhất quán của component.', 'Viết unit/component test cho các luồng quan trọng, tham gia review pull request và xử lý lỗi sau khi phát hành.', 'Theo dõi hiệu năng phía trình duyệt và trao đổi sớm khi yêu cầu hoặc API chưa rõ.'],
      ['Có ít nhất 2 năm kinh nghiệm làm giao diện web với React và TypeScript.', 'Nắm vững HTML, CSS, JavaScript hiện đại và cách xây dựng giao diện responsive.', 'Đã từng tích hợp REST API, quản lý trạng thái giao diện và sử dụng Git trong nhóm.', 'Biết viết kiểm thử giao diện hoặc từng sử dụng thư viện component là lợi thế.', 'Có khả năng đọc tài liệu kỹ thuật, trình bày lựa chọn và tiếp nhận phản hồi trong code review.'],
      ['Dải thu nhập hiển thị trên tin là mức gross tham khảo theo tháng, trao đổi theo năng lực và phạm vi trách nhiệm.', 'Được tham gia bảo hiểm và các chế độ theo quy định áp dụng của doanh nghiệp.', 'Có ngân sách học tập nội bộ, review mục tiêu định kỳ và cơ hội phát triển theo chuyên môn.', 'Thiết bị làm việc và lịch hybrid được thống nhất với quản lý trực tiếp.'],
      ['Nộp CV hoặc hồ sơ dự án qua nút ứng tuyển, ưu tiên đính kèm sản phẩm đã tham gia.', 'Nhóm tuyển dụng xem hồ sơ, sau đó trao đổi kỹ thuật và phỏng vấn phối hợp với nhóm sản phẩm.', 'Kết quả và thời gian dự kiến được thông báo qua email hoặc hệ thống sau từng vòng.'],
    ),
  },
  {
    id: 'a3000000-0000-4000-8000-000000000002', company: 0,
    title: 'Backend Developer – Java', salaryMin: 28000000, salaryMax: 45000000,
    city: 'Hà Nội', experience: 36, arrangement: 'HYBRID',
    description: jobDescription(
      'Nhóm nền tảng của Sao Bắc Digital xây dựng các dịch vụ dùng chung cho sản phẩm quản trị doanh nghiệp. Backend Developer sẽ tham gia từ lúc làm rõ nghiệp vụ đến triển khai, giám sát và cải thiện dịch vụ. Mô hình làm việc hybrid tại Hà Nội, phối hợp thường xuyên với frontend, kiểm thử và product owner.',
      ['Thiết kế API và phát triển dịch vụ bằng Java, Spring Boot theo hợp đồng dữ liệu đã thống nhất.', 'Thiết kế truy vấn, cấu trúc dữ liệu và tối ưu các điểm nghẽn đã được đo lường trên PostgreSQL hoặc hệ quản trị tương đương.', 'Bổ sung unit/integration test, log có ngữ cảnh và tài liệu endpoint để hỗ trợ vận hành.', 'Tham gia review thiết kế, phân tích sự cố và đề xuất thay đổi có kiểm soát tương thích ngược.', 'Phối hợp triển khai theo pipeline, theo dõi chỉ số sau phát hành và cập nhật hướng dẫn kỹ thuật.'],
      ['Có ít nhất 3 năm kinh nghiệm phát triển backend với Java và Spring Boot.', 'Hiểu REST API, SQL, transaction, xác thực và các nguyên tắc bảo vệ dữ liệu.', 'Có kinh nghiệm viết kiểm thử, đọc log và làm việc với Git trong quy trình review.', 'Biết Docker, message queue hoặc hệ thống phân tán là lợi thế.', 'Có thể giải thích trade-off kỹ thuật và phối hợp giải quyết vấn đề theo nhóm.'],
      ['Dải thu nhập gross theo tháng được trao đổi dựa trên kinh nghiệm và mức độ phù hợp.', 'Chế độ bảo hiểm và nghỉ phép theo quy định doanh nghiệp và pháp luật hiện hành.', 'Có review chuyên môn định kỳ, thời gian học công nghệ phục vụ công việc và lộ trình phát triển kỹ thuật.', 'Được cấp thiết bị làm việc theo chính sách nội bộ.'],
      ['Nộp CV kèm mô tả ngắn một dịch vụ hoặc API bạn từng phát triển.', 'Quy trình gồm trao đổi với tuyển dụng, phỏng vấn kỹ thuật và trao đổi với quản lý nhóm.', 'Doanh nghiệp thông báo kết quả qua email sau khi hoàn tất đánh giá.'],
    ),
  },
  {
    id: 'a3000000-0000-4000-8000-000000000003', company: 0,
    title: 'Chuyên viên kiểm thử phần mềm', salaryMin: 16000000, salaryMax: 26000000,
    city: 'Hà Nội', experience: 12, arrangement: 'ONSITE',
    description: jobDescription(
      'Chuyên viên kiểm thử làm việc với nhóm phát triển sản phẩm quản trị doanh nghiệp tại Hà Nội. Vị trí tập trung vào kiểm thử web theo yêu cầu và rủi ro thực tế, đồng thời giúp nhóm phát hiện sớm lỗi trước khi tính năng đến tay khách hàng. Nhân sự mới được tiếp nhận tài liệu sản phẩm và quy trình kiểm thử hiện có.',
      ['Đọc user story, tiêu chí nghiệm thu và đặt câu hỏi khi còn điểm chưa rõ.', 'Thiết kế test case, chuẩn bị dữ liệu kiểm thử và thực hiện kiểm thử chức năng, hồi quy.', 'Ghi nhận lỗi kèm bước tái hiện, kết quả mong đợi, kết quả thực tế và thông tin môi trường.', 'Kiểm tra lại lỗi sau khi sửa, phối hợp với kỹ sư và cập nhật trạng thái kiểm thử.', 'Tham gia rà soát checklist phát hành và tổng hợp kết quả kiểm thử theo sprint.'],
      ['Tốt nghiệp hoặc đang có nền tảng phù hợp về CNTT, hệ thống thông tin hoặc kiểm thử phần mềm.', 'Có từ 1 năm kinh nghiệm kiểm thử web hoặc ứng dụng, hiểu vòng đời lỗi và kiểm thử hồi quy.', 'Biết SQL cơ bản, sử dụng công cụ quản lý công việc và đọc API bằng Postman là lợi thế.', 'Viết báo cáo rõ ràng, chú ý chi tiết và trao đổi được với nhiều vai trò trong nhóm.', 'Biết automation test là điểm cộng, vị trí vẫn có phần kiểm thử thủ công.'],
      ['Dải lương gross tháng trao đổi theo kinh nghiệm và kết quả phỏng vấn.', 'Được hướng dẫn sản phẩm, quy trình và tiêu chuẩn ghi nhận lỗi khi bắt đầu.', 'Chế độ nghỉ phép và bảo hiểm theo chính sách áp dụng.', 'Có cơ hội học thêm kiểm thử API, automation và quy trình đảm bảo chất lượng.'],
      ['Gửi CV nêu rõ loại sản phẩm và phạm vi kiểm thử đã thực hiện.', 'Các bước dự kiến gồm trao đổi tuyển dụng, bài tập tình huống ngắn và phỏng vấn chuyên môn.', 'Ứng viên nhận thông tin vòng tiếp theo qua email.'],
    ),
  },
  {
    id: 'a3000000-0000-4000-8000-000000000004', company: 0,
    title: 'Thực tập sinh phân tích dữ liệu', salaryMin: 5000000, salaryMax: 8000000,
    city: 'Hà Nội', experience: 0, arrangement: 'ONSITE',
    description: jobDescription(
      'Chương trình thực tập phân tích dữ liệu tại nhóm sản phẩm của Sao Bắc Digital dành cho sinh viên năm cuối hoặc mới tốt nghiệp. Thực tập sinh làm việc cùng một người hướng dẫn, bắt đầu từ các báo cáo vận hành có phạm vi rõ ràng và được trao đổi cách kiểm tra chất lượng dữ liệu trước khi chia sẻ kết quả.',
      ['Làm sạch dữ liệu bảng tính theo hướng dẫn và ghi chú các giá trị thiếu hoặc bất thường.', 'Cập nhật báo cáo tuần, kiểm tra công thức và đối chiếu chỉ số với nguồn dữ liệu được cấp.', 'Dùng SQL cơ bản để lấy dữ liệu phục vụ câu hỏi phân tích đã được phê duyệt.', 'Trình bày xu hướng quan sát được bằng bảng hoặc biểu đồ đơn giản, nêu rõ giới hạn của dữ liệu.', 'Tham dự buổi hướng dẫn và báo cáo tiến độ thực tập định kỳ.'],
      ['Sinh viên năm cuối hoặc mới tốt nghiệp ngành hệ thống thông tin, thống kê, kinh tế hoặc ngành liên quan.', 'Sử dụng được Excel hoặc Google Sheets với công thức, lọc, pivot table cơ bản.', 'Có kiến thức SQL nhập môn; chưa yêu cầu kinh nghiệm làm việc toàn thời gian.', 'Cẩn thận, tôn trọng quy định bảo mật và sẵn sàng hỏi khi dữ liệu chưa rõ.', 'Có thể tham gia thực tập toàn thời gian trong thời gian đã thống nhất với nhà trường.'],
      ['Khoản hỗ trợ thực tập theo dải hiển thị, mức cụ thể căn cứ thời gian tham gia.', 'Có người hướng dẫn, checklist đầu việc và phản hồi theo từng giai đoạn.', 'Được sử dụng dữ liệu demo hoặc dữ liệu đã loại thông tin nhận dạng theo quyền được cấp.', 'Có xác nhận thực tập khi hoàn thành yêu cầu và thủ tục của đơn vị.'],
      ['Gửi CV và lịch thực tập dự kiến.', 'Nhóm tuyển dụng trao đổi ngắn về mục tiêu học tập, thời lượng và kiến thức bảng tính/SQL cơ bản.', 'Kết quả được gửi qua email sau khi thống nhất lịch và người hướng dẫn.'],
    ),
  },
  {
    id: 'a3000000-0000-4000-8000-000000000005', company: 1,
    title: 'Chuyên viên thương mại điện tử', salaryMin: 15000000, salaryMax: 24000000,
    city: 'TP. Hồ Chí Minh', experience: 24, arrangement: 'HYBRID',
    description: jobDescription(
      'Mộc Mạc Foods đang mở rộng kênh bán hàng trực tuyến và cần chuyên viên phụ trách vận hành gian hàng trên các sàn thương mại điện tử. Vị trí làm việc cùng marketing, kho và chăm sóc khách hàng để thông tin sản phẩm, tồn kho và chương trình bán hàng được cập nhật nhất quán. Địa điểm làm việc tại TP. Hồ Chí Minh theo mô hình hybrid.',
      ['Quản lý danh mục sản phẩm, nội dung, hình ảnh, giá bán và tình trạng hiển thị trên gian hàng.', 'Lập lịch chương trình bán hàng theo kế hoạch được duyệt, theo dõi ngân sách và các chỉ số đơn hàng.', 'Đối chiếu tồn kho và tình trạng xử lý đơn với nhóm kho, báo sớm nguy cơ hết hàng hoặc giao trễ.', 'Theo dõi doanh thu, tỷ lệ chuyển đổi, chi phí quảng cáo và phản hồi khách hàng theo tuần.', 'Đề xuất thử nghiệm cải thiện trang sản phẩm hoặc quy trình vận hành dựa trên số liệu.'],
      ['Có từ 2 năm kinh nghiệm vận hành sàn thương mại điện tử hoặc quản lý gian hàng.', 'Sử dụng tốt bảng tính, biết theo dõi chỉ số bán hàng và lập báo cáo định kỳ.', 'Hiểu quy trình đăng sản phẩm, khuyến mại, đơn hàng, tồn kho và phối hợp xử lý khiếu nại.', 'Có kinh nghiệm với ngành hàng tiêu dùng/FMCG hoặc công cụ quảng cáo sàn là lợi thế.', 'Có khả năng điều phối nhiều đầu việc và đối chiếu dữ liệu cẩn thận.'],
      ['Dải lương gross theo tháng hiển thị trên tin, trao đổi thêm về cơ chế thưởng nếu có ở vòng tuyển dụng.', 'Chế độ bảo hiểm, nghỉ phép theo chính sách doanh nghiệp.', 'Được phối hợp trực tiếp với nhóm marketing, vận hành và chuỗi cung ứng.', 'Lịch hybrid và ngày làm việc tại văn phòng được thống nhất với quản lý.'],
      ['Gửi CV nêu rõ sàn đã vận hành, nhóm sản phẩm và chỉ số bạn từng theo dõi.', 'Quy trình gồm trao đổi với tuyển dụng và phỏng vấn tình huống vận hành gian hàng.', 'Mọi thông tin về thưởng, chỉ tiêu và công cụ làm việc được xác nhận trước khi nhận việc.'],
    ),
  },
  {
    id: 'a3000000-0000-4000-8000-000000000006', company: 1,
    title: 'Nhân viên kế toán tổng hợp', salaryMin: 14000000, salaryMax: 20000000,
    city: 'TP. Hồ Chí Minh', experience: 24, arrangement: 'ONSITE',
    description: jobDescription(
      'Nhân viên kế toán tổng hợp hỗ trợ ghi nhận và đối chiếu nghiệp vụ phát sinh của Mộc Mạc Foods. Công việc phối hợp với mua hàng, kho và bộ phận kinh doanh, tuân thủ thời hạn khóa sổ và quy trình lưu chứng từ. Vị trí làm việc trực tiếp tại văn phòng TP. Hồ Chí Minh.',
      ['Kiểm tra tính hợp lệ của hóa đơn, chứng từ thanh toán và hồ sơ mua bán trước khi hạch toán.', 'Theo dõi công nợ phải thu, phải trả và đối chiếu định kỳ với đối tác theo phân công.', 'Hỗ trợ lập báo cáo doanh thu, chi phí và bảng đối chiếu phục vụ khóa sổ tháng.', 'Lưu trữ chứng từ theo quy định nội bộ, cung cấp hồ sơ khi có yêu cầu kiểm tra được phê duyệt.', 'Phối hợp với kế toán trưởng để rà soát chênh lệch và hoàn thiện dữ liệu kê khai thuế.'],
      ['Tốt nghiệp chuyên ngành kế toán, kiểm toán hoặc tài chính có nền tảng kế toán phù hợp.', 'Có ít nhất 2 năm kinh nghiệm ở vị trí kế toán tổng hợp hoặc kế toán phần hành liên quan.', 'Nắm nghiệp vụ hóa đơn, công nợ và nguyên tắc đối chiếu chứng từ.', 'Sử dụng được Excel và phần mềm kế toán; ưu tiên ứng viên từng làm trong ngành hàng tiêu dùng.', 'Cẩn thận, bảo mật dữ liệu tài chính và chủ động báo cáo khi phát hiện chênh lệch.'],
      ['Thu nhập gross tháng nằm trong dải công bố và được trao đổi theo năng lực.', 'Tham gia chế độ bảo hiểm và nghỉ phép theo quy định áp dụng.', 'Được bàn giao quy trình, hệ thống chứng từ và đầu mối phối hợp rõ ràng.', 'Có kỳ đánh giá công việc định kỳ theo chính sách nội bộ.'],
      ['Nộp CV ghi rõ phần hành kế toán đã phụ trách và công cụ từng sử dụng.', 'Ứng viên phù hợp sẽ trao đổi với tuyển dụng và quản lý kế toán, có thể được hỏi tình huống đối chiếu chứng từ.', 'Không gửi hồ sơ chứa thông tin tài chính cá nhân nhạy cảm ngoài nội dung cần thiết cho tuyển dụng.'],
    ),
  },
  {
    id: 'a3000000-0000-4000-8000-000000000007', company: 1,
    title: 'Digital Marketing Executive', salaryMin: 16000000, salaryMax: 26000000,
    city: 'TP. Hồ Chí Minh', experience: 24, arrangement: 'HYBRID',
    description: jobDescription(
      'Digital Marketing Executive phụ trách triển khai hoạt động quảng cáo số cho danh mục sản phẩm thực phẩm của Mộc Mạc Foods. Bạn làm việc cùng nhóm nội dung, thương mại điện tử và bán hàng để chuyển mục tiêu kinh doanh thành kế hoạch có ngân sách, chỉ số theo dõi và lịch tối ưu rõ ràng. Vị trí hybrid tại TP. Hồ Chí Minh.',
      ['Lập kế hoạch chiến dịch theo tháng và theo chương trình bán hàng đã được phê duyệt.', 'Thiết lập, theo dõi và tối ưu quảng cáo trên các nền tảng số phù hợp với nhóm khách hàng mục tiêu.', 'Phối hợp chuẩn bị brief, nội dung, hình ảnh và trang đích cùng nhóm sáng tạo.', 'Theo dõi chi phí, lượt tiếp cận, lượt chuyển đổi và doanh thu quy gán; ghi rõ phương pháp đo.', 'Tổng hợp kết quả sau chiến dịch, nêu giả thuyết và đề xuất bước thử nghiệm tiếp theo.'],
      ['Có từ 2 năm kinh nghiệm triển khai digital marketing hoặc quảng cáo hiệu suất.', 'Đã sử dụng ít nhất một nền tảng quảng cáo số và biết đọc báo cáo chiến dịch.', 'Có khả năng làm việc với bảng tính, theo dõi ngân sách và phối hợp lịch nội dung.', 'Hiểu UTM, pixel hoặc công cụ phân tích web là lợi thế.', 'Trình bày rõ kết quả thực tế và phân biệt dữ liệu đo được với ước tính.'],
      ['Dải lương gross tháng tham khảo được nêu trên tin; cơ chế thưởng mục tiêu cần xác nhận riêng.', 'Chế độ nghỉ phép và bảo hiểm theo chính sách áp dụng.', 'Có cơ hội làm việc với đội ngũ sản phẩm, thương mại điện tử và vận hành.', 'Lịch hybrid và ngân sách chiến dịch được thống nhất theo kế hoạch đã duyệt.'],
      ['Gửi CV kèm ví dụ chiến dịch đã tham gia, nêu rõ phần việc và chỉ số được phép chia sẻ.', 'Ứng viên trao đổi với tuyển dụng và thực hiện thảo luận tình huống lập kế hoạch chiến dịch.', 'Không chia sẻ dữ liệu khách hàng hoặc thông tin mật của công ty cũ trong hồ sơ.'],
    ),
  },
  {
    id: 'a3000000-0000-4000-8000-000000000008', company: 1,
    title: 'Nhân viên chăm sóc khách hàng', salaryMin: 9000000, salaryMax: 14000000,
    city: 'TP. Hồ Chí Minh', experience: 0, arrangement: 'ONSITE',
    description: jobDescription(
      'Nhân viên chăm sóc khách hàng hỗ trợ người mua tìm thông tin sản phẩm, theo dõi đơn hàng và phản ánh chất lượng dịch vụ của Mộc Mạc Foods. Nhân sự mới được đào tạo kiến thức sản phẩm, hệ thống ghi nhận yêu cầu và quy trình chuyển cấp. Làm việc tại TP. Hồ Chí Minh theo ca được xếp trước.',
      ['Tiếp nhận câu hỏi qua điện thoại, email hoặc kênh trực tuyến theo quy trình.', 'Tra cứu thông tin đơn hàng và hướng dẫn khách hàng trong phạm vi được phân quyền.', 'Ghi nhận đầy đủ nội dung liên hệ, kết quả xử lý và trường hợp cần chuyển bộ phận liên quan.', 'Theo dõi yêu cầu đang mở đến khi có cập nhật, không tự cam kết thời gian hoặc chính sách ngoài hướng dẫn.', 'Tổng hợp câu hỏi lặp lại và phản hồi về sản phẩm cho trưởng nhóm.'],
      ['Không yêu cầu kinh nghiệm lâu năm; ứng viên mới sẽ được đào tạo.', 'Giao tiếp tiếng Việt rõ ràng, biết lắng nghe và giữ bình tĩnh khi xử lý phản hồi.', 'Sử dụng được email, trình duyệt và thao tác nhập dữ liệu cơ bản.', 'Có thể làm việc theo ca và phối hợp lịch cuối tuần theo lịch tuyển dụng được thông báo trước.', 'Có kinh nghiệm tổng đài, bán lẻ hoặc chăm sóc khách hàng là lợi thế.'],
      ['Mức thu nhập gross/tháng nằm trong dải của tin, phụ cấp ca nếu áp dụng sẽ được thông báo khi phỏng vấn.', 'Được đào tạo sản phẩm và có kịch bản xử lý tình huống tham khảo.', 'Chế độ bảo hiểm và ngày nghỉ theo chính sách áp dụng.', 'Lịch ca được công bố theo kỳ để nhân viên chủ động sắp xếp.'],
      ['Nộp CV và ghi rõ khung thời gian có thể làm việc.', 'Tuyển dụng trao đổi ngắn về lịch ca, sau đó phỏng vấn tình huống chăm sóc khách hàng.', 'Thông tin lương, phụ cấp và ca làm được xác nhận trước khi ứng viên đồng ý nhận việc.'],
    ),
  },
  {
    id: 'a3000000-0000-4000-8000-000000000009', company: 2,
    title: 'Chuyên viên phân tích nghiệp vụ', salaryMin: 23000000, salaryMax: 36000000,
    city: 'TP. Hồ Chí Minh', experience: 36, arrangement: 'HYBRID',
    description: jobDescription(
      'Chuyên viên phân tích nghiệp vụ làm việc với các nhóm sản phẩm tài chính số của An Tâm Finance. Vai trò kết nối nhu cầu từ vận hành, tuân thủ và khách hàng với giải pháp kỹ thuật, đảm bảo phạm vi và tiêu chí nghiệm thu được thống nhất trước khi phát triển. Vị trí hybrid tại TP. Hồ Chí Minh.',
      ['Tổ chức trao đổi với stakeholder, ghi nhận vấn đề, mục tiêu và ràng buộc nghiệp vụ.', 'Mô hình hóa quy trình hiện tại và quy trình đề xuất bằng sơ đồ hoặc tài liệu dễ rà soát.', 'Viết user story, business rule, luồng ngoại lệ và acceptance criteria cho nhóm phát triển.', 'Phối hợp với UX, kỹ thuật, kiểm thử và vận hành để làm rõ dữ liệu, quyền hạn và trạng thái xử lý.', 'Hỗ trợ UAT, phân loại phản hồi và theo dõi thay đổi phạm vi qua quy trình phê duyệt.'],
      ['Có ít nhất 3 năm kinh nghiệm Business Analyst trong sản phẩm phần mềm hoặc dịch vụ tài chính.', 'Có kinh nghiệm viết yêu cầu, vẽ BPMN/UML hoặc sơ đồ luồng và quản lý backlog.', 'Biết SQL hoặc đọc API là lợi thế để đối chiếu luồng dữ liệu.', 'Có khả năng điều phối workshop, ghi biên bản quyết định và xử lý ý kiến khác nhau.', 'Tôn trọng quy trình bảo mật, tuân thủ và không đưa dữ liệu khách hàng thật vào tài liệu ngoài phạm vi.'],
      ['Dải thu nhập gross tháng trao đổi theo năng lực và phạm vi sản phẩm phụ trách.', 'Chế độ bảo hiểm và nghỉ phép theo quy định áp dụng của doanh nghiệp.', 'Được tham gia giai đoạn discovery, phát triển và nghiệm thu sản phẩm.', 'Lịch hybrid và yêu cầu làm việc tại văn phòng được quản lý thông báo rõ.'],
      ['Gửi CV mô tả sản phẩm hoặc quy trình đã tham gia, có thể ẩn tên khách hàng và dữ liệu nhạy cảm.', 'Quy trình gồm trao đổi tuyển dụng, tình huống phân tích yêu cầu và phỏng vấn với nhóm sản phẩm.', 'Ứng viên được thông báo kết quả sau khi các bên hoàn tất đánh giá.'],
    ),
  },
  {
    id: 'a3000000-0000-4000-8000-000000000010', company: 2,
    title: 'Chuyên viên quản trị rủi ro tín dụng', salaryMin: 20000000, salaryMax: 34000000,
    city: 'TP. Hồ Chí Minh', experience: 36, arrangement: 'ONSITE',
    description: jobDescription(
      'Chuyên viên quản trị rủi ro tín dụng hỗ trợ theo dõi chất lượng danh mục và cảnh báo sớm các xu hướng cần kiểm tra tại An Tâm Finance. Công việc sử dụng dữ liệu được phân quyền, tuân thủ quy trình bảo mật và phối hợp với thẩm định, vận hành cùng các đơn vị kinh doanh. Địa điểm làm việc tại TP. Hồ Chí Minh.',
      ['Theo dõi chỉ số chất lượng danh mục theo kỳ, kiểm tra biến động và ghi nhận nguyên nhân cần xác minh.', 'Phân tích dữ liệu hồ sơ và khoản vay trong phạm vi được cấp quyền, đối chiếu với quy tắc hiện hành.', 'Chuẩn bị báo cáo quản trị và trình bày giả định, nguồn dữ liệu cùng giới hạn của phân tích.', 'Phối hợp với đơn vị liên quan để làm rõ trường hợp ngoại lệ và theo dõi hành động khắc phục.', 'Hỗ trợ rà soát hiệu quả của ngưỡng cảnh báo và tài liệu kiểm soát rủi ro.'],
      ['Tốt nghiệp tài chính, ngân hàng, toán, thống kê, kinh tế lượng hoặc ngành liên quan.', 'Có từ 3 năm kinh nghiệm về rủi ro tín dụng, phân tích danh mục hoặc thẩm định dữ liệu.', 'Sử dụng tốt Excel và SQL; biết công cụ BI hoặc Python là lợi thế.', 'Có khả năng lập luận dựa trên dữ liệu và trình bày rõ các giả định.', 'Tuân thủ nghiêm yêu cầu bảo mật và phân quyền dữ liệu tài chính.'],
      ['Dải lương gross tháng tham khảo được công bố trên tin.', 'Chế độ bảo hiểm và nghỉ phép theo quy định áp dụng.', 'Có quy trình phê duyệt và phân quyền dữ liệu cho công việc.', 'Được tham gia các buổi đào tạo nghiệp vụ và cập nhật quy định nội bộ.'],
      ['Gửi CV nêu rõ kinh nghiệm và công cụ đã sử dụng, không gửi dữ liệu khách hàng hoặc hồ sơ tín dụng thật.', 'Vòng chuyên môn có thể gồm thảo luận một tình huống dữ liệu đã ẩn danh.', 'Thông tin chi tiết về phạm vi vị trí được trao đổi trong buổi phỏng vấn.'],
    ),
  },
  {
    id: 'a3000000-0000-4000-8000-000000000011', company: 2,
    title: 'Chuyên viên tuyển dụng', salaryMin: 14000000, salaryMax: 22000000,
    city: 'TP. Hồ Chí Minh', experience: 24, arrangement: 'HYBRID',
    description: jobDescription(
      'Chuyên viên tuyển dụng phụ trách một số vị trí thuộc khối công nghệ và vận hành tại An Tâm Finance. Bạn làm việc cùng hiring manager để thống nhất chân dung ứng viên, thời hạn tuyển và cách đánh giá, đồng thời giữ trải nghiệm ứng viên minh bạch trong suốt quá trình. Mô hình hybrid tại TP. Hồ Chí Minh.',
      ['Làm rõ nhu cầu tuyển dụng, tiêu chí bắt buộc và kế hoạch phỏng vấn với quản lý bộ phận.', 'Soạn và đăng tin, tìm kiếm hồ sơ qua các kênh được doanh nghiệp cho phép.', 'Sàng lọc CV theo tiêu chí đã thống nhất, ghi nhận lý do và điều phối lịch phỏng vấn.', 'Theo dõi phản hồi của các bên, cập nhật trạng thái tuyển dụng và thông tin ứng viên đúng quyền hạn.', 'Tổng hợp thời gian tuyển, nguồn ứng viên và các điểm nghẽn để đề xuất cải tiến.'],
      ['Có từ 2 năm kinh nghiệm tuyển dụng, ưu tiên đã tuyển vị trí công nghệ hoặc tài chính.', 'Biết khai thác yêu cầu tuyển dụng và chuyển yêu cầu thành tiêu chí đánh giá rõ ràng.', 'Có kỹ năng tổ chức lịch, theo dõi nhiều vị trí song song và giao tiếp chuyên nghiệp.', 'Sử dụng được bảng tính hoặc hệ thống quản lý tuyển dụng.', 'Tôn trọng bảo mật hồ sơ và quy định xử lý thông tin cá nhân ứng viên.'],
      ['Mức lương gross tháng được trao đổi theo kinh nghiệm trong dải công bố.', 'Chế độ bảo hiểm, nghỉ phép theo chính sách áp dụng.', 'Được phối hợp trực tiếp với quản lý chuyên môn và các nhóm sản phẩm.', 'Có cơ hội tham gia cải tiến quy trình tuyển dụng và trải nghiệm ứng viên.'],
      ['Gửi CV nêu rõ nhóm vị trí từng tuyển và phạm vi công việc đã phụ trách.', 'Quy trình gồm trao đổi tuyển dụng và phỏng vấn về tình huống phối hợp hiring manager.', 'Không chia sẻ thông tin cá nhân ứng viên từ công việc cũ trong quá trình phỏng vấn.'],
    ),
  },
  {
    id: 'a3000000-0000-4000-8000-000000000012', company: 2,
    title: 'Thực tập sinh phát triển kinh doanh', salaryMin: 5000000, salaryMax: 8000000,
    city: 'TP. Hồ Chí Minh', experience: 0, arrangement: 'ONSITE',
    description: jobDescription(
      'Chương trình thực tập phát triển kinh doanh tại An Tâm Finance dành cho sinh viên năm cuối hoặc mới tốt nghiệp khối kinh tế, tài chính và ngành liên quan. Thực tập sinh hỗ trợ nhóm kinh doanh chuẩn bị thông tin thị trường và tài liệu làm việc, dưới sự hướng dẫn của nhân sự phụ trách. Không tiếp cận dữ liệu khách hàng nếu chưa được phân quyền.',
      ['Tìm kiếm thông tin thị trường từ nguồn công khai và ghi lại nguồn, thời điểm cập nhật.', 'Tổng hợp dữ liệu hoạt động ở dạng đã được cho phép, kiểm tra công thức và đối chiếu với nhóm phụ trách.', 'Chuẩn bị slide, bảng tổng hợp hoặc biên bản cho các buổi họp nội bộ.', 'Cập nhật danh sách đầu việc và báo cáo tiến độ theo tuần.', 'Hỗ trợ các nhiệm vụ hành chính liên quan đến chương trình kinh doanh theo hướng dẫn.'],
      ['Sinh viên năm cuối hoặc mới tốt nghiệp ngành kinh tế, tài chính, quản trị kinh doanh hoặc ngành gần.', 'Sử dụng được Excel/Google Sheets, trình bày nội dung ngắn gọn bằng PowerPoint.', 'Có tư duy tổ chức, kiểm tra thông tin và ghi rõ nguồn tham khảo.', 'Giao tiếp lịch sự, giữ bí mật thông tin nội bộ và tuân thủ hướng dẫn.', 'Có thể thực tập theo lịch đã thống nhất với trường và đơn vị.'],
      ['Khoản hỗ trợ thực tập theo dải tin và thời lượng tham gia.', 'Có người hướng dẫn, mục tiêu học tập và phản hồi định kỳ.', 'Được tìm hiểu quy trình phối hợp kinh doanh trong môi trường dịch vụ tài chính.', 'Có xác nhận thực tập khi đáp ứng yêu cầu chương trình.'],
      ['Nộp CV và nêu thời gian có thể bắt đầu, số buổi/tuần có thể tham gia.', 'Tuyển dụng trao đổi về mục tiêu thực tập và kiểm tra kỹ năng bảng tính, trình bày cơ bản.', 'Thống nhất lịch, người hướng dẫn và phạm vi dữ liệu được tiếp cận trước ngày bắt đầu.'],
    ),
  },
  {
    id: 'a3000000-0000-4000-8000-000000000013', company: 3,
    title: 'Điều phối viên vận tải', salaryMin: 13000000, salaryMax: 20000000,
    city: 'Đà Nẵng', experience: 12, arrangement: 'ONSITE',
    description: jobDescription(
      'Điều phối viên vận tải theo dõi hoạt động giao nhận trong ngày tại Biển Xanh Logistics. Vị trí làm việc tại Đà Nẵng, phối hợp với tài xế, kho, bộ phận chăm sóc khách hàng và điều phối tuyến để cập nhật tiến độ và xử lý chậm trễ theo quy trình. Lịch làm việc và ca trực được thông báo trước theo kế hoạch vận hành.',
      ['Tiếp nhận kế hoạch giao nhận, phân công hoặc xác nhận phương tiện và cập nhật lịch xe.', 'Theo dõi trạng thái lấy hàng, trung chuyển và giao hàng trên hệ thống hoặc bảng theo dõi được cấp.', 'Liên hệ tài xế, kho và khách hàng khi phát sinh thay đổi, ghi lại thời điểm và phương án xử lý.', 'Báo ngay cho quản lý khi có sự cố an toàn, hàng hóa, chứng từ hoặc nguy cơ trễ cam kết.', 'Bàn giao ca bằng danh sách chuyến còn mở và lập báo cáo vận hành theo mẫu.'],
      ['Có từ 1 năm kinh nghiệm điều phối, giao nhận, kho vận hoặc dịch vụ khách hàng logistics.', 'Sử dụng được bảng tính, email và công cụ quản lý đơn/chuyến.', 'Giao tiếp rõ ràng qua điện thoại, biết sắp xếp việc theo mức độ ưu tiên.', 'Có thể làm theo lịch ca được thông báo và phối hợp khi hoạt động vận tải thay đổi.', 'Ưu tiên ứng viên hiểu tuyến vận tải miền Trung hoặc quy trình giao nhận hàng hóa.'],
      ['Dải thu nhập gross tháng theo tin, phụ cấp ca hoặc điện thoại nếu áp dụng sẽ được nêu cụ thể khi trao đổi.', 'Được hướng dẫn quy trình điều phối và bàn giao ca.', 'Chế độ bảo hiểm, nghỉ phép theo chính sách áp dụng.', 'Có trang thiết bị và quyền truy cập hệ thống phù hợp với công việc.'],
      ['Gửi CV nêu kinh nghiệm điều phối và khả năng làm việc theo ca.', 'Quy trình gồm trao đổi với tuyển dụng và quản lý vận hành, có thể thảo luận tình huống chuyến hàng bị chậm.', 'Lịch ca, địa điểm làm việc và khoản phụ cấp được xác nhận trước khi nhận việc.'],
    ),
  },
  {
    id: 'a3000000-0000-4000-8000-000000000014', company: 3,
    title: 'Chuyên viên phân tích chuỗi cung ứng', salaryMin: 22000000, salaryMax: 35000000,
    city: 'Đà Nẵng', experience: 36, arrangement: 'HYBRID',
    description: jobDescription(
      'Chuyên viên phân tích chuỗi cung ứng sử dụng dữ liệu vận tải và kho để giúp Biển Xanh Logistics nhận diện điểm nghẽn và đánh giá hiệu quả hoạt động. Vị trí hybrid tại Đà Nẵng, phối hợp với vận hành, kho và kế hoạch tuyến. Các đề xuất cần có cách tính, nguồn dữ liệu và giới hạn phân tích rõ ràng.',
      ['Chuẩn hóa dữ liệu về tồn kho, thời gian giao nhận, tỷ lệ giao đúng hẹn và chi phí theo hướng dẫn.', 'Xây dựng báo cáo định kỳ, kiểm tra logic chỉ số và giải thích biến động so với kỳ trước.', 'Phân tích nguyên nhân theo tuyến, nhóm hàng hoặc giai đoạn xử lý khi dữ liệu cho phép.', 'Làm việc với đơn vị vận hành để xác minh hiện tượng và đề xuất thử nghiệm cải tiến có thể đo lường.', 'Theo dõi kết quả sau thay đổi, cập nhật tài liệu định nghĩa chỉ số và báo cáo quản trị.'],
      ['Có từ 3 năm kinh nghiệm phân tích dữ liệu vận hành, logistics hoặc chuỗi cung ứng.', 'Sử dụng tốt Excel; biết Power BI, Tableau hoặc SQL là lợi thế.', 'Hiểu các chỉ số giao hàng, tồn kho hoặc vận tải và biết kiểm tra chất lượng dữ liệu.', 'Có khả năng trình bày phát hiện theo hướng dễ hiểu cho người dùng nghiệp vụ.', 'Cẩn trọng khi so sánh dữ liệu và ghi rõ giả định trước khi đưa ra khuyến nghị.'],
      ['Dải lương gross tháng trao đổi dựa trên kinh nghiệm và độ phù hợp.', 'Chế độ bảo hiểm và nghỉ phép theo chính sách áp dụng.', 'Có cơ hội phối hợp với nhiều bộ phận trong hoạt động logistics thực tế.', 'Lịch hybrid và ngày làm việc tại cơ sở vận hành được thống nhất với quản lý.'],
      ['Gửi CV nêu công cụ, chỉ số hoặc bài toán phân tích từng thực hiện.', 'Vòng chuyên môn có thể gồm bài tập ngắn với dữ liệu giả lập đã ẩn danh.', 'Không gửi bảng dữ liệu hoặc thông tin vận hành mật của đơn vị cũ.'],
    ),
  },
  {
    id: 'a3000000-0000-4000-8000-000000000015', company: 3,
    title: 'Nhân viên chứng từ xuất nhập khẩu', salaryMin: 12000000, salaryMax: 18000000,
    city: 'Đà Nẵng', experience: 12, arrangement: 'ONSITE',
    description: jobDescription(
      'Nhân viên chứng từ xuất nhập khẩu hỗ trợ hoàn thiện hồ sơ cho lô hàng tại Biển Xanh Logistics. Công việc phối hợp với hãng vận chuyển, khách hàng, hiện trường và kế toán để thông tin trên chứng từ nhất quán với booking và tiến độ giao nhận. Vị trí làm việc trực tiếp tại Đà Nẵng.',
      ['Tiếp nhận hướng dẫn lô hàng và kiểm tra danh mục chứng từ theo checklist của khách hàng hoặc tuyến vận chuyển.', 'Soạn, rà soát và cập nhật thông tin trên chứng từ theo dữ liệu đã được xác nhận.', 'Theo dõi mốc booking, lịch tàu/chuyến và thời hạn nộp hồ sơ, báo sớm nếu có nguy cơ trễ.', 'Trao đổi với hãng vận chuyển, khách hàng và bộ phận hiện trường để làm rõ sai lệch.', 'Lưu hồ sơ điện tử theo mã lô hàng và bàn giao tình trạng các việc còn mở.'],
      ['Có từ 1 năm kinh nghiệm chứng từ logistics, xuất nhập khẩu hoặc giao nhận.', 'Hiểu các chứng từ cơ bản như invoice, packing list, vận đơn và quy trình kiểm tra chéo dữ liệu.', 'Đọc hiểu email tiếng Anh chuyên ngành ở mức phục vụ công việc.', 'Sử dụng được Excel, email và quản lý file cẩn thận.', 'Có tính chính xác, giữ bí mật thông tin khách hàng và biết báo cáo khi thiếu xác nhận.'],
      ['Dải thu nhập gross tháng được trao đổi theo kinh nghiệm.', 'Được hướng dẫn checklist chứng từ và quy trình phối hợp của từng loại lô hàng.', 'Bảo hiểm và nghỉ phép theo chính sách áp dụng.', 'Có cơ hội học thêm nghiệp vụ logistics cùng nhóm vận hành.'],
      ['Nộp CV nêu loại chứng từ và quy trình từng phụ trách, không đính kèm hồ sơ lô hàng thật.', 'Ứng viên phù hợp trao đổi nghiệp vụ với tuyển dụng và quản lý chứng từ.', 'Mức thu nhập, thời gian làm việc và phạm vi tuyến hàng được xác nhận trước khi nhận việc.'],
    ),
  },
  {
    id: 'a3000000-0000-4000-8000-000000000016', company: 3,
    title: 'Thực tập sinh vận hành kho', salaryMin: 5000000, salaryMax: 7000000,
    city: 'Đà Nẵng', experience: 0, arrangement: 'ONSITE',
    description: jobDescription(
      'Chương trình thực tập vận hành kho tại Biển Xanh Logistics dành cho sinh viên logistics, quản trị vận hành hoặc ngành liên quan. Thực tập sinh được hướng dẫn các bước an toàn, luồng nhập xuất và cách ghi nhận sai lệch. Công việc thực hiện tại cơ sở Đà Nẵng, có người hướng dẫn và lịch đánh giá định kỳ.',
      ['Hỗ trợ đối chiếu mã hàng, số lượng và chứng từ khi nhận hoặc bàn giao hàng theo hướng dẫn.', 'Cập nhật dữ liệu nhập, xuất và vị trí lưu trữ vào biểu mẫu hoặc hệ thống được phân quyền.', 'Tham gia kiểm kê theo kế hoạch, ghi nhận chênh lệch để người phụ trách xác minh.', 'Quan sát việc tuân thủ quy trình an toàn và báo cáo nguy cơ cho người hướng dẫn.', 'Tổng hợp kết quả công việc và trao đổi điều đã học trong buổi đánh giá định kỳ.'],
      ['Sinh viên ngành logistics, quản trị vận hành, thương mại hoặc ngành liên quan.', 'Có thể tham gia thực tập theo thời lượng thống nhất với nhà trường và đơn vị.', 'Sử dụng được bảng tính cơ bản, đọc mã hàng và nhập dữ liệu cẩn thận.', 'Tuân thủ nội quy kho, quy định an toàn và hướng dẫn của người phụ trách.', 'Không yêu cầu kinh nghiệm làm kho trước đó.'],
      ['Khoản hỗ trợ thực tập theo dải hiển thị và thời lượng tham gia.', 'Có người hướng dẫn, nội dung học việc và đánh giá định kỳ.', 'Được trang bị hướng dẫn an toàn và thiết bị bảo hộ phù hợp khu vực làm việc.', 'Có xác nhận thực tập khi hoàn thành yêu cầu của chương trình.'],
      ['Nộp CV kèm lịch có thể tham gia và thời gian thực tập theo yêu cầu của trường.', 'Trao đổi với tuyển dụng về địa điểm, lịch thực tập và khả năng di chuyển đến kho.', 'Trước khi bắt đầu, đơn vị hướng dẫn phổ biến nội quy, phạm vi công việc và quy định an toàn.'],
    ),
  },
];

async function main() {
  let created = 0;
  for (const company of companies) {
    const email = `web-fixture-${company.slug}@timvieclam.local`;
    const user = await prisma.user.upsert({
      where: { email },
      create: { id: company.userId, email, displayName: `Tuyển dụng ${company.name}`, activeMode: 'CLIENT' },
      update: { displayName: `Tuyển dụng ${company.name}`, activeMode: 'CLIENT' },
    });
    const organization = await prisma.organization.upsert({
      where: { slug: company.slug },
      create: {
        id: company.id, slug: company.slug, name: company.name, legalName: company.name,
        description: company.intro, website: company.website, logoUrl: company.logoUrl, industry: company.industry,
        sizeBand: company.sizeBand, countryCode: 'VN', verificationStatus: 'UNVERIFIED',
      },
      update: {
        name: company.name, description: company.intro, website: company.website, logoUrl: company.logoUrl,
        industry: company.industry, sizeBand: company.sizeBand, countryCode: 'VN',
      },
    });
    const client = await prisma.clientProfile.upsert({
      where: { userId: user.id },
      create: {
        userId: user.id, organizationId: organization.id, companyName: company.name,
        website: company.website, description: company.intro, location: company.location,
      },
      update: {
        organizationId: organization.id, companyName: company.name,
        website: company.website, description: company.intro, location: company.location,
      },
    });
    for (const role of roles.filter((item) => item.company === companies.indexOf(company))) {
      const result = await prisma.job.upsert({
        where: { id: role.id },
        create: {
          id: role.id, clientProfileId: client.id, organizationId: organization.id,
          createdByUserId: user.id, title: role.title, description: role.description,
          type: 'FIXED', category: 'EMPLOYMENT', employmentType: role.experience === 0 ? 'INTERNSHIP' : 'FULL_TIME',
          minExperienceMonths: role.experience, currency: 'VND',
          salaryMin: role.salaryMin, salaryMax: role.salaryMax, location: `${role.city}, Việt Nam`,
          isRemote: role.arrangement === 'REMOTE', status: 'OPEN', languageCode: 'vi',
          publishedAt: now, closesAt: closeDate,
          locations: { create: { countryCode: 'VN', region: role.city, city: role.city, workArrangement: role.arrangement } },
        },
        update: {
          clientProfileId: client.id, organizationId: organization.id, createdByUserId: user.id,
          title: role.title, description: role.description, type: 'FIXED', category: 'EMPLOYMENT',
          employmentType: role.experience === 0 ? 'INTERNSHIP' : 'FULL_TIME', minExperienceMonths: role.experience,
          currency: 'VND', salaryMin: role.salaryMin, salaryMax: role.salaryMax,
          location: `${role.city}, Việt Nam`, isRemote: role.arrangement === 'REMOTE', status: 'OPEN',
          languageCode: 'vi', publishedAt: now, closesAt: closeDate,
        },
      });
      if (result.createdAt.getTime() > Date.now() - 1500) created += 1;
    }
  }
  const seededJobs = await prisma.job.count({ where: { id: { in: roles.map((role) => role.id) } } });
  console.log(`Đã đồng bộ ${companies.length} doanh nghiệp và ${seededJobs} tin tuyển dụng web. Tin mới trong lượt này: ${created}.`);
}

main()
  .catch((error) => { console.error('Không thể nạp dữ liệu web:', error); process.exitCode = 1; })
  .finally(async () => { await prisma.$disconnect(); });
