# 📁 Cấu trúc Thư mục Dự án

## Hiện tại (cần tổ chức lại)

```
src/
├── components/
│   ├── Layout.tsx
│   └── Layout.css
├── pages/
│   ├── Bookings.tsx + .css
│   ├── Categories.tsx + .css  
│   ├── Home.tsx + .css
│   ├── Reports.tsx + .css
│   └── Space.tsx + .css
├── App.tsx
├── main.tsx
└── index.css
```

## Đề xuất Cấu trúc Mới (Well-Organized)

```
src/
│
├── 📂 features/                    # Các module tính năng (tách biệt, dễ phát triển)
│   │
│   ├── 📂 home/                   # 🏠 MODULE: Dashboard
│   │   ├── Home.tsx
│   │   ├── Home.module.css
│   │   └── index.ts
│   │
│   ├── 📂 bookings/               # 📅 MODULE: Đặt chỗ
│   │   ├── components/           # Components riêng của module
│   │   │   ├── BookingCard.tsx
│   │   │   └── BookingForm.tsx
│   │   ├── hooks/                # Custom hooks
│   │   │   └── useBookings.ts
│   │   ├── types/                # TypeScript interfaces
│   │   │   └── index.ts
│   │   ├── utils/               # Helper functions
│   │   │   └── bookingHelpers.ts
│   │   ├── Bookings.tsx         # Main component
│   │   ├── Bookings.module.css
│   │   └── index.ts             # Export
│   │
│   ├── 📂 space/                 # 🏢 MODULE: Không gian
│   │   ├── components/
│   │   │   ├── SpaceCard.tsx
│   │   │   └── SpaceForm.tsx
│   │   ├── hooks/
│   │   │   └── useSpaces.ts
│   │   ├── types/
│   │   │   └── index.ts
│   │   ├── utils/
│   │   ├── Space.tsx
│   │   ├── Space.module.css
│   │   └── index.ts
│   │
│   ├── 📂 categories/            # 📋 MODULE: Danh mục
│   │   ├── components/
│   │   │   ├── staff/           # Sub-module Nhân viên
│   │   │   │   ├── StaffList.tsx
│   │   │   │   └── StaffForm.tsx
│   │   │   ├── services/        # Sub-module Dịch vụ
│   │   │   │   ├── ServicesList.tsx
│   │   │   │   └── ServiceForm.tsx
│   │   │   └── customers/       # Sub-module Khách hàng
│   │   │       ├── CustomersList.tsx
│   │   │       └── CustomerForm.tsx
│   │   ├── Categories.tsx
│   │   ├── Categories.module.css
│   │   └── index.ts
│   │
│   └── 📂 reports/              # 📊 MODULE: Báo cáo
│       ├── components/
│       │   ├── ReportChart.tsx
│       │   └── ExportButton.tsx
│       ├── utils/
│       │   └── exportHelpers.ts
│       ├── Reports.tsx
│       ├── Reports.module.css
│       └── index.ts
│
├── 📂 shared/                     # Code dùng chung
│   ├── components/               # Components chung
│   │   ├── Layout/
│   │   │   ├── Layout.tsx
│   │   │   ├── Layout.css
│   │   │   └── index.ts
│   │   ├── Button/
│   │   │   ├── Button.tsx
│   │   │   └── Button.module.css
│   │   └── Modal/
│   │       ├── Modal.tsx
│   │       └── Modal.module.css
│   ├── hooks/                   # Hooks dùng chung
│   │   └── useLocalStorage.ts
│   ├── utils/                   # Utilities chung
│   │   ├── dateHelpers.ts
│   │   ├── currencyHelpers.ts
│   │   └── validationHelpers.ts
│   ├── types/                   # Global types
│   │   └── index.ts
│   └── constants/              # Constants
│       └── index.ts
│
├── 📂 pages/                     # Routes (links các modules)
│   ├── HomePage.tsx            # Route → features/home
│   ├── BookingsPage.tsx        # Route → features/bookings
│   ├── SpacePage.tsx           # Route → features/space
│   ├── CategoriesPage.tsx      # Route → features/categories
│   └── ReportsPage.tsx         # Route → features/reports
│
├── 📂 config/                    # Configuration
│   ├── router.ts               # Routes config
│   └── api.ts                  # API config
│
├── 📂 types/                     # Global TypeScript types
│   └── index.ts
│
├── App.tsx                       # Main app với routing
├── main.tsx                      # Entry point
└── index.css                     # Global styles
```

## 🎯 Lợi ích của Cấu trúc Mới

### 1. **Modular & Scalable**
- Mỗi module độc lập, dễ phát triển riêng
- Có thể assign từng module cho từng developer

### 2. **Easy to Navigate** 
- Tìm file nhanh chóng
- Biết ngay file thuộc module nào

### 3. **Easy to Maintain**
- Sửa 1 module không ảnh hưởng module khác
- Code organization rõ ràng

### 4. **Professional Structure**
- Theo best practices của React
- Dễ upgrade, refactor

## 📝 Các bước thực hiện

1. ✅ Tạo folder structure mới
2. ⏳ Di chuyển files vào đúng vị trí
3. ⏳ Update import paths
4. ⏳ Test để đảm bảo app vẫn hoạt động
5. ⏳ Tổ chức lại CSS (CSS Modules)

## 🚀 Tiếp theo

Bạn muốn tôi:
1. Giữ nguyên structure hiện tại (đơn giản)
2. Hoặc tạo structure mới (chuyên nghiệp, dễ mở rộng)

Với structure mới, bạn sẽ dễ dàng phát triển từng module một cách độc lập!

