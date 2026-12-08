import type {
  CapabilityItem,
  CeramicDiscipline,
  CeramicProject,
} from '../types/home.types';

export const PROJECTS: readonly CeramicProject[] = [
  {
    id: 'tam-da-phuc-loc-tho',
    index: '01',
    category: 'TƯỢNG GỐM TÂM LINH / LÔ #BT-01',
    title: 'Tam Đa Phúc Lộc Thọ',
    subtitle: 'Men ngọc cổ dát vàng thủ công.',
    pill: '01 / Tam Đa Phúc Lộc Thọ',
    description:
      'Bộ tượng Tam Đa chế tác thủ công tại xưởng Bát Tràng, tạo hình cân đối, tráng men ngọc điểm vàng 24K và gắn mã QR truy xuất toàn bộ 6 công đoạn từ khâu nhào đất đến khi ra lò.',
    deliverables: ['Nhật ký Lô QR', 'Men Ngọc Dát Vàng', 'Chứng nhận Nghệ nhân'],
    discipline: 'Đồ thờ bằng gốm',
    cardImage: '/cards/card-01.webp',
    fallbackAlt: 'Tam Đa Phúc Lộc Thọ — vCraft Bát Tràng',
  },
  {
    id: 'ban-an-gom-moc',
    index: '02',
    category: 'BÁT, ĐĨA VÀ KHAY / LÔ #BT-02',
    title: 'Bàn ăn gốm mộc',
    subtitle: 'Họa tiết lá lam vẽ tay dưới men.',
    pill: '02 / Bàn ăn gốm mộc',
    description:
      'Bộ bát đĩa và khay bàn ăn cốt đất sét trắng tinh luyện, vẽ tay họa tiết lá truyền thống và nung ở 1.280°C giúp khử chì tuyệt đối, đáp ứng đơn hàng mua sỉ cho nhà hàng và khách sạn.',
    deliverables: ['Đơn vị: Bộ bàn ăn', 'Nung 1.280°C', 'Đấu thầu Mua sỉ'],
    discipline: 'Bát, đĩa và khay',
    cardImage: '/cards/card-02.webp',
    fallbackAlt: 'Bộ bàn ăn gốm mộc — vCraft Bát Tràng',
  },
  {
    id: 'dia-canh-thuan-buom',
    index: '03',
    category: 'BÌNH, LỌ & ĐỒ TRANG TRÍ / LÔ #BT-03',
    title: 'Đĩa cảnh Thuận Buồm',
    subtitle: 'Men lam cổ đắp nổi dát vàng.',
    pill: '03 / Đĩa cảnh Thuận Buồm',
    description:
      'Đĩa gốm trưng bày men lam đại Thanh kết hợp kỹ thuật đắp nổi cánh buồm mạ vàng và viền hồi văn cổ điển. Mỗi lô sản phẩm được cấp mã QR công khai minh chứng xuất xứ xưởng Bát Tràng.',
    deliverables: ['Men Lam Cổ', 'Truy xuất QR Token', 'Quà tặng Doanh nghiệp'],
    discipline: 'Bình, lọ và đồ trang trí',
    cardImage: '/cards/card-03.webp',
    fallbackAlt: 'Đĩa cảnh Thuận Buồm Xuôi Gió — vCraft Bát Tràng',
  },
  {
    id: 'bo-ba-binh-hut-loc',
    index: '04',
    category: 'BÌNH, LỌ & ĐỒ TRANG TRÍ / LÔ #BT-04',
    title: 'Bộ ba bình hút lộc',
    subtitle: 'Khổng Tước · Bát Mã · Thuận Buồm.',
    pill: '04 / Bộ ba bình hút lộc',
    description:
      'Tuyển tập bình hút lộc đắp nổi hoa mẫu đơn, Bát Mã truy phong men rạn và Thuận Buồm đỏ lửa lò. Minh bạch hóa nhật ký sản xuất từ ngày tạo hình, sửa mộc đến ngày kiểm định thành phẩm.',
    deliverables: ['Men Rạn & Đỏ Lửa Lò', 'Đắp nổi Thủ công', 'Hồ sơ Xưởng Bát Tràng'],
    discipline: 'Bình, lọ và đồ trang trí',
    cardImage: '/cards/card-04.webp',
    fallbackAlt: 'Bộ ba bình hút lộc — vCraft Bát Tràng',
  },
  {
    id: 'do-tho-men-ran-co',
    index: '05',
    category: 'ĐỒ THỜ BẰNG GỐM / LÔ #BT-05',
    title: 'Đồ thờ men rạn cổ',
    subtitle: 'Liên hoa đắp nổi truyền thống.',
    pill: '05 / Đồ thờ men rạn cổ',
    description:
      'Bộ đồ thờ gia tiên đồng bộ gồm đôi lộc bình, bát hương, ống hương, chân nến và kỷ chén men rạn cổ đắp nổi hoa sen. Đặt chế tác theo bộ qua luồng báo giá trực tiếp với hộ nghệ nhân.',
    deliverables: ['Đơn vị: Bộ đồ thờ', 'Men Rạn Cổ', 'Cam kết Hạn giao'],
    discipline: 'Đồ thờ bằng gốm',
    cardImage: '/cards/card-05.webp',
    fallbackAlt: 'Bộ đồ thờ men rạn cổ — vCraft Bát Tràng',
  },
  {
    id: 'tra-cu-men-ngoc',
    index: '06',
    category: 'ẤM, CHÉN VÀ CỐC / LÔ #BT-06',
    title: 'Trà cụ men ngọc',
    subtitle: 'Men ngọc rạn cổ viền khắc.',
    pill: '06 / Trà cụ men ngọc',
    description:
      'Bộ ấm chén trà đạo men ngọc (Celadon) kết hợp đai gốm khắc chữ thủ công, giữ nhiệt ấm trà bền lâu. Hỗ trợ đặt sản xuất số lượng lớn kèm in/khắc dấu hiệu riêng qua luồng QuoteRequest.',
    deliverables: ['Men Ngọc Celadon', 'Đơn vị: Bộ ấm chén', 'Truy xuất Nguồn gốc'],
    discipline: 'Ấm, chén và cốc',
    cardImage: '/cards/card-06.webp',
    fallbackAlt: 'Bộ trà cụ men ngọc — vCraft Bát Tràng',
  },
];

export const CAPABILITIES: readonly CapabilityItem[] = [
  {
    discipline: 'Bát, đĩa và khay',
    name: 'HỒ SƠ XƯỞNG & DANH MỤC',
    detail: 'Quản lý 5 nhóm gốm, chứng nhận & chuyện nghề',
  },
  {
    discipline: 'Bình, lọ và đồ trang trí',
    name: 'NHẬT KÝ LÔ & TRUY XUẤT QR',
    detail: 'Mốc công đoạn minh chứng & mã QR công khai',
  },
  {
    discipline: 'Ấm, chén và cốc',
    name: 'ĐẤU THẦU BÁO GIÁ 6 BƯỚC',
    detail: 'Nháp → Gửi hộ → Chào giá → Chốt → Sản xuất → Giao',
  },
  {
    discipline: 'Đồ thờ bằng gốm',
    name: 'GIAO DỊCH ACID & IDEMPOTENCY',
    detail: 'Khóa phiên bản PostgreSQL & chống IDOR chuẩn SEC-06',
  },
  {
    discipline: 'Chậu gốm & Tham quan',
    name: 'BẢN ĐỒ SỐ BÁT TRÀNG',
    detail: 'Tọa độ xưởng & trạng thái mở cửa đón khách',
  },
];

export const DISCIPLINE_OPTIONS: readonly {
  readonly value: CeramicDiscipline;
  readonly modalLabel: string;
}[] = [
  { value: 'Ấm, chén và cốc', modalLabel: 'Ấm, chén và cốc (Bộ / Chiếc)' },
  { value: 'Bát, đĩa và khay', modalLabel: 'Bát, đĩa và khay (Bộ bàn ăn)' },
  { value: 'Bình, lọ và đồ trang trí', modalLabel: 'Bình, lọ và đồ trang trí' },
  { value: 'Đồ thờ bằng gốm', modalLabel: 'Đồ thờ bằng gốm (Bộ đồ thờ)' },
  { value: 'Chậu gốm & Tham quan', modalLabel: 'Chậu gốm & Tham quan xưởng' },
];

export const NAV_COMING_SOON_PAGES = [
  'Giới thiệu',
  'Sản phẩm',
  'Xưởng gốm',
  'Bảng tin',
  'Đặt hàng',
] as const;
