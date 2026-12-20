export const demoCandidateSpecs = [
    [
      'Nguyễn Minh Anh',
      'candidate01@timvieclam.local',
      'Frontend Engineer · React / Next.js',
      'Hà Nội',
      ['React', 'Next.js', 'TypeScript', 'Accessibility'],
    ],
    [
      'Trần Quốc Bảo',
      'candidate02@timvieclam.local',
      'Software Engineer · Frontend',
      'Hà Nội',
      ['React', 'Testing', 'TypeScript'],
    ],
    [
      'Lê Thu Hà',
      'candidate03@timvieclam.local',
      'Business Analyst · 4 năm kinh nghiệm',
      'Hà Nội',
      ['Business analysis', 'SQL', 'BPMN'],
    ],
    [
      'Phạm Đức Long',
      'candidate04@timvieclam.local',
      'Product Analyst · Data',
      'Đà Nẵng',
      ['SQL', 'Data Analysis', 'Excel'],
    ],
    [
      'Võ Ngọc Linh',
      'candidate05@timvieclam.local',
      'Frontend Developer · Sản phẩm B2B',
      'TP. Hồ Chí Minh',
      ['React', 'Next.js', 'GraphQL'],
    ],
    [
      'Đặng Hoàng Nam',
      'candidate06@timvieclam.local',
      'Web Developer · 2 năm kinh nghiệm',
      'Cần Thơ',
      ['JavaScript', 'React', 'SEO'],
    ],
    [
      'Bùi Khánh Vy',
      'candidate07@timvieclam.local',
      'Business Analyst · Thanh toán số',
      'Hà Nội',
      ['Business analysis', 'SQL', 'Project management'],
    ],
    [
      'Nguyễn Hữu Phúc',
      'candidate08@timvieclam.local',
      'Data Analyst · Tài chính',
      'TP. Hồ Chí Minh',
      ['Python', 'Data Analysis', 'Excel'],
    ],
    [
      'Hoàng Gia Huy',
      'candidate09@timvieclam.local',
      'Backend Developer · Node.js',
      'Hà Nội',
      ['NestJS', 'Node.js', 'PostgreSQL'],
    ],
    [
      'Đỗ Ngọc Mai',
      'candidate10@timvieclam.local',
      'Product Designer · UX research',
      'Đà Nẵng',
      ['Figma', 'UI Design', 'UX research'],
    ],
    [
      'Vũ Anh Tuấn',
      'candidate11@timvieclam.local',
      'QA Engineer · Automation',
      'TP. Hồ Chí Minh',
      ['Quality assurance', 'Testing', 'Automation'],
    ],
    [
      'Phan Thảo My',
      'candidate12@timvieclam.local',
      'Mobile Developer · Flutter',
      'Huế',
      ['Flutter', 'Kotlin', 'REST API'],
    ],
    [
      'Đinh Quang Minh',
      'candidate13@timvieclam.local',
      'Cloud Engineer · AWS',
      'Hà Nội',
      ['AWS', 'Docker', 'PostgreSQL'],
    ],
    [
      'Trương Hải Yến',
      'candidate14@timvieclam.local',
      'Content Strategist · SaaS',
      'TP. Hồ Chí Minh',
      ['Content strategy', 'Marketing', 'SEO'],
    ],
    [
      'Lý Minh Khang',
      'candidate15@timvieclam.local',
      'Data Engineer · Python',
      'Đà Nẵng',
      ['Python', 'Data engineering', 'SQL'],
    ],
    [
      'Ngô Thanh Tâm',
      'candidate16@timvieclam.local',
      'Product Manager · B2B',
      'Hà Nội',
      ['Product management', 'Business analysis', 'Project management'],
    ],
    [
      'Mai Hoàng Sơn',
      'candidate17@timvieclam.local',
      'Java Developer · Backend',
      'TP. Hồ Chí Minh',
      ['Java', 'REST API', 'PostgreSQL'],
    ],
    [
      'Cao Bảo Trân',
      'candidate18@timvieclam.local',
      'Customer Success · SaaS',
      'Cần Thơ',
      ['Customer support', 'Excel', 'Project management'],
    ],
    [
      'Tạ Đức Anh',
      'candidate19@timvieclam.local',
      'Full-stack Engineer · TypeScript',
      'Hà Nội',
      ['TypeScript', 'Next.js', 'NestJS'],
    ],
    [
      'Phạm Khánh An',
      'candidate20@timvieclam.local',
      'UX Designer · Accessibility',
      'Huế',
      ['UX research', 'Figma', 'Accessibility'],
    ],
  ] as const;
  export const roleTemplates = [
    {
      title: 'Backend Developer',
      category: 'EMPLOYMENT' as const,
      skills: ['NestJS', 'TypeScript', 'PostgreSQL'],
    },
    {
      title: 'Frontend Engineer',
      category: 'EMPLOYMENT' as const,
      skills: ['React', 'Next.js', 'Accessibility'],
    },
    {
      title: 'Business Analyst',
      category: 'EMPLOYMENT' as const,
      skills: ['Business analysis', 'SQL', 'BPMN'],
    },
    {
      title: 'QA Engineer',
      category: 'EMPLOYMENT' as const,
      skills: ['Quality assurance', 'Testing', 'Automation'],
    },
    {
      title: 'Data Analyst',
      category: 'EMPLOYMENT' as const,
      skills: ['Python', 'Data Analysis', 'SQL'],
    },
    {
      title: 'Product Designer',
      category: 'EMPLOYMENT' as const,
      skills: ['Figma', 'UI Design', 'UX research'],
    },
    {
      title: 'Product Manager',
      category: 'EMPLOYMENT' as const,
      skills: ['Product management', 'Project management', 'SQL'],
    },
    {
      title: 'Thiết kế bộ nhận diện sản phẩm',
      category: 'FREELANCE' as const,
      skills: ['Figma', 'UI Design', 'UX research'],
    },
    {
      title: 'Xây dựng API cho nền tảng số',
      category: 'FREELANCE' as const,
      skills: ['NestJS', 'REST API', 'PostgreSQL'],
    },
    {
      title: 'Phân tích dữ liệu kinh doanh',
      category: 'FREELANCE' as const,
      skills: ['Python', 'Data Analysis', 'Excel'],
    },
  ];
  export const productAreas = [
    'nền tảng thanh toán',
    'thương mại điện tử',
    'quản lý nhân sự',
    'dịch vụ giáo dục',
    'vận hành logistics',
    'chăm sóc sức khỏe',
    'phân tích bán hàng',
    'ứng dụng tài chính cá nhân',
  ];
  export const roleDetails: Record<
    string,
    {
      focus: string;
      responsibilities: string[];
      requirements: string[];
      outcomes: string[];
    }
  > = {
    'Backend Developer': {
      focus: 'các API và luồng dữ liệu phía máy chủ phục vụ sản phẩm',
      responsibilities: [
        'Thiết kế endpoint và mô hình dữ liệu cho các luồng nghiệp vụ; thống nhất hợp đồng API với frontend trước khi triển khai.',
        'Viết truy vấn có phân trang, kiểm soát quyền truy cập và xử lý dữ liệu đầu vào theo quy ước của nhóm.',
        'Bổ sung kiểm thử cho luồng thành công, dữ liệu biên và tình huống lỗi; theo dõi log sau khi phát hành.',
        'Cập nhật tài liệu API và phối hợp xử lý các vấn đề tích hợp với product, frontend và QA.',
      ],
      requirements: [
        'Nắm vững TypeScript hoặc ngôn ngữ backend tương đương, REST API và SQL.',
        'Biết tổ chức code theo module, viết truy vấn an toàn và sử dụng Git trong quy trình review.',
        'Có thể giải thích lựa chọn kỹ thuật và chủ động nêu rủi ro khi yêu cầu chưa rõ.',
      ],
      outcomes: [
        'API có hợp đồng và ví dụ request/response được cập nhật.',
        'Migration và kiểm thử hồi quy cho các thay đổi dữ liệu.',
        'Ghi chú triển khai, giới hạn đã biết và hướng theo dõi sau phát hành.',
      ],
    },
    'Frontend Engineer': {
      focus: 'các màn hình sản phẩm dành cho người dùng và đội vận hành',
      responsibilities: [
        'Triển khai giao diện responsive từ thiết kế đã duyệt và kết nối với API hiện có.',
        'Hoàn thiện trạng thái tải, rỗng, lỗi, xác thực biểu mẫu và phản hồi sau thao tác.',
        'Tối ưu khả năng truy cập bằng bàn phím, cấu trúc HTML phù hợp và thông báo lỗi rõ ràng.',
        'Thêm kiểm thử cho bộ lọc, biểu mẫu và các tương tác quan trọng; xử lý phản hồi qua code review.',
      ],
      requirements: [
        'Có kinh nghiệm thực hành với React, TypeScript, CSS utility hoặc hệ thống component tương tự.',
        'Hiểu cách quản lý trạng thái giao diện, gọi API và xử lý lỗi mạng.',
        'Biết kiểm tra giao diện trên nhiều kích thước màn hình và trình duyệt phổ biến.',
      ],
      outcomes: [
        'Các màn hình theo thiết kế kèm trạng thái responsive.',
        'Tích hợp API có kiểu dữ liệu và xử lý lỗi.',
        'Kiểm thử tương tác cùng hướng dẫn bàn giao cho nhóm.',
      ],
    },
    'Business Analyst': {
      focus:
        'làm rõ quy trình nghiệp vụ và chuyển yêu cầu thành tiêu chí có thể kiểm chứng',
      responsibilities: [
        'Phỏng vấn người dùng nội bộ để ghi nhận quy trình hiện tại, điểm nghẽn và ngoại lệ thường gặp.',
        'Viết user story, luồng nghiệp vụ, quy tắc dữ liệu và tiêu chí nghiệm thu cho từng hạng mục.',
        'Đối chiếu báo cáo SQL với nguồn dữ liệu, ghi rõ định nghĩa chỉ số và các giả định.',
        'Hỗ trợ product, thiết kế và QA xác nhận phạm vi trước mỗi lần phát hành.',
      ],
      requirements: [
        'Có khả năng phân tích quy trình, viết tài liệu ngắn gọn và đặt câu hỏi làm rõ.',
        'Sử dụng được SQL cơ bản và bảng tính để kiểm tra dữ liệu.',
        'Biết quản lý thay đổi yêu cầu và theo dõi quyết định giữa các bên liên quan.',
      ],
      outcomes: [
        'Sơ đồ quy trình và danh sách quy tắc nghiệp vụ.',
        'Backlog có tiêu chí nghiệm thu và trường hợp ngoại lệ.',
        'Bảng đối chiếu dữ liệu kèm định nghĩa các chỉ số.',
      ],
    },
    'QA Engineer': {
      focus: 'chất lượng của các luồng nghiệp vụ trước và sau khi phát hành',
      responsibilities: [
        'Phân tích yêu cầu để xác định rủi ro, trường hợp biên và phạm vi cần kiểm thử.',
        'Viết test case rõ bước thực hiện, dữ liệu đầu vào và kết quả mong đợi.',
        'Tự động hóa các luồng ổn định và duy trì bộ kiểm thử hồi quy trong CI.',
        'Tái hiện lỗi, ghi nhận bằng chứng và phối hợp với kỹ sư để xác nhận bản sửa.',
      ],
      requirements: [
        'Có kinh nghiệm kiểm thử web/API và tư duy phân tích tình huống lỗi.',
        'Sử dụng được công cụ quản lý lỗi, truy vấn dữ liệu cơ bản và một framework tự động hóa.',
        'Viết báo cáo lỗi có thể tái hiện và trao đổi rõ mức độ ảnh hưởng.',
      ],
      outcomes: [
        'Ma trận kiểm thử theo yêu cầu và mức độ rủi ro.',
        'Bộ test hồi quy cho các luồng trọng yếu.',
        'Báo cáo lỗi, kết quả kiểm thử và khuyến nghị phát hành.',
      ],
    },
    'Data Analyst': {
      focus:
        'chuyển dữ liệu vận hành thành báo cáo có thể dùng để ra quyết định',
      responsibilities: [
        'Làm rõ câu hỏi kinh doanh và định nghĩa chỉ số cùng người phụ trách sản phẩm.',
        'Kiểm tra chất lượng dữ liệu, xử lý bản ghi trùng và ghi lại quy tắc làm sạch.',
        'Viết truy vấn SQL hoặc notebook phân tích để theo dõi hành vi và hiệu quả vận hành.',
        'Trình bày kết quả bằng biểu đồ dễ đọc, nêu rõ giới hạn mẫu và đề xuất bước tiếp theo.',
      ],
      requirements: [
        'Thực hành tốt với SQL và Python hoặc công cụ phân tích tương đương.',
        'Có kinh nghiệm kiểm tra chất lượng dữ liệu và xây dựng dashboard/báo cáo.',
        'Diễn giải được kết quả cho người không chuyên và tránh khẳng định vượt quá dữ liệu.',
      ],
      outcomes: [
        'Bộ dữ liệu đã kiểm tra kèm từ điển dữ liệu.',
        'Truy vấn hoặc notebook có thể chạy lại.',
        'Báo cáo chỉ số, nhận định và giới hạn phân tích.',
      ],
    },
    'Product Designer': {
      focus:
        'cải thiện trải nghiệm của người dùng trong các luồng sản phẩm chính',
      responsibilities: [
        'Tìm hiểu nhu cầu người dùng qua tài liệu hiện có, phỏng vấn hoặc kiểm tra usability.',
        'Phác thảo luồng thao tác và prototype cho các trạng thái chính cùng trường hợp ngoại lệ.',
        'Duy trì component, khoảng cách, typography và quy tắc responsive trong Figma.',
        'Làm việc cùng frontend để kiểm tra bản dựng và ghi nhận sai khác trước khi phát hành.',
      ],
      requirements: [
        'Có portfolio thể hiện quy trình từ vấn đề đến thiết kế và kết quả.',
        'Sử dụng thành thạo Figma, prototype và component library.',
        'Hiểu nguyên tắc accessibility, responsive design và cách tiếp nhận phản hồi.',
      ],
      outcomes: [
        'Luồng trải nghiệm và prototype có trạng thái đầy đủ.',
        'File bàn giao gồm component, thông số và ghi chú tương tác.',
        'Kết quả kiểm tra usability hoặc danh sách câu hỏi cần xác minh.',
      ],
    },
    'Product Manager': {
      focus: 'đưa các vấn đề sản phẩm thành kế hoạch phát hành có thể đo lường',
      responsibilities: [
        'Tổng hợp phản hồi người dùng, dữ liệu sử dụng và mục tiêu kinh doanh để xác định vấn đề ưu tiên.',
        'Viết product brief, xác định phạm vi MVP, giả định và chỉ số đánh giá.',
        'Điều phối roadmap và phụ thuộc giữa kỹ thuật, thiết kế, vận hành và kinh doanh.',
        'Theo dõi kết quả sau phát hành, chia sẻ quyết định và điều chỉnh ưu tiên dựa trên bằng chứng.',
      ],
      requirements: [
        'Có kinh nghiệm quản lý backlog và phối hợp nhóm liên chức năng.',
        'Biết sử dụng dữ liệu định lượng kết hợp phản hồi định tính để ưu tiên.',
        'Viết yêu cầu rõ, quản lý kỳ vọng và thông báo thay đổi kịp thời.',
      ],
      outcomes: [
        'Product brief cùng phạm vi và giả định được thống nhất.',
        'Roadmap ngắn hạn có chủ sở hữu và mốc kiểm tra.',
        'Báo cáo sau phát hành với kết quả so với chỉ số mục tiêu.',
      ],
    },
    'Thiết kế bộ nhận diện sản phẩm': {
      focus: 'hệ thống nhận diện trực quan cho một sản phẩm số đang hoàn thiện',
      responsibilities: [
        'Rà soát định vị sản phẩm, đối tượng sử dụng và các điểm chạm thương hiệu hiện có.',
        'Đề xuất hướng thiết kế, bảng màu, kiểu chữ và quy tắc sử dụng biểu tượng.',
        'Thiết kế logo/wordmark, hình ảnh ứng dụng và một số mẫu giao diện hoặc tài liệu truyền thông đã thống nhất.',
        'Tổ chức file nguồn, ghi rõ biến thể sáng/tối, kích thước và quy cách bàn giao.',
      ],
      requirements: [
        'Có portfolio nhận diện hoặc thiết kế sản phẩm số và trình bày được lý do lựa chọn.',
        'Sử dụng Figma hoặc công cụ vector tương đương; hiểu xuất file SVG/PNG đúng chuẩn.',
        'Có thể làm việc theo vòng phản hồi và xác nhận phạm vi trước khi mở rộng hạng mục.',
      ],
      outcomes: [
        'Bộ logo và biến thể có quy tắc sử dụng.',
        'Bảng màu, typography và hướng dẫn hình ảnh ngắn.',
        'File nguồn có cấu trúc cùng bộ asset xuất ở định dạng đã thống nhất.',
      ],
    },
    'Xây dựng API cho nền tảng số': {
      focus: 'một nhóm endpoint cho quy trình nghiệp vụ đã được xác định',
      responsibilities: [
        'Đọc tài liệu hiện có, rà soát schema và xác nhận hợp đồng API trước khi code.',
        'Xây dựng endpoint, validation và phân quyền cho các tình huống được giao.',
        'Bổ sung migration, kiểm thử API và tài liệu request/response.',
        'Triển khai lên staging, xử lý phản hồi và bàn giao hướng dẫn vận hành cơ bản.',
      ],
      requirements: [
        'Có kinh nghiệm với NestJS hoặc framework backend tương đương, TypeScript và PostgreSQL.',
        'Hiểu validation, authentication/authorization, migration và kiểm thử API.',
        'Biết nêu rõ thay đổi schema, rủi ro tương thích và dữ liệu cần kiểm tra.',
      ],
      outcomes: [
        'API chạy trên staging với validation và phân quyền theo phạm vi.',
        'Migration có thể áp dụng trên môi trường mới.',
        'OpenAPI/tài liệu sử dụng và bộ kiểm thử cho các endpoint bàn giao.',
      ],
    },
    'Phân tích dữ liệu kinh doanh': {
      focus: 'bộ dữ liệu vận hành và các chỉ số phục vụ quyết định kinh doanh',
      responsibilities: [
        'Làm rõ câu hỏi, định nghĩa KPI và nguồn dữ liệu với người phụ trách.',
        'Kiểm tra dữ liệu thiếu, trùng và sai định dạng; ghi lại quy tắc làm sạch.',
        'Phân tích xu hướng theo thời gian, nhóm khách hàng hoặc kênh bán đã thống nhất.',
        'Trình bày kết quả cùng giới hạn dữ liệu và đề xuất cách theo dõi tiếp.',
      ],
      requirements: [
        'Sử dụng được SQL và Python/pandas hoặc công cụ tương đương.',
        'Có ví dụ báo cáo hoặc dashboard và giải thích được cách kiểm tra tính đúng của số liệu.',
        'Tôn trọng quyền riêng tư, chỉ phân tích dữ liệu mẫu hoặc dữ liệu đã được cấp quyền.',
      ],
      outcomes: [
        'Dataset đã làm sạch kèm từ điển và nhật ký biến đổi.',
        'Notebook/truy vấn có thể chạy lại.',
        'Dashboard hoặc báo cáo KPI kèm nhận định và giới hạn phân tích.',
      ],
    },
  };
  export const roleAreaContext: Record<string, string> = {
    'nền tảng thanh toán':
      'đối soát giao dịch, trạng thái thanh toán và báo cáo sai lệch',
    'thương mại điện tử':
      'danh mục sản phẩm, tồn kho, đơn hàng và hiệu quả bán hàng',
    'quản lý nhân sự': 'hồ sơ nhân sự, quy trình phê duyệt và báo cáo nội bộ',
    'dịch vụ giáo dục':
      'lớp học, lịch học, tiến độ và trao đổi giữa học viên với trung tâm',
    'vận hành logistics': 'đơn giao, trạng thái vận chuyển và xử lý ngoại lệ',
    'chăm sóc sức khỏe':
      'lịch hẹn, điều phối nhân sự và bảo vệ thông tin cá nhân',
    'phân tích bán hàng':
      'chất lượng dữ liệu, phễu chuyển đổi và kết quả theo kênh',
    'ứng dụng tài chính cá nhân':
      'ngân sách, giao dịch và cách trình bày thông tin tài chính dễ hiểu',
  };
