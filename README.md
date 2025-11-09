# UPGEN - Coworking Space Management System

Hệ thống quản lý coworking space với đầy đủ các module cần thiết.

## Tính năng chính

### 1. Dashboard (Home)
- Hiển thị tổng quan các chỉ số kinh doanh
- Biểu đồ doanh thu theo ngày
- Xu hướng đặt chỗ
- Tỷ lệ lấp đầy theo loại không gian
- Hoạt động gần đây

### 2. Quản lý Đặt chỗ (Bookings)
- Xem danh sách các đơn đặt chỗ
- Lọc và tìm kiếm đơn đặt
- Thống kê theo trạng thái
- Quản lý trạng thái đơn đặt

### 3. Quản lý Không gian (Space)
- 6 loại không gian: Ghế đơn, Ghế đôi, Ghế nhóm, Phòng họp nhỏ, Phòng họp lớn, Phòng workshop
- Hiển thị thống kê mỗi loại không gian
- Tỷ lệ lấp đầy theo thời gian thực
- Thông tin chi tiết về sức chứa và giá

### 4. Danh mục (Categories)
3 module con:

#### a. Nhân viên
- Quản lý thông tin nhân viên
- Chức vụ và trạng thái

#### b. Dịch vụ
- Danh sách các dịch vụ đi kèm
- Giá cả và đơn vị tính

#### c. Khách hàng
- Thông tin khách hàng
- Lịch sử đặt chỗ và chi tiêu

### 5. Báo cáo (Reports)
- Báo cáo doanh thu, chi phí, lợi nhuận
- So sánh theo kỳ
- Báo cáo theo loại không gian
- Xuất file Excel

## Công nghệ sử dụng

- **React 18** với TypeScript
- **Vite** - Build tool nhanh
- **React Router DOM** - Điều hướng
- **Recharts** - Biểu đồ
- **Lucide React** - Icons
- **XLSX** - Xuất file Excel
- **CSS3** - Styling

## Cài đặt

1. Cài đặt dependencies:
```bash
npm install
```

2. Chạy ứng dụng:
```bash
npm run dev
```

3. Build cho production:
```bash
npm run build
```

## Cấu trúc dự án

```
src/
├── components/
│   ├── Layout.tsx      # Layout chính với sidebar
│   └── Layout.css
├── pages/
│   ├── Home.tsx         # Dashboard
│   ├── Bookings.tsx     # Quản lý đặt chỗ
│   ├── Space.tsx        # Quản lý không gian
│   ├── Categories.tsx   # Danh mục (nhân viên, dịch vụ, khách hàng)
│   ├── Reports.tsx      # Báo cáo
│   └── *.css            # Styles cho từng page
├── App.tsx              # Router chính
├── main.tsx             # Entry point
└── index.css            # Global styles
```

## Tình trạng

Dự án đã hoàn thiện các module cơ bản với:
- ✅ Giao diện đẹp và hiện đại
- ✅ Dữ liệu mẫu để demo
- ✅ Responsive design
- ✅ Hỗ trợ xuất file Excel

Các chức năng CRUD (Create, Read, Update, Delete) đang sẵn sàng để tích hợp với backend.

