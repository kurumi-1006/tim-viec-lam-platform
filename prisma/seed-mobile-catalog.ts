import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  CreateBucketCommand,
  HeadBucketCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { PrismaClient } from '@prisma/client';
import { buildS3ClientOptions } from '../src/infrastructure/storage/s3-client';

type CompanySeed = {
  slug: string;
  name: string;
  domain: string;
  industry: string;
  city: string;
  sizeBand: string;
};

type JobSeed = {
  companySlug: string;
  title: string;
  summary: string;
  responsibilities: string[];
  requirements: string[];
  salaryMin: number;
  salaryMax: number;
  city: string;
  employmentType: 'FULL_TIME' | 'INTERNSHIP';
  experienceMonths: number;
  arrangement: 'ONSITE' | 'HYBRID' | 'REMOTE';
  daysAgo: number;
};

const companies: CompanySeed[] = [
  {
    slug: 'fpt',
    name: 'FPT Corporation',
    domain: 'fpt.com',
    industry: 'Công nghệ thông tin',
    city: 'Hà Nội',
    sizeBand: '10,000+ nhân viên',
  },
  {
    slug: 'vng',
    name: 'VNG Group',
    domain: 'vng.com.vn',
    industry: 'Phần mềm và dịch vụ số',
    city: 'TP. Hồ Chí Minh',
    sizeBand: '1,000–5,000 nhân viên',
  },
  {
    slug: 'techcombank',
    name: 'Techcombank',
    domain: 'techcombank.com',
    industry: 'Ngân hàng',
    city: 'Hà Nội',
    sizeBand: '10,000+ nhân viên',
  },
  {
    slug: 'momo',
    name: 'MoMo',
    domain: 'momo.vn',
    industry: 'Công nghệ tài chính',
    city: 'TP. Hồ Chí Minh',
    sizeBand: '1,000–5,000 nhân viên',
  },
  {
    slug: 'vietcombank',
    name: 'Vietcombank',
    domain: 'vietcombank.com.vn',
    industry: 'Ngân hàng',
    city: 'Hà Nội',
    sizeBand: '10,000+ nhân viên',
  },
  {
    slug: 'viettel',
    name: 'Viettel Group',
    domain: 'viettel.com.vn',
    industry: 'Viễn thông và công nghệ',
    city: 'Hà Nội',
    sizeBand: '10,000+ nhân viên',
  },
  {
    slug: 'vinamilk',
    name: 'Vinamilk',
    domain: 'vinamilk.com.vn',
    industry: 'Thực phẩm và đồ uống',
    city: 'TP. Hồ Chí Minh',
    sizeBand: '5,000–10,000 nhân viên',
  },
  {
    slug: 'masan',
    name: 'Masan Group',
    domain: 'masangroup.com',
    industry: 'Hàng tiêu dùng',
    city: 'TP. Hồ Chí Minh',
    sizeBand: '10,000+ nhân viên',
  },
  {
    slug: 'vingroup',
    name: 'Vingroup',
    domain: 'vingroup.net',
    industry: 'Đa ngành',
    city: 'Hà Nội',
    sizeBand: '10,000+ nhân viên',
  },
  {
    slug: 'tiki',
    name: 'Tiki',
    domain: 'tiki.vn',
    industry: 'Thương mại điện tử',
    city: 'TP. Hồ Chí Minh',
    sizeBand: '1,000–5,000 nhân viên',
  },
  {
    slug: 'vnpt',
    name: 'VNPT',
    domain: 'vnpt.com.vn',
    industry: 'Viễn thông và công nghệ',
    city: 'Hà Nội',
    sizeBand: '10,000+ nhân viên',
  },
  {
    slug: 'vpbank',
    name: 'VPBank',
    domain: 'vpbank.com.vn',
    industry: 'Ngân hàng',
    city: 'Hà Nội',
    sizeBand: '10,000+ nhân viên',
  },
  {
    slug: 'shopee',
    name: 'Shopee',
    domain: 'shopee.vn',
    industry: 'Thương mại điện tử',
    city: 'TP. Hồ Chí Minh',
    sizeBand: '1,000–5,000 nhân viên',
  },
  {
    slug: 'grab',
    name: 'Grab',
    domain: 'grab.com',
    industry: 'Công nghệ và dịch vụ vận tải',
    city: 'TP. Hồ Chí Minh',
    sizeBand: '1,000–5,000 nhân viên',
  },
  {
    slug: 'nashtech',
    name: 'NashTech',
    domain: 'nashtechglobal.com',
    industry: 'Dịch vụ phần mềm',
    city: 'TP. Hồ Chí Minh',
    sizeBand: '1,000–5,000 nhân viên',
  },
  {
    slug: 'kms',
    name: 'KMS Technology',
    domain: 'kmstechnology.com',
    industry: 'Dịch vụ phần mềm',
    city: 'TP. Hồ Chí Minh',
    sizeBand: '1,000–5,000 nhân viên',
  },
  {
    slug: 'bosch',
    name: 'Bosch Vietnam',
    domain: 'bosch.com.vn',
    industry: 'Kỹ thuật và công nghệ',
    city: 'TP. Hồ Chí Minh',
    sizeBand: '10,000+ nhân viên',
  },
  {
    slug: 'tpbank',
    name: 'TPBank',
    domain: 'tpb.vn',
    industry: 'Ngân hàng',
    city: 'Hà Nội',
    sizeBand: '5,000–10,000 nhân viên',
  },
  {
    slug: 'fpt-software',
    name: 'FPT Software',
    domain: 'fptsoftware.com',
    industry: 'Dịch vụ phần mềm',
    city: 'Đà Nẵng',
    sizeBand: '10,000+ nhân viên',
  },
];

const openings: JobSeed[] = [
  {
    companySlug: 'fpt',
    title: 'Chuyên viên phát triển phần mềm Java',
    summary:
      'Tham gia phát triển và vận hành các ứng dụng doanh nghiệp, phối hợp cùng đội ngũ sản phẩm để cải thiện chất lượng và hiệu năng hệ thống.',
    responsibilities: [
      'Phân tích yêu cầu và triển khai API, dịch vụ backend bằng Java.',
      'Viết kiểm thử, rà soát mã nguồn và xử lý lỗi trong quá trình vận hành.',
      'Phối hợp với QA, BA và các thành viên trong nhóm theo quy trình phát triển.',
    ],
    requirements: [
      'Từ 2 năm kinh nghiệm với Java và Spring Boot.',
      'Có kiến thức về REST API, SQL và Git.',
      'Có khả năng trao đổi kỹ thuật rõ ràng với nhóm.',
    ],
    salaryMin: 25000000,
    salaryMax: 40000000,
    city: 'Hà Nội',
    employmentType: 'FULL_TIME',
    experienceMonths: 24,
    arrangement: 'HYBRID',
    daysAgo: 2,
  },
  {
    companySlug: 'fpt',
    title: 'Thực tập sinh kiểm thử phần mềm',
    summary:
      'Hỗ trợ nhóm QA kiểm tra các tính năng ứng dụng và ghi nhận lỗi để nhóm phát triển xử lý trước mỗi đợt phát hành.',
    responsibilities: [
      'Chuẩn bị dữ liệu và thực hiện kiểm thử theo kịch bản.',
      'Ghi nhận bước tái hiện, kết quả mong đợi và bằng chứng lỗi.',
      'Cập nhật trạng thái kiểm thử cùng nhóm phát triển.',
    ],
    requirements: [
      'Sinh viên năm cuối hoặc mới tốt nghiệp ngành CNTT.',
      'Cẩn thận, có tư duy logic và biết sử dụng công cụ văn phòng.',
      'Biết SQL hoặc công cụ quản lý lỗi là lợi thế.',
    ],
    salaryMin: 5000000,
    salaryMax: 8000000,
    city: 'Hà Nội',
    employmentType: 'INTERNSHIP',
    experienceMonths: 0,
    arrangement: 'ONSITE',
    daysAgo: 4,
  },
  {
    companySlug: 'vng',
    title: 'Backend Engineer – Nền tảng dịch vụ số',
    summary:
      'Xây dựng các dịch vụ backend phục vụ sản phẩm số có lượng người dùng lớn, chú trọng khả năng mở rộng và độ tin cậy.',
    responsibilities: [
      'Thiết kế và phát triển dịch vụ bằng Go hoặc Java.',
      'Tối ưu truy vấn, theo dõi hiệu năng và xử lý sự cố.',
      'Tham gia review thiết kế, mã nguồn và quy trình triển khai.',
    ],
    requirements: [
      'Từ 2 năm kinh nghiệm phát triển backend.',
      'Nắm vững cấu trúc dữ liệu, SQL và thiết kế API.',
      'Có kinh nghiệm với hệ thống phân tán là lợi thế.',
    ],
    salaryMin: 30000000,
    salaryMax: 50000000,
    city: 'TP. Hồ Chí Minh',
    employmentType: 'FULL_TIME',
    experienceMonths: 24,
    arrangement: 'HYBRID',
    daysAgo: 1,
  },
  {
    companySlug: 'vng',
    title: 'Chuyên viên chăm sóc khách hàng',
    summary:
      'Tiếp nhận yêu cầu hỗ trợ của khách hàng qua các kênh trực tuyến và phối hợp với các bộ phận liên quan để giải quyết.',
    responsibilities: [
      'Phản hồi thắc mắc theo hướng dẫn dịch vụ.',
      'Theo dõi các trường hợp cần phối hợp xử lý.',
      'Tổng hợp phản hồi định kỳ để cải thiện trải nghiệm.',
    ],
    requirements: [
      'Giao tiếp tiếng Việt tốt, sử dụng máy tính thành thạo.',
      'Có tinh thần trách nhiệm và khả năng làm việc theo ca.',
      'Kinh nghiệm dịch vụ khách hàng là lợi thế.',
    ],
    salaryMin: 10000000,
    salaryMax: 16000000,
    city: 'TP. Hồ Chí Minh',
    employmentType: 'FULL_TIME',
    experienceMonths: 6,
    arrangement: 'ONSITE',
    daysAgo: 5,
  },
  {
    companySlug: 'techcombank',
    title: 'Chuyên viên phân tích dữ liệu',
    summary:
      'Phân tích dữ liệu hoạt động kinh doanh và xây dựng báo cáo hỗ trợ các nhóm đưa ra quyết định.',
    responsibilities: [
      'Làm sạch và tổng hợp dữ liệu từ các nguồn nội bộ.',
      'Xây dựng dashboard, báo cáo và giải thích các chỉ số.',
      'Trao đổi với đơn vị nghiệp vụ để xác định nhu cầu phân tích.',
    ],
    requirements: [
      'Từ 2 năm kinh nghiệm phân tích dữ liệu.',
      'Sử dụng tốt SQL và Excel; biết Power BI hoặc Tableau.',
      'Có khả năng trình bày kết quả mạch lạc.',
    ],
    salaryMin: 22000000,
    salaryMax: 35000000,
    city: 'Hà Nội',
    employmentType: 'FULL_TIME',
    experienceMonths: 24,
    arrangement: 'HYBRID',
    daysAgo: 3,
  },
  {
    companySlug: 'techcombank',
    title: 'Thực tập sinh vận hành ngân hàng số',
    summary:
      'Hỗ trợ theo dõi chất lượng vận hành các hành trình ngân hàng số và phối hợp cập nhật tài liệu quy trình.',
    responsibilities: [
      'Kiểm tra dữ liệu vận hành và lập báo cáo ngày.',
      'Ghi nhận vướng mắc trong hành trình người dùng.',
      'Hỗ trợ cập nhật tài liệu hướng dẫn nội bộ.',
    ],
    requirements: [
      'Sinh viên khối kinh tế, tài chính hoặc công nghệ.',
      'Thành thạo Excel và giao tiếp tốt.',
      'Có thể thực tập tối thiểu 4 ngày mỗi tuần.',
    ],
    salaryMin: 4000000,
    salaryMax: 7000000,
    city: 'Hà Nội',
    employmentType: 'INTERNSHIP',
    experienceMonths: 0,
    arrangement: 'ONSITE',
    daysAgo: 6,
  },
  {
    companySlug: 'momo',
    title: 'Product Designer',
    summary:
      'Thiết kế trải nghiệm cho các hành trình thanh toán và dịch vụ số, từ nghiên cứu vấn đề đến kiểm chứng giải pháp.',
    responsibilities: [
      'Phối hợp với sản phẩm và kỹ thuật để làm rõ bài toán.',
      'Xây dựng luồng, prototype và giao diện trên Figma.',
      'Theo dõi phản hồi, dữ liệu sử dụng để cải tiến thiết kế.',
    ],
    requirements: [
      'Từ 2 năm kinh nghiệm thiết kế sản phẩm số.',
      'Có portfolio thể hiện quy trình thiết kế và tư duy hệ thống.',
      'Hiểu về thiết kế tương tác và giao diện di động.',
    ],
    salaryMin: 20000000,
    salaryMax: 35000000,
    city: 'TP. Hồ Chí Minh',
    employmentType: 'FULL_TIME',
    experienceMonths: 24,
    arrangement: 'HYBRID',
    daysAgo: 2,
  },
  {
    companySlug: 'momo',
    title: 'Chuyên viên kiểm soát rủi ro giao dịch',
    summary:
      'Theo dõi dấu hiệu bất thường trong giao dịch và hỗ trợ cải tiến quy trình kiểm soát rủi ro.',
    responsibilities: [
      'Phân tích cảnh báo và xác minh thông tin giao dịch.',
      'Phối hợp với vận hành và kỹ thuật xử lý trường hợp phát sinh.',
      'Cập nhật báo cáo và đề xuất điều chỉnh quy tắc kiểm soát.',
    ],
    requirements: [
      'Tốt nghiệp tài chính, kinh tế, toán hoặc CNTT.',
      'Tư duy phân tích tốt và chú ý đến chi tiết.',
      'Có thể làm việc theo lịch phân ca.',
    ],
    salaryMin: 15000000,
    salaryMax: 25000000,
    city: 'TP. Hồ Chí Minh',
    employmentType: 'FULL_TIME',
    experienceMonths: 12,
    arrangement: 'ONSITE',
    daysAgo: 7,
  },
  {
    companySlug: 'vietcombank',
    title: 'Chuyên viên quan hệ khách hàng cá nhân',
    summary:
      'Tư vấn giải pháp tài chính phù hợp, chăm sóc khách hàng hiện hữu và phát triển quan hệ khách hàng tại địa bàn.',
    responsibilities: [
      'Tìm hiểu nhu cầu và tư vấn sản phẩm phù hợp.',
      'Theo dõi hồ sơ, tiến độ xử lý và chăm sóc sau bán.',
      'Tuân thủ quy trình nghiệp vụ và tiêu chuẩn dịch vụ.',
    ],
    requirements: [
      'Tốt nghiệp đại học ngành tài chính, ngân hàng hoặc kinh tế.',
      'Giao tiếp tốt, chủ động và có trách nhiệm.',
      'Kinh nghiệm tư vấn tài chính là lợi thế.',
    ],
    salaryMin: 14000000,
    salaryMax: 26000000,
    city: 'Hà Nội',
    employmentType: 'FULL_TIME',
    experienceMonths: 12,
    arrangement: 'ONSITE',
    daysAgo: 3,
  },
  {
    companySlug: 'viettel',
    title: 'Kỹ sư giải pháp điện toán đám mây',
    summary:
      'Tư vấn và triển khai giải pháp hạ tầng cloud cho khách hàng doanh nghiệp, bảo đảm khả năng vận hành và an toàn.',
    responsibilities: [
      'Thu thập yêu cầu và thiết kế kiến trúc giải pháp.',
      'Hỗ trợ triển khai, giám sát và tối ưu hạ tầng.',
      'Phối hợp xử lý sự cố và hoàn thiện tài liệu kỹ thuật.',
    ],
    requirements: [
      'Từ 2 năm kinh nghiệm với Linux và hạ tầng cloud.',
      'Có kiến thức mạng, container hoặc Kubernetes.',
      'Ưu tiên chứng chỉ cloud phù hợp.',
    ],
    salaryMin: 25000000,
    salaryMax: 45000000,
    city: 'Hà Nội',
    employmentType: 'FULL_TIME',
    experienceMonths: 24,
    arrangement: 'HYBRID',
    daysAgo: 1,
  },
  {
    companySlug: 'vinamilk',
    title: 'Chuyên viên phân tích kinh doanh',
    summary:
      'Theo dõi kết quả kinh doanh theo kênh và khu vực, cung cấp phân tích phục vụ kế hoạch bán hàng.',
    responsibilities: [
      'Tổng hợp dữ liệu bán hàng và xây dựng báo cáo định kỳ.',
      'Phân tích biến động, xác định cơ hội và rủi ro.',
      'Phối hợp với kinh doanh để theo dõi kế hoạch hành động.',
    ],
    requirements: [
      'Từ 2 năm kinh nghiệm phân tích kinh doanh.',
      'Sử dụng tốt Excel; biết SQL hoặc Power BI.',
      'Có kỹ năng giao tiếp và làm việc với dữ liệu.',
    ],
    salaryMin: 18000000,
    salaryMax: 30000000,
    city: 'TP. Hồ Chí Minh',
    employmentType: 'FULL_TIME',
    experienceMonths: 24,
    arrangement: 'HYBRID',
    daysAgo: 4,
  },
  {
    companySlug: 'masan',
    title: 'Giám sát kinh doanh khu vực',
    summary:
      'Hỗ trợ triển khai kế hoạch kinh doanh và phát triển độ phủ sản phẩm tại khu vực phụ trách.',
    responsibilities: [
      'Theo dõi kết quả bán hàng và độ phủ theo địa bàn.',
      'Hướng dẫn đội ngũ và phối hợp với đối tác phân phối.',
      'Tổng hợp phản hồi thị trường và đề xuất hoạt động cải thiện.',
    ],
    requirements: [
      'Từ 2 năm kinh nghiệm kinh doanh hoặc phân phối.',
      'Sẵn sàng di chuyển trong khu vực phụ trách.',
      'Có kỹ năng lập kế hoạch và quản lý công việc.',
    ],
    salaryMin: 18000000,
    salaryMax: 32000000,
    city: 'TP. Hồ Chí Minh',
    employmentType: 'FULL_TIME',
    experienceMonths: 24,
    arrangement: 'ONSITE',
    daysAgo: 5,
  },
  {
    companySlug: 'vingroup',
    title: 'Chuyên viên tuyển dụng',
    summary:
      'Phối hợp với các đơn vị để tiếp nhận nhu cầu, tìm kiếm ứng viên và theo dõi quy trình tuyển dụng.',
    responsibilities: [
      'Làm rõ yêu cầu tuyển dụng và kế hoạch tìm nguồn.',
      'Sàng lọc hồ sơ, điều phối phỏng vấn và cập nhật tiến độ.',
      'Duy trì dữ liệu ứng viên và báo cáo tuyển dụng.',
    ],
    requirements: [
      'Từ 1 năm kinh nghiệm tuyển dụng.',
      'Giao tiếp tốt, xử lý nhiều vị trí song song.',
      'Biết sử dụng hệ thống quản lý ứng viên là lợi thế.',
    ],
    salaryMin: 14000000,
    salaryMax: 22000000,
    city: 'Hà Nội',
    employmentType: 'FULL_TIME',
    experienceMonths: 12,
    arrangement: 'HYBRID',
    daysAgo: 2,
  },
  {
    companySlug: 'tiki',
    title: 'Chuyên viên vận hành thương mại điện tử',
    summary:
      'Theo dõi hoạt động gian hàng và phối hợp xử lý vấn đề về nội dung, đơn hàng và chương trình bán hàng.',
    responsibilities: [
      'Kiểm tra nội dung và thông tin sản phẩm.',
      'Theo dõi tình trạng đơn hàng và phối hợp các nhóm xử lý.',
      'Tổng hợp hiệu quả chương trình và đề xuất cải thiện.',
    ],
    requirements: [
      'Tốt nghiệp cao đẳng hoặc đại học.',
      'Thành thạo bảng tính và có tư duy dịch vụ.',
      'Có kinh nghiệm vận hành sàn là lợi thế.',
    ],
    salaryMin: 12000000,
    salaryMax: 20000000,
    city: 'TP. Hồ Chí Minh',
    employmentType: 'FULL_TIME',
    experienceMonths: 6,
    arrangement: 'HYBRID',
    daysAgo: 4,
  },
  {
    companySlug: 'vnpt',
    title: 'Chuyên viên quản trị hệ thống',
    summary:
      'Vận hành, giám sát hệ thống CNTT và phối hợp xử lý sự cố theo quy trình dịch vụ.',
    responsibilities: [
      'Theo dõi cảnh báo và tình trạng hoạt động hệ thống.',
      'Xử lý yêu cầu hỗ trợ và chuyển cấp khi cần thiết.',
      'Cập nhật hướng dẫn vận hành và báo cáo sự cố.',
    ],
    requirements: [
      'Tốt nghiệp CNTT hoặc ngành liên quan.',
      'Có kiến thức Linux, mạng máy tính và hệ quản trị cơ sở dữ liệu.',
      'Có thể làm việc theo lịch trực.',
    ],
    salaryMin: 16000000,
    salaryMax: 28000000,
    city: 'Đà Nẵng',
    employmentType: 'FULL_TIME',
    experienceMonths: 12,
    arrangement: 'ONSITE',
    daysAgo: 3,
  },
  {
    companySlug: 'vpbank',
    title: 'Chuyên viên phát triển khách hàng doanh nghiệp',
    summary:
      'Tìm hiểu nhu cầu doanh nghiệp, tư vấn sản phẩm phù hợp và phối hợp hoàn thiện hồ sơ dịch vụ.',
    responsibilities: [
      'Phát triển và duy trì quan hệ khách hàng doanh nghiệp.',
      'Phối hợp thẩm định hồ sơ theo quy trình.',
      'Theo dõi chất lượng danh mục và chăm sóc khách hàng.',
    ],
    requirements: [
      'Tốt nghiệp tài chính, ngân hàng hoặc kinh tế.',
      'Có kỹ năng phân tích và xây dựng quan hệ.',
      'Kinh nghiệm khách hàng doanh nghiệp là lợi thế.',
    ],
    salaryMin: 18000000,
    salaryMax: 35000000,
    city: 'Hà Nội',
    employmentType: 'FULL_TIME',
    experienceMonths: 12,
    arrangement: 'ONSITE',
    daysAgo: 1,
  },
  {
    companySlug: 'shopee',
    title: 'Chuyên viên phân tích vận hành',
    summary:
      'Sử dụng dữ liệu để theo dõi hiệu quả vận hành và hỗ trợ các nhóm ưu tiên giải pháp cải thiện.',
    responsibilities: [
      'Truy vấn dữ liệu và xây dựng báo cáo theo dõi.',
      'Phân tích nguyên nhân biến động chỉ số.',
      'Làm việc với các nhóm liên quan để thống nhất hành động.',
    ],
    requirements: [
      'Từ 1 năm kinh nghiệm phân tích dữ liệu hoặc vận hành.',
      'Sử dụng tốt Excel và SQL.',
      'Khả năng trình bày insight rõ ràng.',
    ],
    salaryMin: 18000000,
    salaryMax: 30000000,
    city: 'TP. Hồ Chí Minh',
    employmentType: 'FULL_TIME',
    experienceMonths: 12,
    arrangement: 'HYBRID',
    daysAgo: 2,
  },
  {
    companySlug: 'grab',
    title: 'Chuyên viên điều phối vận hành',
    summary:
      'Theo dõi chất lượng dịch vụ tại khu vực và phối hợp các nhóm xử lý vấn đề ảnh hưởng đến khách hàng.',
    responsibilities: [
      'Theo dõi chỉ số vận hành và phản hồi dịch vụ.',
      'Phối hợp với đối tác và nhóm hỗ trợ giải quyết vấn đề.',
      'Lập báo cáo, đề xuất cải tiến quy trình.',
    ],
    requirements: [
      'Tốt nghiệp cao đẳng hoặc đại học.',
      'Kỹ năng xử lý tình huống và giao tiếp tốt.',
      'Sẵn sàng làm việc linh hoạt theo nhu cầu vận hành.',
    ],
    salaryMin: 14000000,
    salaryMax: 23000000,
    city: 'TP. Hồ Chí Minh',
    employmentType: 'FULL_TIME',
    experienceMonths: 6,
    arrangement: 'HYBRID',
    daysAgo: 6,
  },
  {
    companySlug: 'nashtech',
    title: 'Senior QA Engineer',
    summary:
      'Thiết kế chiến lược kiểm thử và phối hợp cùng nhóm phát triển bảo đảm chất lượng sản phẩm trong các đợt phát hành.',
    responsibilities: [
      'Xây dựng kế hoạch kiểm thử chức năng và hồi quy.',
      'Phát triển, duy trì bộ kiểm thử tự động.',
      'Phân tích lỗi và tư vấn cải thiện quy trình chất lượng.',
    ],
    requirements: [
      'Từ 4 năm kinh nghiệm kiểm thử phần mềm.',
      'Có kinh nghiệm automation với Selenium, Cypress hoặc tương đương.',
      'Đọc hiểu tài liệu kỹ thuật tiếng Anh.',
    ],
    salaryMin: 30000000,
    salaryMax: 50000000,
    city: 'TP. Hồ Chí Minh',
    employmentType: 'FULL_TIME',
    experienceMonths: 48,
    arrangement: 'HYBRID',
    daysAgo: 3,
  },
  {
    companySlug: 'kms',
    title: 'Software Engineer – Java',
    summary:
      'Phát triển ứng dụng cho khách hàng quốc tế và tham gia đầy đủ các bước từ làm rõ yêu cầu đến triển khai.',
    responsibilities: [
      'Thiết kế và phát triển dịch vụ Java theo đặc tả.',
      'Viết kiểm thử và tham gia review mã nguồn.',
      'Trao đổi tiến độ và rủi ro với nhóm dự án.',
    ],
    requirements: [
      'Từ 2 năm kinh nghiệm Java và Spring.',
      'Nắm vững SQL, REST API và quy trình Git.',
      'Tiếng Anh giao tiếp trong môi trường dự án.',
    ],
    salaryMin: 25000000,
    salaryMax: 42000000,
    city: 'TP. Hồ Chí Minh',
    employmentType: 'FULL_TIME',
    experienceMonths: 24,
    arrangement: 'HYBRID',
    daysAgo: 1,
  },
  {
    companySlug: 'bosch',
    title: 'Kỹ sư phần mềm nhúng',
    summary:
      'Phát triển và kiểm thử phần mềm nhúng cho các sản phẩm kỹ thuật, làm việc cùng nhóm đa chức năng.',
    responsibilities: [
      'Triển khai tính năng bằng C/C++ trên nền tảng nhúng.',
      'Phân tích lỗi và kiểm thử trên thiết bị hoặc môi trường mô phỏng.',
      'Cập nhật tài liệu thiết kế và kết quả kiểm thử.',
    ],
    requirements: [
      'Tốt nghiệp điện tử, tự động hóa hoặc CNTT.',
      'Có kiến thức C/C++, vi điều khiển và Git.',
      'Đọc hiểu tài liệu tiếng Anh.',
    ],
    salaryMin: 20000000,
    salaryMax: 35000000,
    city: 'TP. Hồ Chí Minh',
    employmentType: 'FULL_TIME',
    experienceMonths: 12,
    arrangement: 'HYBRID',
    daysAgo: 5,
  },
  {
    companySlug: 'tpbank',
    title: 'Chuyên viên hỗ trợ khách hàng số',
    summary:
      'Hướng dẫn khách hàng sử dụng dịch vụ ngân hàng số và phối hợp xử lý các yêu cầu phát sinh.',
    responsibilities: [
      'Tiếp nhận và phân loại yêu cầu hỗ trợ.',
      'Hướng dẫn sử dụng dịch vụ qua các kênh liên hệ.',
      'Theo dõi phản hồi và chuyển xử lý đúng đầu mối.',
    ],
    requirements: [
      'Giao tiếp rõ ràng và thái độ dịch vụ tốt.',
      'Sử dụng máy tính thành thạo.',
      'Có thể làm việc theo ca.',
    ],
    salaryMin: 10000000,
    salaryMax: 17000000,
    city: 'Hà Nội',
    employmentType: 'FULL_TIME',
    experienceMonths: 0,
    arrangement: 'ONSITE',
    daysAgo: 6,
  },
  {
    companySlug: 'fpt-software',
    title: 'Frontend Developer – React',
    summary:
      'Xây dựng giao diện web cho sản phẩm doanh nghiệp, tập trung vào khả năng sử dụng, hiệu năng và chất lượng mã nguồn.',
    responsibilities: [
      'Phát triển giao diện React từ thiết kế và yêu cầu sản phẩm.',
      'Tích hợp API và xử lý trạng thái tải, lỗi, dữ liệu rỗng.',
      'Phối hợp QA và backend để hoàn thiện tính năng.',
    ],
    requirements: [
      'Từ 2 năm kinh nghiệm React và TypeScript.',
      'Nắm vững HTML, CSS, JavaScript và REST API.',
      'Có khả năng làm việc nhóm và đọc tài liệu tiếng Anh.',
    ],
    salaryMin: 22000000,
    salaryMax: 38000000,
    city: 'Đà Nẵng',
    employmentType: 'FULL_TIME',
    experienceMonths: 24,
    arrangement: 'HYBRID',
    daysAgo: 2,
  },
];

function stableUuid(value: string) {
  const bytes = createHash('sha256').update(value).digest().subarray(0, 16);
  bytes[6] = (bytes[6] & 0x0f) | 0x50;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytes.toString('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

async function main() {
  if (process.env.NODE_ENV === 'production')
    throw new Error('The mock mobile catalog seed cannot run in production.');
  if (process.env.DEMO_MOBILE_CATALOG_SEED !== 'true')
    throw new Error(
      'Set DEMO_MOBILE_CATALOG_SEED=true to explicitly enable local demo seeding.',
    );
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error('DATABASE_URL is required.');
  const database = new URL(databaseUrl);
  const databaseHost = database.hostname;
  if (!['localhost', '127.0.0.1', 'postgres'].includes(databaseHost))
    throw new Error(
      `Refusing to seed a non-local database host: ${databaseHost}`,
    );
  if (
    !['timvieclam', 'timvieclam_test'].includes(database.pathname.replace(/^\//, ''))
  )
    throw new Error(
      `Refusing to seed an unexpected database: ${database.pathname}`,
    );

  const prisma = new PrismaClient();
  const bucket = process.env.S3_BUCKET ?? 'timvieclam-files';
  const s3 = new S3Client(
    buildS3ClientOptions({
      nodeEnv: process.env.NODE_ENV,
      endpoint: process.env.S3_ENDPOINT,
      region: process.env.S3_REGION,
      accessKeyId: process.env.S3_ACCESS_KEY,
      secretAccessKey: process.env.S3_SECRET_KEY,
      forcePathStyle: process.env.S3_FORCE_PATH_STYLE,
    }),
  );

  try {
    try {
      await s3.send(new HeadBucketCommand({ Bucket: bucket }));
    } catch {
      try {
        await s3.send(new CreateBucketCommand({ Bucket: bucket }));
      } catch {
        await s3.send(new HeadBucketCommand({ Bucket: bucket }));
      }
    }

    const now = new Date();

    for (const company of companies) {
      const displayName = `Đội ngũ tuyển dụng ${company.name}`;
      const email = `demo.employer.${company.slug.replace(/-/g, '.')}@timvieclam.local`;
      const user = await prisma.user.upsert({
        where: { email },
        update: { displayName, emailVerifiedAt: now, activeMode: 'CLIENT' },
        create: {
          email,
          displayName,
          emailVerifiedAt: now,
          activeMode: 'CLIENT',
          client: {
            create: {
              companyName: company.name,
              description: `${company.name} hoạt động trong lĩnh vực ${company.industry}, với văn phòng tại ${company.city}.`,
            },
          },
        },
      });

      const organization = await prisma.organization.upsert({
        where: { slug: company.slug },
        update: {
          name: company.name,
          description: `${company.name} hoạt động trong lĩnh vực ${company.industry}, với các nhóm chuyên môn tại ${company.city}.`,
          website: `https://${company.domain}`,
          industry: company.industry,
          sizeBand: company.sizeBand,
          countryCode: 'VN',
          verificationStatus: 'UNVERIFIED',
        },
        create: {
          slug: company.slug,
          name: company.name,
          website: `https://${company.domain}`,
          industry: company.industry,
          sizeBand: company.sizeBand,
          countryCode: 'VN',
          verificationStatus: 'UNVERIFIED',
          description: `${company.name} hoạt động trong lĩnh vực ${company.industry}, với các nhóm chuyên môn tại ${company.city}.`,
        },
      });

      const client = await prisma.clientProfile.upsert({
        where: { userId: user.id },
        update: {
          companyName: company.name,
          location: `${company.city}, Việt Nam`,
          organizationId: organization.id,
          verificationStatus: 'UNVERIFIED',
          description: `${company.name} hoạt động trong lĩnh vực ${company.industry}.`,
        },
        create: {
          userId: user.id,
          companyName: company.name,
          location: `${company.city}, Việt Nam`,
          organizationId: organization.id,
          verificationStatus: 'UNVERIFIED',
          description: `${company.name} hoạt động trong lĩnh vực ${company.industry}.`,
        },
      });

      const logoId = stableUuid(`workbridge-mobile-mock-logo:${company.slug}`);
      const logoFile = `${logoId}.png`;
      const logoKey = `company-logos/organization/${organization.id}/${logoFile}`;
      const logoFilename =
        company.slug === 'fpt-software'
          ? 'fptsoftware.png'
          : `${company.slug}.png`;
      const logoBytes = await readFile(
        join(process.cwd(), 'prisma', 'demo-logos', logoFilename),
      );
      await s3.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: logoKey,
          Body: logoBytes,
          ContentType: 'image/png',
        }),
      );
      await prisma.organization.update({
        where: { id: organization.id },
        data: {
          logoUrl: `http://localhost:3000/api/v1/profiles/companies/logo/organization/${organization.id}/${logoFile}`,
        },
      });
    }

    let createdOpenings = 0;
    for (const item of openings) {
      const company = companies.find(
        (entry) => entry.slug === item.companySlug,
      );
      if (!company)
        throw new Error(`Unknown company slug: ${item.companySlug}`);
      const email = `demo.employer.${company.slug.replace(/-/g, '.')}@timvieclam.local`;
      const client = await prisma.clientProfile.findFirstOrThrow({
        where: { user: { email } },
        include: { organization: true },
      });
      const title = item.title;
      const existing = await prisma.job.findFirst({
        where: { clientProfileId: client.id, title },
        select: { id: true },
      });
      const data = {
        description: `${item.summary}\n\nCông việc chính\n${item.responsibilities.map((line) => `• ${line}`).join('\n')}\n\nYêu cầu\n${item.requirements.map((line) => `• ${line}`).join('\n')}\n\nQuyền lợi\n• Thu nhập thỏa thuận theo năng lực và kinh nghiệm.\n• Được hướng dẫn quy trình làm việc và phối hợp cùng các nhóm liên quan.\n• Thông tin về lịch làm việc, phúc lợi và các vòng tuyển chọn sẽ được trao đổi khi phỏng vấn.`,
        type: 'FIXED' as const,
        category: 'EMPLOYMENT' as const,
        employmentType: item.employmentType,
        minExperienceMonths: item.experienceMonths,
        budgetMin: null,
        budgetMax: null,
        currency: 'VND',
        salaryMin: item.salaryMin,
        salaryMax: item.salaryMax,
        location: `${item.city}, Việt Nam`,
        isRemote: item.arrangement === 'REMOTE',
        status: 'OPEN' as const,
        languageCode: 'vi',
        publishedAt: new Date(
          now.getTime() - item.daysAgo * 24 * 60 * 60 * 1000,
        ),
        closesAt: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000),
        closedAt: null,
      };
      const job = existing
        ? await prisma.job.update({
            where: { id: existing.id },
            data: { ...data, organizationId: client.organizationId },
          })
        : await prisma.job.create({
            data: {
              ...data,
              title,
              clientProfileId: client.id,
              organizationId: client.organizationId,
              createdByUserId: client.userId,
            },
          });
      await prisma.jobLocation.deleteMany({ where: { jobId: job.id } });
      await prisma.jobLocation.create({
        data: {
          jobId: job.id,
          countryCode: 'VN',
          region: item.city,
          city: item.city,
          workArrangement: item.arrangement,
        },
      });
      createdOpenings++;
    }

    console.log(
      `Mobile catalog seed complete: ${companies.length} company profiles, ${createdOpenings} employment listings, and local company-logo assets.`,
    );
  } finally {
    s3.destroy();
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
