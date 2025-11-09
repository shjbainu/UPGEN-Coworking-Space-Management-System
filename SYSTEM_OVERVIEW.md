# 📋 Tổng quan Hệ thống UPGEN - Coworking Space Management

## 🎯 Tổng quan

Hệ thống quản lý coworking space được xây dựng với:
- **Frontend**: React 18 + TypeScript + Vite
- **Backend/Database**: Supabase (PostgreSQL)
- **UI Libraries**: Recharts, Lucide React
- **Export**: XLSX

## 🗄️ Cấu trúc Database (Supabase)

### 1. **Quản lý Không gian (Space Management)**

#### `loại không gian` (Space Types)
- `space_type_id` (PK) - Mã loại không gian
- `space_type_code` - Ký hiệu
- `space_name` - Tên loại không gian
- `capacity` - Sức chứa (số người)
- `unit_price_hourly` - Giá theo giờ
- `unit` - Đơn vị tính

#### `không gian` (Spaces)
- `space_id` (PK) - Mã không gian
- `space_name` - Tên không gian
- `space_type_id` (FK) - Loại không gian
- `space_status_id` (FK) - Trạng thái

#### `trạng thái không gian` (Space Status)
- `space_status_id` (PK)
- `space_status_name` - Tên trạng thái (VD: "Trống", "Đang sử dụng", "Bảo trì")

### 2. **Quản lý Đặt chỗ (Booking Management)**

#### `đặt chỗ` (Bookings)
- `booking_id` (PK) - Mã đặt chỗ
- `customer_id` (FK) - Mã khách hàng
- `checkin` - Thời gian check-in (timestamptz)
- `checkout` - Thời gian check-out (timestamptz)
- `booking_status` - Trạng thái đặt chỗ
  - "Đang sử dụng"
  - "Đã xác nhận"
  - "Đã hủy"
  - "Đã hoàn thành"
  - "Không đến"
- `actual_checkin_time` - Thời gian check-in thực tế
- `actual_checkout_time` - Thời gian check-out thực tế

#### `chi tiết đặt chỗ` (Booking Details)
- `booking_id` (FK) - Mã đặt chỗ
- `space_id` (FK) - Mã không gian
- (Có thể có các trường khác như số lượng, giá...)

### 3. **Quản lý Khách hàng (Customer Management)**

#### `Khách hàng` (Customers)
- `customer_id` (PK) - Mã khách hàng
- `name` - Tên khách hàng
- `phone` - Số điện thoại
- `email` - Email
- `customer_source_id` (FK) - Nguồn khách hàng

#### `nguồn khách` (Customer Sources)
- `customer_source_id` (PK)
- `customer_source_name` - Tên nguồn (VD: "Facebook", "Website", "Giới thiệu")

### 4. **Quản lý Nhân viên (Staff Management)**

#### `Nhân viên` (Employees)
- `employee_id` (PK) - Mã nhân viên
- `name` - Tên nhân viên
- `email` - Email
- `phone_number` - Số điện thoại
- `identity_card` - CMND/CCCD
- `position_id` (FK) - Chức vụ

#### `Chức vụ` (Positions)
- `position_id` (PK)
- `position_name` - Tên chức vụ (VD: "Quản lý", "Nhân viên", "Bảo vệ")

### 5. **Quản lý Dịch vụ (Service Management)**

#### `dịch vụ` (Services)
- `service_id` (PK) - Mã dịch vụ
- `service_name` - Tên dịch vụ
- `unit` - Đơn vị tính
- `unit_price` - Giá đơn vị
- `service_status_id` (FK) - Trạng thái dịch vụ

#### `trạng thái dịch vụ` (Service Status)
- `service_status_id` (PK)
- `service_status_name` - Tên trạng thái

#### `booking dịch vụ` (Booking Services)
- `booking_id` (FK) - Mã đặt chỗ
- `service_id` (FK) - Mã dịch vụ
- (Có thể có quantity, price...)

#### `chi tiết booking dịch vụ` (Booking Service Details)
- Chi tiết dịch vụ trong đặt chỗ
- Có thể có: `quantity`, `unit_price`, `total_price`

### 6. **Quản lý Hóa đơn (Invoice Management)**

#### `hóa đơn` (Invoices)
- `invoice_id` (PK) - Mã hóa đơn
- `booking_id` (FK) - Mã đặt chỗ
- `total` - Tổng tiền
- `create_date` - Ngày tạo (timestamptz hoặc DATE)
- `payment_method` - Phương thức thanh toán
- (Có thể có các trường khác)

## 📁 Cấu trúc Code (Feature-based)

```
src/
├── features/
│   ├── home/              # Dashboard
│   ├── bookings/          # Quản lý đặt chỗ
│   ├── space/             # Quản lý không gian
│   ├── categories/        # Danh mục (Nhân viên, Khách hàng)
│   ├── services/          # Quản lý dịch vụ
│   └── reports/           # Báo cáo
├── shared/
│   ├── components/        # Layout, Toast
│   ├── types/             # Global types
│   └── utils/             # Utilities
└── config/
    └── supabaseClient.ts  # Supabase configuration
```

## 🔄 Quan hệ giữa các bảng

```
Khách hàng (1) ──< (N) đặt chỗ (1) ──< (N) chi tiết đặt chỗ (N) >── (1) không gian
                                                                    │
                                                                    └── (1) loại không gian

đặt chỗ (1) ──< (N) booking dịch vụ (N) >── (1) dịch vụ

đặt chỗ (1) ──< (1) hóa đơn

không gian (N) >── (1) trạng thái không gian

Nhân viên (N) >── (1) Chức vụ

Khách hàng (N) >── (1) nguồn khách
```

## 🎨 Các Module Chính

### 1. **Dashboard (Home)**
- Doanh thu hôm nay
- Số đặt chỗ hôm nay
- Không gian đang sử dụng
- Biểu đồ doanh thu theo ngày trong tuần
- Tỷ lệ lấp đầy theo loại không gian

### 2. **Quản lý Đặt chỗ (Bookings)**
- Xem danh sách đặt chỗ
- Lọc theo trạng thái, ngày
- Tìm kiếm
- Chi tiết đặt chỗ (không gian, dịch vụ)
- Check-in/Check-out
- Thêm dịch vụ vào đặt chỗ
- Tạo đặt chỗ mới
- Cập nhật trạng thái

### 3. **Quản lý Không gian (Space)**
- Xem các loại không gian
- Thống kê tỷ lệ lấp đầy
- CRUD loại không gian
- Xem chi tiết từng không gian trong loại
- Cập nhật trạng thái không gian

### 4. **Danh mục (Categories)**
- **Nhân viên**: CRUD nhân viên, quản lý chức vụ
- **Khách hàng**: CRUD khách hàng, quản lý nguồn khách

### 5. **Dịch vụ (Services)**
- CRUD dịch vụ
- Quản lý trạng thái dịch vụ

### 6. **Báo cáo (Reports)**
- Báo cáo doanh thu
- Báo cáo chi phí
- Báo cáo lợi nhuận
- Xuất Excel

## 🔑 Các Trạng thái Quan trọng

### Trạng thái Đặt chỗ:
- "Đang sử dụng" - Đang được sử dụng
- "Đã xác nhận" - Đã xác nhận nhưng chưa check-in
- "Đã hủy" - Đã hủy
- "Đã hoàn thành" - Đã check-out
- "Không đến" - Không đến (no-show)

### Trạng thái Không gian:
- Được quản lý trong bảng `trạng thái không gian`
- Thường có: "Trống", "Đang sử dụng", "Bảo trì"

## 📝 Lưu ý về Database

1. **Tên bảng**: Sử dụng tiếng Việt có dấu (VD: "đặt chỗ", "không gian")
2. **Timezone**: Sử dụng `Asia/Ho_Chi_Minh` (UTC+7) cho các trường timestamptz
3. **Foreign Keys**: Các quan hệ được quản lý qua Supabase
4. **Case Sensitivity**: Một số truy vấn sử dụng `.ilike` để tìm kiếm không phân biệt hoa thường

## 🚀 Các Chức năng Hiện tại

✅ CRUD đầy đủ cho:
- Loại không gian
- Không gian
- Đặt chỗ
- Khách hàng
- Nhân viên
- Dịch vụ

✅ Quản lý trạng thái:
- Trạng thái đặt chỗ
- Trạng thái không gian
- Trạng thái dịch vụ

✅ Tính năng nâng cao:
- Check-in/Check-out với thời gian thực tế
- Thêm dịch vụ vào đặt chỗ
- Tính toán giá tự động
- Tạo hóa đơn
- Thống kê và báo cáo

## 📌 Sẵn sàng cho Phát triển

Hệ thống đã được tổ chức tốt với:
- Feature-based structure
- TypeScript types
- CSS Modules
- Supabase integration
- Toast notifications
- Responsive design

Bạn có thể dễ dàng thêm các chức năng mới vào từng module mà không ảnh hưởng đến các module khác.

