# IDEA MARKETPLACE — Link demo

> **Synced 31/12/2026:** official live demo https://idea-marketplace-zama.vercel.app (Judge /judge, Evidence /evidence, Replay /replay). HackQuest submitted 29/12/2026, video 2:27 https://youtu.be/hb5Apsq-RhU, prize wallet confirmed 10/10 on 31/12/2026. Historical notes below (17–18/12 tunnel/hosting) are kept for audit only and are superseded.

## Link tạm để Le mở ngay (pinggy, cập nhật 16:57 VN 17/12/2026 — đã có đa ngôn ngữ EN/FR/中文/VI)

**https://nkasu-2606-54c1-1-cd8--582-1e.free.pinggy.net**

- Pinggy là dịch vụ tunnel SSH đã biết (pinggy.io), chỉ dùng `ssh` hệ thống, không tải binary lạ.
- Kiểm chứng: 5 route `/`, `/explore`, `/auctions`, `/submit`, `/idea/1` HTTP 200 ~0,7–1,7s; fetch từ ngoài VM đúng nội dung; kiểm tra lặp lại nhiều lần trong ~7 phút đều 200.
- Giới hạn thật: tunnel free hết hạn 60 phút, watchdog `watchdog-demo.sh` tự gia hạn trước mốc đó và ghi URL mới vào `logs/demo-url.txt` (URL sẽ đổi). Tunnel chết nếu VM/service restart. Đây là link tạm, không phải hosting nộp thi.
- Ai có link đều mở được; chỉ dùng ví phụ testnet, không dùng ví chính.

Khởi động lại khi cần:

```bash
nohup ~/workspace/idea-marketplace/watchdog-demo.sh 3100 > ~/workspace/idea-marketplace/logs/watchdog.out 2>&1 &
cat ~/workspace/idea-marketplace/logs/demo-url.txt
```

## Đã loại bỏ vì không chắc uy tín

- **ship.page / ship.place:** đã thử deploy static ẩn danh thành công về kỹ thuật, nhưng là dịch vụ mới chưa kiểm chứng uy tín theo tiêu chí Le dặn (tránh virus/scam/trojan, chỉ tên miền chính thức uy tín) nên **bỏ, không gửi link đó cho Le**, đã xoá claim token local.
- Serveo: 502/Broken pipe sau ~1 phút qua egress proxy VM.
- localhost.run: mở được nhưng free tier bóp băng thông 17–30s/trang, timeout.
- tunnelmole: lỗi TLS qua proxy. Cloudflare quick tunnel: bị proxy chặn (cloudflared chính thức đã có sẵn từ lượt trước, không dùng nữa).
- Không tải binary lạ, không trang quảng cáo/redirect mờ ám trong lượt này.

## Bản static đóng gói (chắc chắn nhất, không phụ thuộc tunnel)

- [idea-marketplace-local.zip](sandbox://workspace/idea-marketplace/idea-marketplace-local.zip) (6,6 MB): static export Next.js, trang chi tiết id 1–26.
- Chạy local 1 lệnh: giải nén → `python3 -m http.server 8080` trong thư mục → mở http://localhost:8080 (localhost là secure context, nối ví/mã hoá AES dùng được; dữ liệu đọc BSC testnet cần internet).

## Hosting chính thức cho nộp thi (cần Le đăng nhập — phương án chốt)

1. **Vercel** (vercel.com, đăng nhập GitHub phuoclh123): import repo frontend hoặc kéo-thả thư mục static export → link `*.vercel.app` cố định, HTTPS, miễn phí.
2. **GitHub Pages** (github.com): repo public + bật Pages, hoặc Actions deploy static export → `phuoclh123.github.io/<repo>`.
3. **Cloudflare Pages** (cloudflare.com): Direct Upload thư mục static export → `*.pages.dev`.

Cả ba đều tên miền chính thức, uy tín, link cố định không hết hạn. Static export đã sẵn sàng; khi đưa vào repo chính cần thêm `output: "export"` + `generateStaticParams` (bản mẫu trong `.static-build/`).

## Deploy Vercel ổn định — trạng thái 18/12/2026
- Tài khoản Vercel Hobby phuoclh123 đã tạo, dashboard https://vercel.com/phuoclh123
- GitHub connector connected phuoclh123 nhưng create_repository bị 403 "Resource not accessible by integration" — integration không có quyền tạo repo mới. Repo idea-marketplace chưa tồn tại.
- Code đã sẵn sàng push: 67 file, ~1 MB, secret scan sạch (chỉ bytecode/tx hash công khai), loại node_modules/.next/out/logs/screenshots/zip/.env.local/script chứa đường dẫn ví. frontend/.env.production chứa RPC + 3 địa chỉ contract công khai để Vercel build không cần cấu hình env tay.
- Bước còn lại cần browser trên Chrome của Le: tạo repo public github.com/new tên idea-marketplace, hoặc Vercel dashboard Add New Project import; sau khi repo có, push snapshot rồi import vào Vercel với Root Directory = frontend, framework Next.js, gói Hobby.
