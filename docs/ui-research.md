# Nghiên cứu UI/UX cho IDEA MARKETPLACE

Ngày xem: **17/12/2026** (giờ VN). Phạm vi: đọc `BUILD_PLAN.md`, `PROGRESS.md`, xem `screenshots/home-desktop.png` và `screenshots/explore-desktop.png`, khảo sát website thật bằng tìm kiếm + đọc nội dung trang (text fetch, không phải trình duyệt trực quan — bố cục pixel/sticky không kiểm chứng trực tiếp được ghi nhãn ANALYSIS).

Định vị phải giữ khi áp dụng mọi pattern: đây là **nền tảng tài chính bảo mật cho tài sản ý tưởng/IP** (đấu giá kín FHE + escrow + thanh toán theo lớp), không phải sàn nội dung thuần. Mọi pattern vay mượn phải phục vụ niềm tin giao dịch và tính bảo mật, không biến trang thành sàn deal ồn ào.

---

## 1. Hiện trạng (từ 2 ảnh chụp)

**Điểm mạnh giữ nguyên:**
- Hero Home rõ: tiêu đề lớn "The Global Exchange of Human Ideas", phụ đề nêu cơ chế (mã hoá, đấu giá kín FHE, phí ~$0.10), 2 CTA phân cấp (Explore ideas đặc, Submit an idea viền).
- Card nhất quán: danh mục + badge DEMO, hook 2–3 dòng, Quality/Seller/deals, Preview/Reserve. Nhãn DEMO trung thực — giữ.
- Khối "15 categories" dạng chip + 3 bước Protect → Reveal in layers → Sealed-bid FHE auction giải thích cơ chế gọn.
- Explore: tiêu đề + dòng trạng thái nguồn dữ liệu ("Live listings from IdeaRegistry on BSC testnet (6 ideas)") — minh bạch hiếm có, giữ và phát huy.

**Khoảng trống so với sàn thật:**
1. Card Explore nghèo hơn card Home: chỉ còn Seller rút gọn + L1/L2 tBNB + Active; mất Quality, Reserve, số deal, thời gian còn lại của đấu giá. Hai nơi cùng một listing mà hai bộ thông tin khác nhau → người mua không so sánh được.
2. Explore chưa có: ô tìm kiếm, sắp xếp, lọc theo giá/trạng thái/điểm chất lượng, số kết quả theo từng danh mục, chip lọc đang chọn có nút xoá, trạng thái rỗng có gợi ý. 15 chip danh mục chiếm 3 hàng, đẩy sản phẩm xuống.
3. Card chưa có yếu tố thị giác phân biệt (ảnh bìa/icon danh mục/màu), chưa có CTA rõ trên card, chưa có tín hiệu khan hiếm/thời hạn (auction ends in…), chưa có trust badge (hash cam kết, escrow, FHE).
4. Giá hiển thị lẫn đơn vị: Home dùng USD (Preview $5, Reserve $1000), Explore dùng tBNB (0.001/0.01). Người xem demo không quy đổi được → cần hiển thị song song hoặc chọn một đơn vị chính + chú thích testnet.
5. Chưa có thanh công cụ dính (sticky) khi cuộn danh sách dài, chưa có so sánh (compare), chưa có mục "cấu hình" tương đương chọn gói Level 1/2/3 ngay trên card/detail dạng selector trực quan.

---

## 2. Nguồn đã xem (URL + ngày)

| Nguồn | URL | Ngày xem | Ghi chú truy cập |
|---|---|---|---|
| Gumroad Discover (qua bài hướng dẫn + Help Center chính thức) | https://www.easytechtuts.shop/tutorials/gumroad/how-to-buy-an-ebook-on-gumroad-easily-2026 ; https://gumroad.com/help/article/79-gumroad-discover | 17/12/2026 | Trang Discover render client-side, đọc qua mô tả có ảnh chụp + tài liệu chính thức về category/tags/rating |
| Product Hunt (trang chủ) | https://www.producthunt.com/ | 17/12/2026 | Đọc trực tiếp danh sách Top Products Launching Today/Yesterday/Last Week |
| AppSumo (browse deals) | https://appsumo.com/browse/?agency=white-label | 17/12/2026 | Đọc trực tiếp card deal: giá lifetime, giá gốc gạch, đếm ngược |
| Newegg (danh mục laptop, bộ lọc) | https://www.newegg.com/p/pl?N=100+4089+100020039& | 17/12/2026 | Đọc trực tiếp cây facet lọc |
| GearVN (danh mục + chi tiết laptop) | https://gearvn.com/collections/laptop-van-phong ; https://gearvn.com/products/laptop-acer-swift-go-14-ai-sfg14-75-5264 | 17/12/2026 | Đọc trực tiếp 112 kết quả, card giá/khuyến mãi, trang chi tiết thông số |
| Patent Monetize (sàn IP/bằng sáng chế) | https://www.patentmonetize.com/patent-selling | 17/12/2026 | Đọc trực tiếp hero, trust stats, quy trình, FAQ bảo mật |
| Tổng quan sàn patent/IP | https://greyb.com/blog/marketplaces-buy-sell-patents/ ; https://www.ipiry.com/guides/ip-marketplace | 17/12/2026 | Nguồn thứ cấp về lọc theo công nghệ/quốc gia/điều khoản, listing cần gì |

Hacom/Phong Vũ: tìm kiếm chỉ trả bài mạng xã hội, không mở được trang danh mục trực tiếp trong lượt này → không dùng làm căn cứ; GearVN + Newegg đủ đại diện nhóm bán máy tính.

---

## 3. Pattern quan sát được theo từng nguồn

### 3.1 Gumroad Discover — sàn sản phẩm số của creator
- **Bố cục khám phá:** thanh tìm kiếm trên cùng, tab danh mục ngang, cột lọc trái (tags, price, rating), lưới card phải. Ba kiểu sắp xếp: Trending / Best Sellers / Hot & New.
- **Card:** ảnh bìa thumbnail là yếu tố quyết định click, tiêu đề, tên creator, sao + số rating, giá hiện ngay trên card — so sánh không cần mở từng listing.
- **Điều kiện lên sàn tạo niềm tin:** sản phẩm chỉ vào Discover khi đã có ít nhất 1 sale thật, có category, bật rating; seller phải qua risk review. Tức là sàn tự lọc rác bằng ngưỡng giao dịch thật.
- **Trang sản phẩm/checkout:** giá cố định hoặc pay-what-you-want có sàn tối thiểu, mã giảm giá, quà tặng/tip, "More from this creator", "Customers who bought this also bought".
- Bài học: **rating + số lượng rating đi cùng nhau** (không hiện sao trơ trọi), giá luôn ở mặt tiền card, ảnh bìa là "hook thị giác" tương đương hook chữ của ý tưởng.

### 3.2 Product Hunt — bảng xếp hạng ra mắt theo ngày
- **Danh sách xếp hạng đánh số** (1, 2, 3…) theo Today / Yesterday / Last Week / Last Month; mỗi dòng: icon vuông nhỏ, tên sản phẩm đậm + tagline một dòng duy nhất, nhãn "Promoted" tách bạch khỏi organic.
- **Tagline bị giới hạn độ dài** (chuẩn 60 ký tự, cụ thể, không khoa trương) — ép người đăng nói rõ sản phẩm làm gì trong một hơi.
- **Ẩn upvote 4 giờ đầu** để mọi sản phẩm có cơ hội được nhìn trước khi hiệu ứng đám đông khóa thứ hạng; featuring là quyết định biên tập (useful/novel/high craft/creative), không thuần thuật toán.
- Bài học: **một dòng hook chuẩn hoá + xếp hạng theo thời gian** (New today / Ending soon) tạo nhịp khám phá; ẩn số liệu gây bầy đàn trong giai đoạn đầu là ý tưởng rất hợp đấu giá kín (không hiện bid, chỉ hiện số người tham gia).

### 3.3 AppSumo — sàn deal phần mềm lifetime
- **Card deal:** ảnh 16:9, tên, mô tả một dòng, giá bán đậm kèm đơn vị "/lifetime", giá gốc gạch ngang, nhãn khẩn cấp "Deal ends in 2 days" / "Price increases in 12 hours" / "10% off · Ends Dec 18" / "Sold out".
- **Giá trị neo (anchor):** luôn có giá trị gốc để người mua tự tính "hời bao nhiêu"; tier giá theo gói (License Tier 1/2) với giới hạn rõ (số site/user/credit) và chính sách hoàn 60 ngày làm trust badge trung tâm.
- Bài học: **đếm ngược + trạng thái sắp hết** là pattern chuyển đổi mạnh nhất của sàn deal; nhưng neo giá gốc chỉ dùng khi có căn cứ thật (xem mục 5 — không sao chép phần thổi giá).

### 3.4 Newegg — sàn máy tính/thiết bị, facet lọc sâu
- **Sidebar lọc đa tầng:** toggle nhanh (In Stock, Ships from U.S.), Brands, Price (khoảng preset + nhập từ–đến), Screen Size, Style, Type, Usage, CPU Type phân cấp cha–con, RAM/SSD/GPU/OS… Mỗi nhóm thu gọn/mở rộng, "Show More".
- **Chip lọc đang chọn** ở đầu danh sách ("Selected filters: $3500–$4000") xoá từng cái được; thanh công cụ: Search Within, Sort By (Featured/Best Selling), View (số item/trang), Quick View, checkbox **Compare** trên từng card.
- **Card:** thông số cốt lõi dạng bullet (CPU/RAM/SSD), giá bán + giá gốc + "Save: $X (Y%)", Free Shipping, "Sold by <seller>" — người bán là một trường thông tin chính thức, phân biệt bán bởi sàn hay bên thứ ba.
- Bài học: **lọc theo thuộc tính cấu trúc được** (không chỉ danh mục), so sánh là tính năng hạng nhất khi sản phẩm khác nhau ở thông số, và "Sold by" + tình trạng kho là trust signal.

### 3.5 GearVN — bán lẻ máy tính Việt Nam
- **Trang danh mục:** "Tìm thấy 112 kết quả", card gồm tên máy kèm cấu hình rút gọn ngay trong tên (CPU/RAM/SSD/màn), hàng icon thông số (GPU, inch, CPU, SSD, tấm nền), giá gốc gạch + % giảm + giá bán đậm, dòng quà tặng "Tặng Túi chống sốc +3" (số ưu đãi cộng thêm), "Mua kèm giá ưu đãi".
- **Trang chi tiết:** bảng thông số kỹ thuật đầy đủ theo hàng (CPU/RAM/ổ cứng/GPU/màn/cổng/pin/trọng lượng…), mô tả dài theo đoạn có ảnh, khối trust: bảo hành chính hãng 24 tháng, đổi mới 7 ngày, Windows bản quyền, miễn phí giao hàng, hotline tư vấn/kỹ thuật/khiếu nại tách riêng, tình trạng còn hàng.
- **Nội dung tư vấn so sánh** (blog): bảng so sánh các mã cùng tầm giá theo tiêu chí, kết luận "hợp với ai", giá ghi ngày đọc — biến so sánh thành nội dung giúp quyết định.
- Bài học: **thông số rút gọn trên card + bảng đầy đủ ở detail**, quà/ưu đãi cộng dồn hiển thị dạng "+N", trust badge cụ thể đo được (tháng bảo hành, ngày đổi trả) thay vì khẩu hiệu.

### 3.6 Patent Monetize + sàn IP — gần nhất với IDEA MARKETPLACE
- **Hero hai phía:** "Bring your patent to the right buyers", liệt kê đối tượng bán (inventors/startups/universities/businesses), CTA đăng miễn phí, 3 gạch đầu dòng giá trị.
- **Trust stats định lượng:** 20 năm kinh nghiệm, 1.800+ khách, 50+ chuyên gia, 150+ quốc gia — số cụ thể thay tính từ.
- **Quy trình đánh số 2 lớp:** 7 bước dịch vụ (review → mapping → buyer identification → valuation → materials → outreach → negotiation) và 6 bước tự phục vụ (tạo tài khoản → submit listing → định điều khoản → trình bày → đánh giá quan tâm → chốt). Người dùng luôn biết mình đang ở bước nào.
- **Tiết lộ theo giai đoạn (staged disclosure):** listing công khai chỉ thông tin an toàn; know-how nhạy cảm chia sẻ sau qua thỏa thuận bảo mật — FAQ trả lời thẳng "Will all my technical information be public?" và "Does listing guarantee a sale?" (không hứa láo).
- **Listing IP cần gì để được đánh giá:** quyền sở hữu + thẩm quyền bán, trạng thái hiệu lực, phạm vi bảo hộ, ứng dụng thương mại, bằng chứng (prototype/test), phạm vi bán + licence hiện có. Sàn IP khác (IP Marketplace Đan Mạch) lọc theo **danh mục công nghệ × quốc gia hiệu lực × điều khoản hợp tác** (bán đứt/royalty, licence độc quyền/không độc quyền).
- Bài học: đây là khuôn gần nhất — **điều khoản quyền (rights scope) là thuộc tính lọc hạng nhất**, tiết lộ theo lớp là tính năng phải giải thích như một quy trình có bước, FAQ trung thực là trust badge.

---

## 4. Áp dụng cụ thể cho IDEA MARKETPLACE

### 4.1 Hero (Home)
- Giữ tiêu đề + 2 CTA hiện tại; bổ sung hàng **trust stats định lượng thật** dưới CTA (kiểu Patent Monetize): số listing live, số bid kín đã đặt, phí nền tảng 5%, "BSC testnet · 0 USD tiền thật" — chỉ số nào kiểm chứng được từ contract mới hiện, không bịa.
- Thêm **ô tìm kiếm lớn trong hero** (kiểu Gumroad) với gợi ý danh mục bên dưới: người mua đến với nhu cầu cụ thể, không chỉ lướt. Placeholder ví dụ: "Search sealed ideas — e.g. AI game, cold-chain, payroll…".
- Dải **"Ending soon"** (đấu giá sắp đóng, đếm ngược kiểu AppSumo) và **"New today"** (kiểu Product Hunt) ngay dưới hero trước lưới demo: tạo nhịp sống cho sàn, phục vụ demo 3 phút.
- Khối 3 bước hiện tại nâng thành **quy trình đánh số có trạng thái** cho cả hai phía (Seller: Encrypt → List → Auction; Buyer: Unlock L1 → Preview L2 → Sealed bid) — người xem pitch hiểu luồng trong 10 giây.

### 4.2 Card ý tưởng (chuẩn hoá một anatomy dùng mọi nơi)
Thứ tự cố định, giống nhau ở Home/Explore/Auctions:
1. **Hàng trên:** chip danh mục (màu/icon riêng từng danh mục thay ảnh bìa — ý tưởng không có ảnh thật, dùng dải màu + icon + hoạ tiết "sealed" nhất quán) + badge trạng thái: `DEMO` / `LIVE` / `AUCTION ENDING 2h` / `SOLD`.
2. **Hook** tối đa ~90 ký tự, 2 dòng (chuẩn tagline Product Hunt): là thứ duy nhất bán hàng ở Level 0, phải viết như tiêu đề sản phẩm.
3. **Hàng thông số rút gọn** (kiểu GearVN/Newegg): Quality 92/100 · Seller demo-creator (uy tín ★/deals) · Ngày đăng · Số bid (không hiện giá bid).
4. **Hàng giá 3 lớp** dạng mini-tier: `L1 $0.10 · L2 $5 · Reserve $1,000` — giá ở mặt tiền như Gumroad; đơn vị chính USD, tBNB testnet là chú thích phụ nhỏ, thống nhất mọi trang.
5. **Trust line:** icon khoá "Hash committed onchain" / "Escrow protected" / "FHE sealed bids" — chỉ hiện badge nào đúng với listing đó.
6. **CTA trên card:** nút phụ "View idea" + checkbox/icon **Compare** góc card (kiểu Newegg); toàn card bấm được, hover nâng nhẹ.
- Không hiện: nội dung vượt Level 0, giá bid hiện tại, danh tính thật người bán.

### 4.3 Explore: filter sidebar + thanh công cụ
- **Sidebar trái (desktop), drawer trượt (mobile)** thay 3 hàng chip hiện tại; chip danh mục chỉ còn ở Home. Nhóm lọc theo thứ tự quyết định mua:
  - Search (trong kết quả) + từ khoá hook/danh mục/seller.
  - Category (15 danh mục, checkbox đa chọn, kèm số lượng từng mục).
  - Deal type: Fixed price / Sealed auction / Open to offers (tương đương điều khoản IP).
  - Rights scope: Full rights / Licence / Co-build (khi dữ liệu có; MVP để sẵn UI disabled có nhãn Phase 2 nếu chưa có field).
  - Price: khoảng Reserve preset (<$100, $100–1k, $1k–10k, >$10k) + nhập từ–đến; giá L2 tối đa.
  - Quality score: ≥90 / ≥80 / ≥70 (tương đương rating filter Gumroad).
  - Seller reputation: deals ≥1, verified.
  - Status: Active / Auction ending <24h / Sold; toggle "Hide DEMO".
- **Thanh công cụ dính (sticky toolbar)** trên lưới: "Tìm thấy N ý tưởng" (kiểu GearVN), Sort By (Newest / Ending soon / Quality / Reserve thấp→cao / Most bids), chip lọc đang chọn xoá từng cái + "Clear all".
- **Trạng thái rỗng:** nêu rõ bộ lọc nào gây rỗng + nút xoá lọc + gợi ý 3 listing gần nhất — không để trang trắng.
- **So sánh:** chọn tối đa 3 card → thanh compare dính đáy màn hình → bảng so sánh ngang (hook, category, quality, seller deals, L1/L2/Reserve, deal type, thời gian còn lại, trust badges) kiểu bảng GearVN/Newegg; highlight ô tốt nhất từng hàng (quality cao nhất, reserve thấp nhất) nhưng không tuyên bố "ý tưởng tốt nhất" tuyệt đối.

### 4.4 Trang chi tiết ý tưởng (Idea Detail)
Bố cục 2 cột desktop: trái nội dung, phải **panel mua dính (sticky buy panel)** kiểu trang sản phẩm sàn máy tính/AppSumo:
- **Cột trái:** breadcrumb danh mục, hook lớn, hàng meta (seller giả danh + uy tín + deals, ngày đăng, hash cam kết rút gọn bấm xem BscScan/Sourcify), khối "What you get at each level" dạng bảng so sánh 3 cột Level 1/2/3 (tương đương bảng cấu hình/tier): mỗi cột liệt kê đúng thứ mở khoá, thứ **không** mở khoá ghi rõ; phần nội dung đã mở hiển thị theo cấu trúc thực trạng–hệ quả–nguyên nhân–giải pháp–tầm nhìn; phần chưa mở hiện dạng **blurred/redacted block** có khoá + giá mở — biến bảo mật thành hình ảnh bán hàng thay vì khoảng trống.
  - Khối "Rights & terms" (kiểu sàn IP): phạm vi quyền khi chốt Level 3, licence hay chuyển giao, điều khoản escrow, phí 5% tách thế nào — ví dụ số tiền cụ thể (deal $1,000 → seller $950 / platform $50).
  - FAQ trung thực kiểu Patent Monetize: "Does listing guarantee a sale?", "Can the seller sell the same idea twice?", "What if I lose the auction?" (hoàn collateral), giới hạn pháp lý IP ghi thẳng.
  - "More from this seller" + "Similar sealed ideas" (kiểu Gumroad) ở cuối.
- **Panel phải dính:** **selector cấu hình = chọn Level** (radio-card L1/L2/L3, mỗi lựa chọn hiện giá + 1 dòng quyền lợi, lựa chọn đang có quyền thì đánh dấu Owned/disabled), giá tổng cập nhật theo lựa chọn, CTA chính đổi theo ngữ cảnh (Unlock Level 1 / Unlock preview / Place sealed bid), đếm ngược đấu giá + số bid + reserve, trust badges xếp dọc (Escrow · FHE sealed · Hash onchain · Refund if you lose), dòng phí/gas minh bạch trước khi ký ví.
- **Mobile:** panel mua thu thành **thanh CTA dính đáy** (giá + nút hành động), bấm mở sheet chọn Level — pattern chuẩn sàn thương mại (ANALYSIS, không kiểm chứng trực quan trong lượt này nhưng là chuẩn ngành).
- Trạng thái giao dịch (đang ký ví/pending/success/lỗi) hiện ngay trong panel, không đẩy người dùng đi nơi khác.

### 4.5 Giá, khuyến mãi, khẩn cấp — dùng có kỷ luật
- Đếm ngược chỉ cho đấu giá có endTime thật onchain; "Ending soon" khi <24h, đổi màu khi <1h.
- Không neo giá gốc gạch ngang nếu không có giá cũ thật; thay bằng neo giá trị thật: "Preview $5 to evaluate a $1,000 reserve" — tỉ lệ chi phí thẩm định là câu chuyện giá trị của sản phẩm.
- Ưu đãi cộng dồn kiểu GearVN "+3" áp dụng dạng: badge "L1 free for first unlock" chỉ khi chương trình có thật và ghi điều kiện.

### 4.6 Trust badge — bộ badge chuẩn
Chỉ 5 badge, mỗi badge bấm ra giải thích 1–2 câu + bằng chứng:
`🔒 Document encrypted client-side` · `⛓ Hash committed onchain` (link tx) · `🛡 Escrow protected` · `🤫 FHE sealed bids — losing bids never revealed` · `↩ Collateral refunded if you lose`. Badge DEMO/LIVE/Testnet luôn hiện, không giấu.

### 4.7 Ưu tiên triển khai cho hackathon
- **P0 (phục vụ demo + giám khảo):** chuẩn hoá card một anatomy + giá USD thống nhất; Explore có search + sort + sidebar lọc (category/deal type/price/quality/status) + đếm kết quả + chip xoá lọc; detail có sticky buy panel + selector Level + redacted block + trust badges + FAQ; dải Ending soon/New today ở Home; trust stats thật dưới hero.
- **P1:** compare 3 ý tưởng, "More from seller/Similar", blurred preview animation, mobile bottom CTA sheet.
- **P2/Phase 2:** rights-scope filter đầy đủ, rating/review sau deal, saved/watchlist, thông báo đấu giá sắp đóng.

---

## 5. Điều KHÔNG sao chép

1. **Không thổi neo giá kiểu AppSumo/GearVN** (giá gốc $1,428 bán $59, giảm −96%): ý tưởng không có giá thị trường tham chiếu; neo giả phá vỡ định vị tài chính bảo mật và niềm tin giám khảo. Chỉ hiện giá thật người bán cài.
2. **Không đếm ngược/khan hiếm giả:** không "chỉ còn 2 suất", không reset timer; mọi khẩn cấp phải từ endTime/trạng thái onchain.
3. **Không bảng xếp hạng upvote công khai cho ý tưởng** kiểu Product Hunt: vote rẻ tiền, dễ thao túng, và làm lộ tín hiệu giá trị trước đấu giá kín — ngược nguyên tắc FHE. Thay bằng quality score có phương pháp + số bid ẩn danh.
4. **Không hiện rating sao khi chưa có giao dịch thật** và không hiện số bán không kiểm chứng (Gumroad giấu sales count có lý do); 0 deals thì ghi 0 deals như hiện tại.
5. **Không ảnh bìa clickbait/stock** thay nội dung: ý tưởng bị niêm phong, ảnh trang trí gây hiểu nhầm là nội dung thật; dùng hệ màu/icon danh mục trung thực.
6. **Không facet lọc thừa kiểu Newegg** (20+ nhóm thông số): sàn ý tưởng lọc theo quyết định mua (danh mục, điều khoản, giá, chất lượng, trạng thái), thêm nhóm chỉ khi dữ liệu thật đủ dày.
7. **Không pop-up khuyến mãi/chat bán hàng/hotline chèo kéo** kiểu bán lẻ: đối tượng là người mua IP và giám khảo hackathon; hỗ trợ qua FAQ/docs minh bạch.
8. **Không hứa chuyển giao IP toàn cầu tự động** trong copy mua hàng: ghi đúng phạm vi quyền + giới hạn pháp lý như BUILD_PLAN đã chốt.
9. **Không sao chép nhận diện/thương hiệu** của bất kỳ sàn nào (màu, logo, tên gọi tính năng độc quyền); chỉ vay pattern bố cục/hành vi phổ quát.

---

## 6. Tóm tắt một dòng cho mỗi quyết định

Hero bán cơ chế + tìm kiếm + số thật → Card là bảng thông số rút gọn có giá 3 lớp và trust line → Explore là Newegg thu nhỏ (sidebar facet + sticky toolbar + compare) → Detail là trang sản phẩm máy tính (nội dung trái, panel mua dính phải, selector Level như chọn cấu hình) → Niềm tin đến từ badge có bằng chứng onchain và FAQ trung thực kiểu sàn IP, không từ khuyến mãi ồn ào.
