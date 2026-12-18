# IDEA MARKETPLACE — Quy trình build chi tiết
## BNB Privacy Hackathon × Zama Track (Season 6) — hạn nộp 06:59 sáng 16/01/2027 giờ VN

Tagline: *Ideas are everywhere. Execution is cheap. The right idea, in the right hands, is priceless.*

---

## 0. Nguyên tắc bất biến

1. FHE giải quyết vấn đề bảo mật thật (đấu giá kín, offer riêng, giá deal ẩn), không làm màu.
2. Không giả lập FHE rồi tuyên bố là thật. Chưa tích hợp được thì ghi rõ simulation.
3. Không bịa địa chỉ contract/token/SDK API. Mọi thứ kiểm chứng từ tài liệu chính thức Zama/BNB.
4. Tài liệu ý tưởng không bao giờ nằm plaintext onchain hay trong event/log.
5. MVP nhỏ mà chạy thật xuyên suốt thắng MVP lớn mà chắp vá.
6. Chi phí tiền thật: 0 USD (BSC testnet). Mọi bước tốn phí phải Le duyệt riêng.

## 0.1 Kiểm chứng chính thức 17/12/2026 — điểm phải sửa trong định vị

- **OFFICIAL (Zama, 15/12/2026):** Season 6 là track Zama của BNB Privacy Hackathon, đề bài là **"confidential onchain finance application"** trên BNB Chain — không phải ứng dụng bảo mật nói chung. Hướng gợi ý gồm sealed-bid allocations, confidential payments/payroll, prediction markets. Nguồn: https://www.zama.org/post/zama-developer-program-mainnet-season-6-build-confidential-finance-on-bnb-chain
- **Hệ quả định vị:** IDEA MARKETPLACE phải trình bày là **nền tảng tài chính bảo mật cho tài sản ý tưởng/IP**: đấu giá kín FHE + escrow + thanh toán theo lớp bằng confidential token là lõi tài chính; sàn khám phá ý tưởng là lớp sản phẩm phía trên. Nếu pitch như "sàn nội dung/marketplace" thuần, giám khảo có thể xếp lệch đề confidential finance. Mọi tài liệu/video/thread mở đầu bằng sealed-bid + confidential settlement, không mở đầu bằng danh mục ý tưởng.
- **OFFICIAL (docs.zama.org):** Zama Protocol đã live trên BSC testnet, chain ID **97**, alias `bnb_smart_chain_testnet`, relayer testnet `https://relayer.testnet.zama.org`. Địa chỉ lõi BSC testnet: ACL `0x9Adac873Ae2f737AF011f0778305Cff0B220ac36`, FHEVMExecutor `0x24f6bBCd97E2FE90E43cb9C32B89A9828d8Ece08`, InputVerifier `0xDd378841F0125656b97818d9d371e1027Df4c424`, KMSVerifier `0x1F7CAD0c05fDED5F988683AdfDB4F242b310cdcB`, ProtocolConfig `0xC320dd3d4e15D8E4c20dff42fE09Aa936A88b3ED`. Nguồn: https://docs.zama.org/protocol/solidity-guides/foundry/reference/chains-and-rpc
- **OFFICIAL:** có cUSDCMock/USDCMock trên BSC testnet để test confidential transfer và wrap/unwrap; cùng Solidity/SDK như Ethereum; workshop 22/12 11:00 CET = 17:00 giờ VN. Mainnet BSC dự kiến 2027.
- **Kết luận:** cổng kiểm tra tuần 1 khả thi thật, không phải giả định. Rủi ro còn lại là SDK preset phiên bản cụ thể và gas/latency FHE trên BSC testnet, kiểm chứng bằng contract đấu giá kín tối thiểu trước khi dựng frontend.

## 1. Kiến trúc chốt

### 4 lớp bảo mật
- **Lớp 1 — Mã hoá tài liệu:** AES-256-GCM phía client, envelope encryption. Ciphertext lưu IPFS/object storage. Metadata công khai chỉ gồm danh mục, hook an toàn, điểm chất lượng, uy tín người bán.
- **Lớp 2 — Zama FHE:** bid đấu giá mã hoá, so sánh chọn người thắng trên dữ liệu mã hoá, offer riêng, điều khoản deal ẩn.
- **Lớp 3 — Cấp quyền:** khoá giải mã chỉ mở cho ví đã thanh toán đúng lớp và đủ điều kiện deal. Backend không giữ quyền giải mã toàn bộ tài liệu người dùng.
- **Lớp 4 — Smart contract BSC:** registry, listing, escrow, đấu giá, phí, bản ghi quyền sở hữu/cấp phép, trạng thái tranh chấp.

### Mở khoá theo lớp
- **Level 0 (miễn phí):** danh mục, hook an toàn, ngày đăng, định dạng, uy tín người bán. Không lộ cơ chế cốt lõi.
- **Level 1 (~0,1 USD):** tiêu đề đầy đủ, vấn đề, hook chi tiết.
- **Level 2 (1–5 USD, người bán cài):** diễn giải sơ khai, cơ hội thị trường, ứng dụng, mức khả thi. Không lộ cơ chế độc quyền.
- **Level 3 (giá deal):** toàn bộ tài liệu + quyền thương mại theo điều khoản. Hỗ trợ giá cố định, thương lượng, đấu giá kín.

### Danh tính và uy tín
- Công khai: nickname, avatar, điểm uy tín, số deal chốt, hạng người bán.
- Riêng tư: X/email xác minh không công khai handle tới khi deal hoàn tất.
- Chống đi đêm bằng escrow + bằng chứng nguồn gốc + phí 5% thấp + uy tín tích luỹ, không hứa công nghệ ngăn được tuyệt đối.

### 15 danh mục
AI & Emerging Tech / Blockchain & Web3 / Gaming & Entertainment / Space & Deep Science / Healthcare & Biotech / Industry & Manufacturing / Agriculture & Ocean / Finance & Banking / Creator Economy & Media / Education & Knowledge / Smart City & Infrastructure / Consumer & Lifestyle / Cybersecurity & Privacy / Aerospace & Defense (kiểm duyệt chặt) / Crazy Ideas.

## 2. Phạm vi MVP hackathon (Phase 1)

**Bắt buộc chạy thật:**
1. Kết nối ví BSC testnet.
2. Hồ sơ giả danh cơ bản.
3. Form đăng ý tưởng theo template thực trạng–hệ quả–nguyên nhân–giải pháp–tầm nhìn.
4. Mã hoá tài liệu phía client + lưu ciphertext.
5. Hash cam kết + timestamp onchain.
6. Listing công khai với metadata an toàn.
7. Thanh toán mở Level 1 và Level 2.
8. Đấu giá kín FHE: bid mã hoá, chọn người thắng, hoàn tiền người thua.
9. Escrow chốt deal + cấp quyền giải mã Level 3.
10. Tìm kiếm + lọc danh mục.
11. Lịch sử giao dịch.
12. Giao diện responsive desktop/mobile.

**Để Phase 2 (chỉ trình bày roadmap):** Idea Journal, Idea Bounty, Private Deal Room, AI Idea Assistant, xác minh X đầy đủ, hệ uy tín nâng cao, licensing nhiều lớp, thông báo.
**Phase 3:** crowdfunding, royalty marketplace, corporate subscription, incubation, Idea Radar, API/agent.

## 3. Lộ trình theo tuần

### Tuần 1 (17–23/12/2026): Nền móng kỹ thuật
- Kiểm chứng tài liệu chính thức Zama FHEVM trên BSC testnet: chain ID, RPC, địa chỉ contract lõi, SDK preset, mẫu đấu giá kín.
- Dựng repo: contracts (Foundry/Hardhat), frontend (Next.js + TypeScript + Tailwind), wagmi/viem.
- Contract v1: IdeaRegistry, EscrowManager, ConfidentialAuction. Test đơn vị.
- Tham dự workshop Zama 22/12 17:00 giờ VN, deploy contract bảo mật đầu tiên.
- Cổng kiểm tra: bid mã hoá gửi lên testnet và so sánh được thật, không simulation.

### Tuần 2 (24–31/12/2026): Sản phẩm xuyên suốt
- Frontend: Home/Explore, Submit Idea, Idea Detail mở khoá theo lớp, Auctions, My Vault, Profile.
- Mã hoá client AES-256-GCM + lưu ciphertext + hash onchain.
- Luồng thanh toán Level 1/2, escrow, cấp quyền giải mã Level 3.
- Seed dữ liệu demo: 1 ý tưởng game AI mẫu + vài listing phụ đủ danh mục.
- Cổng kiểm tra: Test A–E (mục 4) chạy qua trên testnet.

### Tuần 3 (01–08/01/2027): Hoàn thiện và bằng chứng
- QA như người dùng thật: mọi nút, mọi màn hình, mobile, lỗi ví, lỗi mạng.
- Tài liệu: README, kiến trúc, threat model, hướng dẫn demo, giới hạn đã biết.
- Thread X giới thiệu dự án, gắn @zama @BNBCHAIN #ZamaDeveloperProgram.
- Quay video pitch 3 phút theo kịch bản mục 5.
- Đăng ký HackQuest, điền nháp bài nộp, kiểm tra đủ 4 link bắt buộc.

### Tuần đệm (09–15/01/2027): Nộp sớm và dự phòng
- Nộp chính thức trước hạn ít nhất 3 ngày.
- Theo dõi office hours/cập nhật thể lệ, sửa bài nộp nếu cần.
- Chuẩn bị ví Ethereum mainnet nhận cUSDT nếu thắng (không dùng ví test).
- Hậu kiểm: so bài mình với tiêu chí chấm, vá điểm yếu trình bày.

## 4. Tiêu chí nghiệm thu (Test A–E)

- **A. Đăng ý tưởng:** nối ví → tạo ý tưởng → mã hoá → tải ciphertext → hash cam kết → listing hiện metadata an toàn.
- **B. Mua theo lớp:** trả Level 1 chỉ thấy tiêu đề; trả Level 2 chỉ thấy preview; chốt Level 3 mới giải mã được toàn bộ.
- **C. Đấu giá kín:** nhiều bid mã hoá, không bid nào lộ, FHE chọn đúng người thắng, người thua được hoàn.
- **D. Bảo mật:** người không quyền không đọc được nội dung; plaintext không xuất hiện onchain; khoá không nằm trong bundle/log/repo; thanh toán sai không cấp quyền; không chốt deal hai lần.
- **E. Trải nghiệm:** responsive, trạng thái tải/lỗi rõ, xử lý ví và mạng đúng, phản hồi giao dịch đầy đủ.

## 5. Kịch bản demo 3 phút

1. Người sáng tạo đăng ý tưởng game AI, tài liệu mã hoá ngay trên trình duyệt (30 giây).
2. Ba người mua giả danh khám phá listing, mở Level 1 và Level 2 (45 giây).
3. Ba bid kín 2.000 / 5.000 / 10.000 gửi mã hoá, không ai thấy bid của ai (45 giây).
4. FHE chọn người thắng, escrow chốt, phí 5% tách tự động (30 giây).
5. Người thắng giải mã đọc toàn bộ ý tưởng, người thua được hoàn tiền (30 giây).

## 6. Mô hình doanh thu

- Phí đăng ý tưởng ~0,1 USD (cấu hình được, tính cả gas).
- Chia sẻ doanh thu mở preview.
- Phí giao dịch 5% mặc định (deal 1.000 USD: người bán 950, nền tảng 50).
- Phí đấu giá, licensing, premium membership, corporate subscription (Phase 2–3).

## 7. Rủi ro và cách xử lý

- **SDK FHE trên BSC testnet chưa ổn định:** kiểm chứng tuần 1, dự phòng adapter rõ ràng, ghi simulation trung thực nếu buộc phải dùng.
- **Ý tưởng rác ngập sàn vì phí rẻ:** AI chấm chất lượng, đặt cọc nhỏ hoàn khi có người mua Level 2, tách mục Crazy Ideas.
- **Đi đêm ngoài nền tảng:** escrow, uy tín, phí thấp, giá deal ẩn bằng FHE.
- **Pháp lý IP:** ghi rõ thanh toán cấp quyền truy cập + quyền thương mại theo điều khoản, không hứa chuyển giao IP toàn cầu tự động.
- **Trường thi đông (312+ người, ~70 dự án sớm):** thắng bằng demo xuyên suốt thật và câu chuyện "vé số ý tưởng" dễ viral, không thắng bằng số tính năng.

## 8. Lợi thế riêng của đội mình

- Đã nộp Zama Season 5 → đủ điều kiện bonus pool 10.000 cUSDT nếu thắng bất kỳ track nào với dự án tích hợp Zama, cùng GitHub.
- Đã có kinh nghiệm FHEVM từ Blind Snowball Duel.
- BSC là sân ưu tiên của Le.

## 9. Việc cần Le quyết/chạm tay

- Chốt tên sản phẩm cuối và ý tưởng game AI mẫu cho demo.
- Xác minh đăng nhập HackQuest/GitHub/X khi nộp bài.
- Quay hoặc duyệt video pitch 3 phút (giọng người thật).
- Duyệt thread X trước khi đăng.
- Chỉ định ví Ethereum mainnet nhận thưởng nếu thắng.
