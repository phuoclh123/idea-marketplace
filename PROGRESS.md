# PROGRESS — IDEA MARKETPLACE

## 17/12/2026 — Tuần 1 nền móng (lượt 1)

### Đã làm thật
- Đọc BUILD_PLAN.md, làm theo đúng quy trình.
- Kiểm chứng Zama FHEVM trên BSC testnet từ nguồn chính thức (zama.org, docs.zama.org, zama-ai GitHub):
  chain ID 97, relayer testnet, địa chỉ ACL/Executor/InputVerifier/KMSVerifier/ProtocolConfig,
  confidential token registry. Chi tiết: `docs/zama-bsc-verification.md`.
  **Kết luận: FHE thật khả dụng trên BSC testnet, không cần simulation.**
- Dựng cấu trúc project: `contracts/` (Hardhat 3 + TypeScript), `frontend/` (Next.js 15 + Tailwind + wagmi/viem config), `docs/`.
- Contract v1:
  - `IdeaRegistry.sol` — hash cam kết nội dung + hook, ciphertext URI, 15 danh mục, phí đăng cấu hình, access level 0–3, chỉ EscrowManager cấp quyền.
  - `EscrowManager.sol` — mở Level 1/2, mua đứt Level 3, chia phí 95/5, chống reentrancy, settle đấu giá.
  - `ConfidentialAuction.sol` — **FHE thật**: bid mã hoá `externalEuint64` → `FHE.fromExternal`, so sánh `FHE.gt` + `FHE.select` giữ bid cao nhất và winner index dạng mã hoá, đóng đấu giá mới public-decrypt winner + giá thắng, bid thua không bao giờ lộ, collateral hoàn cho người thua.
- Test đơn vị: **6/6 pass** (`cd contracts && npm test`), gồm kịch bản demo 3 bid kín $2.000/$5.000/$10.000 chọn đúng người thắng, settle, hoàn collateral, chặn bid trùng, chặn settle dưới reserve, chia phí 95/5 đúng số.
  Lưu ý trung thực: test chạy trên FHEVM cleartext/mock stack cục bộ của plugin (chain 31337), chưa deploy BSC testnet.
- Frontend khung premium navy/charcoal, responsive: Home, Explore, Submit Idea, Idea Detail (mở khoá 3 level), Auctions.
  `npm run build` thành công, 5 route. Dữ liệu listing hiện là seed demo ghi rõ trong code.
- Ignition deploy module sẵn sàng, không private key trong repo.

### Simulation / chưa làm
- Chưa deploy BSC testnet (cần ví phụ testnet + tBNB faucet; không dùng ví chính của Le).
- Frontend chưa nối ví thật, chưa mã hoá AES-256-GCM phía client, chưa gọi contract, chưa mã hoá bid bằng @zama-fhe/sdk.
- Settle đấu giá v1 verify giá thắng off-chain qua public decryption; xác minh chữ ký KMS on-chain là việc Tuần 2.
- Thanh toán MVP bằng tBNB native; stablecoin/cUSDT chờ kiểm chứng địa chỉ token trên BSC testnet.
- Đăng ký HackQuest chưa làm (cần Le xác minh đăng nhập).

### Điểm chặn
- BscScan testnet trả 403 khi fetch tự động: chưa đọc được cUSDCMock/USDCMock từ registry bằng công cụ text; cần trình duyệt thật.
- Workshop Zama 22/12/2026 17:00 giờ VN: nên tham dự để deploy contract bảo mật đầu tiên cùng team.

### Bước tiếp theo
1. Tạo ví phụ BSC testnet, xin tBNB faucet, deploy 3 contract, ghi địa chỉ vào docs.
2. Frontend: nối wagmi (Connect Wallet thật), đọc listing từ IdeaRegistry, mã hoá tài liệu AES-256-GCM phía client, hash cam kết.
3. Mã hoá bid từ frontend bằng @zama-fhe/sdk preset bscTestnet, đặt bid thật trên testnet.
4. Đăng ký HackQuest (Le xác minh), điền nháp bài nộp.
5. Seed ý tưởng game AI mẫu cho demo, chuẩn bị kịch bản video 3 phút.

## 17/12/2026 — Tuần 2 (lượt 2): ví phụ, nối frontend, chặn faucet

### Đã làm thật
- Tạo 3 ví phụ EVM BSC testnet do trợ lý quản lý khóa (file 600, thư mục 700, đã kiểm chứng đọc lại địa chỉ không đổi, đăng ký wallet-registry.md):
  - deployer/seller `0x17530d230CD746CDfb190192D16CCB99dC90d939`
  - bidder1 `0x339b628c7C445B034DA81796eE9663C05208B5f4`
  - bidder2 `0x59F54ce3AC3df3ed1FB7492242CA8BABDB625ebD`
- Frontend nối contract thật (địa chỉ từ env `NEXT_PUBLIC_*_ADDRESS`, chưa deploy thì hiện demo seed có nhãn):
  - WagmiProvider + Connect Wallet thật, tự nhắc switch BSC testnet (97).
  - Explore đọc `nextIdeaId`/`getIdea` từ IdeaRegistry; Idea Detail mở Level 1/2 qua EscrowManager, hiện access level thật.
  - Submit: mã hoá AES-256-GCM phía client (WebCrypto), hash cam kết keccak256, gọi `listIdea` kèm listing fee đọc từ contract. Ciphertext MVP lưu local vault trình duyệt; IPFS/object storage là bước sau.
  - Auctions: mã hoá bid thật bằng `@zama-fhe/sdk` 3.9.2 preset `bscTestnet` (`sdk.encrypt` euint64 + inputProof), gọi `placeBid` kèm collateral 0.05 tBNB.
  - `npm run build` frontend pass (5 route). Contract test vẫn 6/6 pass.
- Script sẵn sàng chạy khi có tBNB:
  - `contracts/scripts/deploy-and-e2e.mjs`: kiểm tra số dư, fund bidder, deploy 3 contract, setEscrowManager, ghi `deployment.json`, Test A list idea, Test B unlock L1/L2, tạo auction.
  - `frontend/scripts/place-bids.mjs`: Test C hai bid kín FHE $2.000/$5.000 qua @zama-fhe/sdk node relayer.
  - Đã chạy thử deploy script: dừng đúng thiết kế với `BLOCKED: deployer has 0 tBNB` (exit 2), không deploy nửa vời.

### Điểm chặn (cần Le hoặc trình duyệt thật)
- **tBNB faucet:** ví deployer số dư 0 tBNB (kiểm chứng RPC chain 97). Faucet chính thức BNB Chain đòi ví có ≥0.002 BNB mainnet (chống bot) — ví phụ mới trống không qua được và không dùng ví chính của Le. QuickNode faucet không đòi mainnet nhưng cần captcha/xác minh trình duyệt; Chainstack cần API key + ETH mainnet. Đường khả thi: Le claim QuickNode faucet (https://faucet.quicknode.com/binance-smart-chain/bnb-testnet) hoặc nhắn bot Telegram @bnbchain_official_bot xin 0.3 tBNB cho địa chỉ deployer ở trên, hoặc gửi tBNB từ ví testnet sẵn có. Chỉ cần ~0.3 tBNB là đủ deploy + fund 2 bidder + E2E.
- Chưa deploy BSC testnet nên chưa có địa chỉ contract/tx hash/verify BscScan; Test A–C trên testnet chưa chạy. Không tuyên bố đã deploy.

### Bước tiếp theo (ngay khi có tBNB)
1. `node contracts/scripts/deploy-and-e2e.mjs` → ghi địa chỉ + tx vào PROGRESS, điền frontend/.env.local.
2. `node frontend/scripts/place-bids.mjs` → 2 bid kín thật; sau endTime close/settle/refund, ghi tx hash.
3. Verify contract trên BscScan testnet nếu khả thi.
4. Seed listing demo, QA frontend như người dùng thật.

## 17/12/2026 — Deploy + E2E BSC testnet (lượt 3): THÀNH CÔNG

Ví deployer nhận 0,1 tBNB từ bot Telegram BNB Chain + 0,0005 tBNB faucet. Script gốc giả định ngân sách 0,3 tBNB nên lần chạy đầu fund bidder1 0,1 tBNB rồi thiếu cho bidder2; đã sửa script cân lại số dư (bidder giữ 0,03 tBNB, collateral đấu giá 0,01 tBNB) và chạy lại thành công. Chi phí tiền thật 0 USD.

### Địa chỉ contract BSC testnet (chain 97)
- IdeaRegistry `0xe6cecd1276ecaa73a7578aca181617526c9b1a62` tx `0x8904c86efc24e18e731bfbb094f533ed2f8f97b4c5eb5329cc3db5af8751180d`
- EscrowManager `0x7febab6507695e7ad21fc26dac1744bd9e244c80` tx `0x6663953a3eeed9c1c8a83cd7d6b107e5cc8165d7d9ed8456fc78f0b8254f933a`
- ConfidentialAuction `0x36791781aec2199e9954691b797d141d6d4b8ec4` tx `0x8b44424c3fcebbe2f368c2708eb92196268d973cbf9e6cb48c7a5cebd2dbda34`
- setEscrowManager tx `0x6420635384d6d9f03d1d9ecc2e22b056acab3bfecf47271ec4629988927e1c0b`
- deployment.json đã ghi, frontend/.env.local đã điền 3 địa chỉ.

### Test A/B/C trên testnet thật
- Test A listIdea tx `0xd3232828f457613ebdcd6c981b811203e7a7a0ffa5afbf495dc51653d1ff0f12` success.
- Test B unlock Level 1 tx `0xeabc8be667f86a6d13dfe7948b2268bb9394777e696eaf8441d7bf05dfa2ef65`, Level 2 tx `0x733cafe851932a2c0b2908426b93f9c8ebec2846340db9697c5317743cbcc7e3`, accessLevel bidder1 = 2 đúng kỳ vọng.
- createAuction tx `0x9c9daacefbecfad3bcdbc260f090b6c9254e02cd2ea216d8379834941acaf204` (reserve $1,000, collateral 0,01 tBNB, 1 giờ).
- Test C bid kín FHE thật qua @zama-fhe/sdk bscTestnet: bidder1 $2.000 tx `0xccc1c9ff4646c8aaf9e6ab99b85de6c26f15b957423c2572c2092245722042cb` success; bidder2 $5.000 tx `0x2b8b249c2d5155c13afea30dc65de77d4df47fd431f2a141e180dcae2dafdcb1` success. Bid thua không lộ onchain.

### Còn lại
- Sau endTime đấu giá (~1 giờ từ lúc tạo): closeAuction, public-decrypt winner, settle, hoàn collateral người thua, ghi tx.
- Verify contract BscScan testnet, QA frontend với địa chỉ thật, seed listing demo, video/thread X, nộp HackQuest track Zama.

## 17/12/2026 — QA frontend + seed demo + verify + docs (lượt 4)

### QA frontend với địa chỉ contract thật — lỗi P0 đã sửa
- **ABI `getAuction` sai thứ tự trường** (bidderCount/closed/settled) khiến đọc auction thật lỗi decode bool=2 → đã sửa đúng struct: closed, settled, bidderCount. Kiểm chứng đọc auction #1 thật: ideaId 1, reserve 100000 cents, collateral 0.01 tBNB, bidderCount 2, chưa closed/settled.
- **Auctions collateral cứng 0.05 tBNB** trong khi auction thật 0.01 → bid sẽ revert BadCollateral. Đã sửa: đọc `getAuction` onchain, hiển thị idea/reserve/collateral/số bid/thời gian kết thúc, gửi đúng collateral của contract, chặn bid khi auction không tồn tại/đã kết thúc, validate số tiền > 0.
- **Explore hiện demo seed như dữ liệu live** khi đang loading/RPC lỗi → đã tách trạng thái loading/RPC error/rỗng, không trình demo như live; thêm lọc 15 danh mục; listing demo gắn nhãn DEMO, hook demo hiển thị theo id.
- **Idea Detail**: id không hợp lệ (vd /idea/abc) từng crash BigInt, idea không tồn tại hiện loading mãi, RPC lỗi không báo → đã có guard + thông báo; hàng Level 1/2/3 xếp dọc trên mobile tránh tràn; demo hiện cấu trúc tài liệu.
- **Nav mobile tràn** (brand + menu + Connect Wallet một hàng) → menu xuống hàng riêng trên mobile; Home nút wrap, tiêu đề co theo màn hình, grid sm/lg; font stack hệ thống + overflow-x hidden trong globals.css.
- **Submit**: cho gửi form trống và fallback listingFee cứng → bắt buộc đủ 10 trường, chờ listingFee đọc từ contract mới gửi.
- Build production pass 5 route; chạy local `next start` port 3100 kiểm tra HTTP 200 cho /, /explore, /submit, /auctions, /idea/1, /idea/6, /idea/abc (hiện Invalid idea ID), /idea/999. Giới hạn trung thực: môi trường không có headless browser nên chưa chụp screenshot kiểm tra thị giác pixel; responsive kiểm bằng rà soát class Tailwind + HTML thật. Contract test chạy lại 6/6 pass.

### Seed demo onchain (ids 1–6, nhãn DEMO rõ ràng)
- Ý tưởng game AI mẫu id 1 (đã list lúc deploy) + seed thêm 5 listing đa danh mục bằng script idempotent `contracts/scripts/seed-demo.mjs` (ví deployer, phí listing 0.001 tBNB/listing quay về platform=deployer, chỉ tốn gas testnet, 0 USD):
  - id 2 Agriculture & Ocean — cold-chain proofs, tx `0x2684ed1be89fd962ee6f75f9f7462a5c523c4da6c36bd5a4f07ef48444b12510`
  - id 3 Finance & Banking — sealed DAO payroll, tx `0x1f25530964d19abb69fa024e58bfa932c90df90732efc6584f9ed080d3bb50e3`
  - id 4 Education — sealed exams, tx `0xbd87a2c425cff8eb22a3532f6fdb1ed93c8697074f51c25df3909e1a05d813e2`
  - id 5 Creator Economy — sealed premieres, tx `0xef77ebd33407abeddefc1cadf168d4078c245e5eb99896b6daf5b1165e411db4`
  - id 6 Crazy Ideas — quiet hours, tx `0x0c0e27c7a584b41a4c0e7f6632ba2530a9bcf34eb56c22dc843c35bddc4e691c`
- Nội dung demo đầy đủ cấu trúc thực trạng–hệ quả–nguyên nhân–giải pháp–tầm nhìn tại `frontend/lib/demoIdeas.ts` (ghi rõ public demo content, onchain chỉ hash commitment + URI `demo://seed/...`). nextIdeaId=7 sau seed.

### Verify contract — Sourcify exact_match cả 3, BscScan chưa xác nhận độc lập
- 11:39 VN 17/12/2026 verify qua Sourcify API v2 (không API key, 0 USD) bằng Standard JSON từ build-info: cả 3 contract **exact_match** creation + runtime trên chain 97. Kiểm chứng: `https://sourcify.dev/server/v2/contract/97/<address>`.
- Sourcify đã forward sang BscScan/Etherscan (có GUID), nhưng chưa khẳng định được trạng thái hiển thị "Pass - Verified" trên BscScan: Etherscan V2 API không key trả Missing/Invalid API Key, fetch trang BscScan bị 403. Cần mở browser thật hoặc free Etherscan API key để xác nhận phía BscScan. Không tuyên bố đã verified trên BscScan.

### Docs nộp thi (tiếng Anh)
- `README.md` viết lại: định vị confidential finance cho tài sản ý tưởng/IP, sealed-bid FHE + escrow + thanh toán theo lớp là lõi, địa chỉ/tx bằng chứng Test A/B/C, cách chạy, giới hạn trung thực, trạng thái verify Sourcify.
- `docs/ARCHITECTURE.md`: kiến trúc bảo mật 4 lớp, luồng Level 0–3, đấu giá kín, threat model, giới hạn (settle v1 verify off-chain, ciphertext local vault MVP, tBNB chưa cUSDT, IP pháp lý).
- `docs/DEMO.md`: hướng dẫn demo từng bước + kịch bản video 3 phút.
- Điểm hardening ghi nhận khi rà code: `EscrowManager.settleAuction` chưa giới hạn caller là ConfidentialAuction; collateral chỉ hoàn sau settle nên winner không settle thì kẹt, chưa slashing/timeout; wei trả khi settle chưa bind on-chain với winning bid.

### Đấu giá #1 — chưa hết hạn tại thời điểm kiểm tra
- Auction #1 tạo 11:20:55 VN 17/12/2026, **endTime 12:20:55 VN 17/12/2026**, kiểm tra lúc 11:41 VN chưa hết hạn nên chưa close/settle/hoàn collateral. Sau 12:20:55 VN: closeAuction → public-decrypt winner (kỳ vọng bidder2, $5.000) → settle → refundCollateral người thua, ghi tx vào đây.
- Chưa nộp HackQuest, chưa đăng X, chi phí tiền thật 0 USD, không lộ khóa.

## 17/12/2026 — Đấu giá #1 close/settle/refund (12:25 VN): HOÀN TẤT

Script `frontend/scripts/settle-auction.mjs` (idempotent), ví phụ trợ lý quản lý khóa, 0 USD tiền thật:
- closeAuction tx `0x936bf29e7f7adf02867b5a1e8105e2d12d16d452c0671521cca18c3847eb1ebb` success.
- Public-decrypt qua @zama-fhe/sdk: giá thắng 500.000 cents ($5.000), winnerIndex 1 = bidder2 `0x59F54ce3AC3df3ed1FB7492242CA8BABDB625ebD` đúng kỳ vọng; bid thua $2.000 không lộ.
- settle (bidder2, 0,005 tBNB tượng trưng theo quy ước MVP, escrow chia 95/5) tx `0x2f66881808687f6e80e18ec49bf0231e7765a8b906bb96fdb1908cd65a1276c2` success.
- refundCollateral bidder1 tx `0x79e856e2cff02ff961c14bbf71262fcdf5922e43e4e749e8772319a55f7b141f`, bidder2 tx `0x7816dc538c3aa87555e1c54866a2ba0466e36f1ae46f2a96eca5a80aa9d3595a` — mỗi người nhận lại 0,01 tBNB.
- Trạng thái cuối onchain: closed=true, settled=true. Số dư: deployer 0,05597 / bidder1 0,01893 / bidder2 0,02494 tBNB.

## 17/12/2026 — Nâng cấp UI v2 + test 10 vòng (theo yêu cầu Le)

- Nghiên cứu UI/UX (Gumroad, Product Hunt, AppSumo, Newegg, GearVN, sàn IP/patent): `docs/ui-research.md`.
- Redesign toàn bộ frontend premium navy/charcoal gradient/glass: hero vault + stats live, card giàu thông tin (artwork theo 15 danh mục, quality ring, seller, giá L1/L2/Reserve), Explore sidebar lọc (search, danh mục kèm đếm, giá theo level, trạng thái, sort, chip lọc), Detail gallery + chọn level như cấu hình + timeline + bằng chứng onchain, Auctions phòng đấu giá + đếm ngược, Submit form 4 bước + preview trực tiếp. Giữ nối contract thật, build pass.
- Test người dùng 10 vòng onchain (`frontend/scripts/test-10-rounds.mjs`, bảng `docs/test-10-rounds.md`): mỗi vòng seller đăng 2 idea, buyer mở L1→L2→L3 buyFull, chia 95/5 đúng từng lần, auction 2 bid kín FHE, decrypt đúng winner luân phiên, settle, hoàn collateral. **10/10 đạt, 120 tx success, gas thực 0,0024376659 tBNB, không lỗi contract, không redeploy.** Lỗi duy nhất ở test-script: RPC dataseed stale vòng 4 gây 2 FAIL giả, đã vá poll nhất quán + fallback publicnode, kiểm chứng lại đúng 95/5, đối soát số dư khớp 0 wei. nextIdeaId=27, nextAuctionId=12. Lưu ý: Explore giờ hiện thêm 20 listing test (đa số SOLD EXCLUSIVE) — dữ liệu thật, cân nhắc redeploy sạch trước demo nộp thi.
- Screenshot v2 desktop+mobile 5 trang: `screenshots/v2/`. QA sửa 2 P0 (nền trắng dưới viewport, chip hero mobile cắt/chồng) + 5 P1 (badge chồng category, giá bị cắt, nav mobile 2 dòng, layered pricing cắt chữ, tab Submit cắt chữ), chụp lại, build pass, không tràn ngang cả 10 ảnh.
- Chưa nộp HackQuest, chưa đăng X, 0 USD thật.

## 17/12/2026 — Link demo công khai (16:29 VN)

- Le yêu cầu gửi sản phẩm để mở dùng thử. Production build mới (`npm run build` pass) + `next start` cổng 3100 chạy nền nohup.
- Cloudflare quick tunnel bị chặn trong VM: cloudflared 2026.12.1 (binary chính thức tại `bin/cloudflared`) không dùng proxy env, lỗi `tls: first record does not look like a TLS handshake` khi xin tunnel. SSH trực tiếp localhost.run/serveo/pinggy cũng bị egress proxy reset.
- Giải pháp chạy thật: tunnel SSH tới serveo.net:443 qua ProxyCommand CONNECT (`bin/proxy-connect.py`, đọc proxy từ env, không ghi credential vào file). URL công khai: https://00e867a8fbd6e1d4-87-81-224-95.serveousercontent.com
- Kiểm chứng qua URL công khai: `/`, `/explore`, `/auctions`, `/submit`, `/idea/1` HTTP 200; Home hiện 26 ideas / 11 auctions thật từ BSC testnet.
- URL tạm thời, đổi khi khởi động lại tunnel; systemd user không khả dụng nên giữ bằng nohup. Cách khởi động lại + log/PID: `DEMO_LINK.md`, script `start-demo.sh`. 0 USD, không lộ khóa, không đăng nhập tài khoản Le.

## 17/12/2026 — Link demo ổn định (16:41 VN): ship.page static hosting

- Serveo 502 từ máy Le, tunnel SSH bị Broken pipe sau ~1 phút qua egress proxy VM. Đã thử thay thế: localhost.run mở được nhưng free tier bóp băng thông (17–30s/trang, timeout tải đủ), pinggy nhanh ~1s nhưng hết hạn 60 phút/URL đổi, tunnelmole lỗi TLS qua proxy, Cloudflare quick tunnel bị chặn từ trước.
- Giải pháp chính: static export Next.js (`output:"export"`, generateStaticParams idea id 1–26, lược file RSC .txt còn 75 file dưới giới hạn 100 file free) deploy ẩn danh ship.page 0 USD không tài khoản: **https://river-patio-8ds22.ship.place/** hết hạn 24/12/2026 16:41 VN nếu không claim (claim token lưu `.ship-claim.json` quyền 600).
- Kiểm chứng: 6 route HTTP 200 ~1–1,5s, fetch ngoài VM đúng nội dung Home. Giới hạn: id >26 chưa có trang tĩnh, điều hướng có thể reload đầy đủ.
- Dự phòng: watchdog `watchdog-demo.sh` giữ Next.js + pinggy, tự gia hạn/ghi URL mới vào `logs/demo-url.txt`; bản local `idea-marketplace-local.zip` chạy `python3 -m http.server 8080`.
- Nộp thi: hosting cố định Vercel/GitHub Pages cần Le đăng nhập tài khoản của anh. Chi tiết: `DEMO_LINK.md`. 0 USD, không lộ khóa.
- **Đính chính cùng ngày (Le dặn tránh dịch vụ không chắc uy tín):** bỏ phương án ship.page/ship.place vì là dịch vụ mới chưa kiểm chứng uy tín, không gửi link đó cho Le, đã xoá claim token local. Link tạm dùng tunnel pinggy (dịch vụ tunnel đã biết) + watchdog; phương án chính thức là static zip local và hosting Vercel/GitHub Pages/Cloudflare Pages bằng tài khoản Le đăng nhập. Không tải binary lạ trong lượt này (chỉ ssh hệ thống + Next.js sẵn có).

## 17/12/2026 — Đa ngôn ngữ EN/FR/中文/VI (~16:57 VN)

- Bộ chuyển ngôn ngữ pill EN | FR | 中文 | VI trên header, lưu localStorage `idea-lang`, html lang cập nhật (zh-CN cho tiếng Trung giản thể). Hạ tầng `frontend/lib/i18n.tsx` + 6 fragment `frontend/lib/locales/{common,home,explore,detail,auctions,submit}.ts`, tổng 490 keys × 4 ngôn ngữ, parity đủ, fallback EN.
- Dịch toàn bộ: nav/banner/footer, Home hero/stats/trust/featured/categories/how/layers/CTA, Explore lọc/sắp xếp/chip/trạng thái, Idea Detail bảng level/bằng chứng/seller/timeline, Auctions phòng đấu giá/đếm ngược/panel bid, Submit form 4 bước/validation/preview/phí, card, nút ví, 15 danh mục (`categoryName(index, lang)`). Thuật ngữ nhất quán: sealed bid = đấu giá kín / offre scellée / 密封出价; escrow = ký quỹ / séquestre / 托管; unlock level = mở khoá cấp độ / déverrouiller le niveau / 解锁层级. Nội dung listing demo giữ nguyên tiếng Anh (nội dung người bán), lỗi ví thô hiển thị nguyên văn.
- Kiểm chứng: `npx tsc --noEmit` pass, `npm run build` production pass 5 route. QA screenshot 32 ảnh (4 ngôn ngữ × Home/Explore/Auctions/Submit × desktop 1440 + mobile 390) tại `screenshots/i18n/`; sửa 1 lỗi tràn ngang Submit FR mobile (overflowX 26 → 0, grid minmax(0,1fr)), còn lại overflowX=0, không chồng chéo. Lưu ý: ảnh headless trong VM Explore/Auctions hiện skeleton loading vì RPC bị proxy chặn — trình duyệt thường nạp dữ liệu thật.
- Demo: restart Next.js bản mới sau watchdog, link pinggy giữ nguyên https://kmpyv-2a04-4e41-24-70dd--b920-70dd.free.pinggy.net, kiểm chứng `/`, `/explore`, `/auctions`, `/submit`, `/idea/1` HTTP 200. Link tạm, URL đổi khi watchdog gia hạn tunnel (~60 phút). 0 USD, không binary lạ, không lộ khóa.

## 18/12/2026 — Chế độ xem danh sách ngang (kiểu OpenSea) + static export sẵn sàng Vercel

- Explore: thêm nút chuyển chế độ xem cạnh "Sắp xếp theo" — lưới lớn / lưới nhỏ (card compact, 4 cột desktop) / danh sách ngang; lưu localStorage `idea-view`. Home featured dùng chung nút + lựa chọn.
- Danh sách ngang (`frontend/components/IdeaList.tsx`): mỗi ý tưởng một hàng gọn — thumbnail danh mục, #id + hook + danh mục, điểm chất lượng (chưa chấm onchain ghi rõ "Chưa chấm", không bịa), giá L1/L2, giá dự trữ dạng pill, người bán (màn ≥1536px), trạng thái, thời gian niêm yết tương đối từ `createdAt` onchain thật; bấm hàng vào chi tiết; bấm tiêu đề cột sắp xếp giá L1/L2/dự trữ (đảo chiều), chất lượng, mới nhất. Mobile bảng cuộn ngang trong khung, trang không tràn.
- Nhãn mới đủ 4 ngôn ngữ EN/FR/中文/VI (15 keys × 4 trong `lib/locales/explore.ts`).
- QA screenshot dữ liệu thật 26 hàng: `screenshots/list-view/` (Explore 3 chế độ desktop, list + grid-small mobile, Home list, Explore list EN); overflowX cấp trang = 0 cả 7 ảnh sau khi sửa min-w-0 cột kết quả + toolbar wrap. Logic contract giữ nguyên.
- Static export sẵn sàng hosting ổn định: `next.config.ts` bật `output:"export"` khi `STATIC_EXPORT=1` (script `npm run build:static`), `app/idea/[id]/layout.tsx` generateStaticParams id 1–100, `.env.example` ghi sẵn địa chỉ contract BSC testnet công khai + RPC. Kiểm chứng: tsc pass, build thường pass, build:static pass (100 trang chi tiết), serve `out/` local HTTP 200 cho /, /explore/, /auctions/, /submit/, /idea/1/, /idea/26/; đóng gói lại `idea-marketplace-static.zip`. Deploy Vercel cần Le đăng nhập GitHub của anh (chưa deploy trong lượt này). 0 USD, không lộ khóa, không dịch vụ lạ.

## Deploy Vercel — 18/12/2026
- Vercel Hobby phuoclh123 sẵn sàng. GitHub connector không tạo được repo (403 integration). Manifest push sẵn sàng 67 file secret-scan sạch, .env.production công khai đã thêm. Chờ tạo repo qua browser rồi push + import Vercel Root Directory frontend.

## Deploy Vercel ổn định — 18/12/2026
- URL production cố định: https://idea-marketplace.vercel.app (kiểm chứng 5 route HTTP 200)
- Repo: https://github.com/phuoclh123/idea-marketplace (public), Vercel Hobby phuoclh123, Root Directory frontend
- Thêm chế độ xem lưới lớn/lưới nhỏ/danh sách ngang kiểu OpenSea cạnh nút sắp xếp, 4 ngôn ngữ

## MASTER PROMPT V2 (advisor upgrade) — 18/12/2026
- Phase 0 audit: docs/AUDIT_V2.md (working/partial/demo/broken/missing/security; settle/KMS/collateral risks recorded, contracts unchanged this round)
- Phase 1: Idea Detail investment dossier (Problem/Solution/Target/Business/Feasibility/Competitive/Commercial, locked levels, buy-full wired, seller link), Explore search+deal/complexity filters+Trending/Recently/Most-purchased sections+bookmarks, richer cards, Submit 19-field quality workflow, Seller profile from on-chain data, Homepage advisor order + privacy classification diagram + roadmap (Deal Room/Bounty/Journal = planned, not simulated)
- Phase 2 (client-side, labelled estimates): transparent Idea Scoring from public data (10 criteria, missing data = null), Idea Hunter matching with reasons
- 4 languages EN/FR/ZH/VI for new text; build + tsc pass; routes /, /explore, /idea/[id], /hunter, /seller/[address], /submit, /auctions
- Live: https://idea-marketplace-zama.vercel.app (BSC testnet only, 0 real funds)

## V2.1 Product Quality — 18/12/2026 (local xong, chờ duyệt push)
- Visual: logo IDEA MARKETPLACE có khoảng cách, 2 font families, card tokens, sửa tràn nav FR mobile
- Explore pagination 12/trang; Submit draft autosave/resume + sửa counter 19 + "encrypt & list"; Auctions bỏ nhập ID, danh sách chọn + detail + tx review + wrong-network; Hunter breakdown/watchlist/compare/disclaimer; trang /trust + docs/SECURITY_TRUST.md
- QA: tsc + build pass, overflow=0 ở 1366/1440/1920/390 x 7 trang, 4 ngôn ngữ mobile, draft autosave/resume pass, RPC-blocked error state pass; screenshots/v21 before/after
- Push GitHub chờ phê duyệt (approval timeout) — chưa deploy V2.1 lên live

## Hardening v2 — 19/12/2026 (rạng sáng)
- Contract v2 BSC testnet: registry 0xfb96018bf15b5ceedfa051022664fd5b5b40a4ae, escrow 0xcc46a1f442c035eebd9322de26088791c33f640f, auction 0x36f0fceb00d337734f34d5b471d73baa973becb4. Sourcify exact_match cả 3.
- Vá: escrow.settleAuction chỉ auction contract; settle KMS checkSignatures on-chain + bind wei = winningCents*weiPerCent (1e10); settle window 7 ngày, quá hạn cancelExpired slash collateral winner cho seller, loser refund; pull-payment fallback; wrapped-key publish on-chain; salted commitment + ECDH buyer wrapping + passphrase recovery (frontend crypto).
- Test contract 8/8; seed 86 ideas / 99 auctions; evidence auction #99 bid $2,000/$5,000 FHE, close, KMS reveal 500000 cents winner index 1, settle 0x6f171f4d4b8bba3d32ddeec7401fb30d308848e76a53112592a28a33289032ed, refund loser/winner success, access winner = 3. Chi tiết docs/hardening-v2-evidence.json.
- Giới hạn còn: creator vẫn phải publish wrapped key (threshold/KMS roadmap), tBNB fixed conversion chưa stablecoin, chưa dispute court, MetaMask máy Le/Safari/iOS chưa kiểm chứng, video pitch để sau theo Le.

## 23/12/2026 — Kiểm tra recording workshop Zama 22/12 (09:00 VN, OFFICIAL)
- StreamYard https://streamyard.com/watch/sFdpYScJDzcK : "Video unavailable — The host has removed the recording" (host đã gỡ recording), không replay/captions/chat.
- Luma https://luma.com/zama-bnb-workshop : chỉ agenda, không link recording/transcript.
- Gmail: không email Luma/Zama mới sau email cảm ơn 18:00 22/12 (không link recording); chưa gửi email tới developer@zama.org.
- X @zama / YouTube Zama: không thấy recording/transcript chính thức buổi 22/12; chỉ bài giới thiệu trước buổi.
- Kết luận: vẫn chưa có recording/transcript; 4 câu hỏi IDEA (settlement tBNB vs cUSDC, gắn cUSDC escrow, HCU/gas evidence, mainnet readiness) chưa có trả lời chính thức. Email xin recording + 4 câu hỏi soạn sẵn tại ~/workspace/proactivity/zama-workshop-replay-20261222/email-xin-recording-va-cau-hoi-zama.md — CHƯA gửi, chờ Le duyệt nguyên văn (Le quyết tối 22/12 chưa gửi, chờ kiểm tra sáng nay).

## V3 listing + track record — 23/12/2026
- Submit: toggle settlement V3 cUSDC (mặc định) / V2 tBNB; V3 listIdea thật với 12 FHE key chunks (doc/L2/L3, dummy key tier không media), giá cUSDC 6dp preset 1/5/25, không phí đăng; i18n 4 ngôn ngữ v32.
- /track-record: 8 tx V3 E2E với block timestamp đọc từ RPC (deploy 2026-12-22 17:31 UTC → finalize 2026-12-23 01:07 UTC), ghi rõ testnet/team-run, không traction.
- QA: tsc pass, frontend tests 40/40, build pass, screenshot desktop/mobile overflowX=0, step4 toggle kiểm chứng. Chưa test ký ví thật trên Submit V3 (cần ví Le/MetaMask).
- Push commit 12438d1, live https://idea-marketplace-zama.vercel.app/track-record 200. CI .github/workflows/ci.yml đã tạo qua GitHub web 23/12 (commit 422e795); run đầu đỏ Contracts do xung đột phiên bản @fhevm/sdk, đã bump + push fix (commit a19da70), CI xanh cả Contracts + Frontend: https://github.com/phuoclh123/idea-marketplace/actions/runs/51230451894. Còn: Le thử ký MetaMask Submit V3 máy thật trước khi quay video.

## Auction V3 cUSDC settlement — 23/12/2026
- ConfidentialAuctionV3 `0x19268f6393cb60ec9f5c3fd99f2cc91007cf2181` deploy BSC testnet tx `0x29d5fde68fc5b7ce0bdb3668a870f0f1076833cc215547add7c13528366d9d51`, song song v2, evidence cũ không đụng.
- Cơ chế: bid kín + collateral cUSDC kéo ngay khi bid (bid chỉ tính khi collateral về đủ, kiểm tra đồng cấu — whale thiếu collateral không thắng/không phá phiên); đóng phiên chỉ lộ winner index + meets-reserve, giá thắng không bao giờ publicly decryptable; winner trả số tiền mã hoá, contract kiểm tra paid ≥ giá thắng đồng cấu, chia 95/5 + holdback 20%, hoàn tiền thừa/collateral, ACL cấp khoá seller offline; default slash collateral, trả thiếu hoàn đủ + retry, dưới reserve hoàn collateral.
- E2E thật team-run: auction #1 reserve 10/collateral 2 cUSDC, 3 bid kín (team công bố 20/35/28 để kiểm chứng), winner bidder2, trả 40 mã hoá, finalize tx `0x9fd6da6711cede196946002455f1c8f080fe5f1687bf1f736bbb1de966914192`, state Holdback, access 3, khoá L3 khớp commitment, tài liệu IPFS giải mã đúng, loser bị ACL chặn, collateral hoàn đủ 3 người. Evidence `docs/v3-auction-e2e-evidence.json`, script `frontend/scripts/e2e-auction-v3-cusdc.mjs`.
- Frontend: V3AuctionPanel trên /auctions + /judge + /evidence (bid/settle/refund thật bằng ví), chữ 4 ngôn ngữ v33, vá chữ cũ "đấu giá vẫn tBNB".
- QA: contract 58/58 (thêm 6 test auction V3), frontend 40/40, tsc + production build pass. Chưa audit độc lập, chưa user thật — evidence team-run testnet, không phải traction.
