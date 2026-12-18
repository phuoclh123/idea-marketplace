# Test người dùng 10 vòng — IDEA MARKETPLACE (BSC testnet, chain 97)

Ngày chạy: 2026-12-17T06:21:25.276Z → 2026-12-17T06:40:59.454Z. 0 USD thật, chỉ tBNB testnet.
Script: `frontend/scripts/test-10-rounds.mjs` (resume qua `docs/test-10-rounds-state.json`).
Contract: registry `0xe6cecd1276ecaa73a7578aca181617526c9b1a62`, escrow `0x7febab6507695e7ad21fc26dac1744bd9e244c80`, auction `0x36791781aec2199e9954691b797d141d6d4b8ec4`.

## Thiết kế vòng test

- Vai: seller = bidder1 `0x339b628c7C445B034DA81796eE9663C05208B5f4`, buyer unlock = bidder2 `0x59F54ce3AC3df3ed1FB7492242CA8BABDB625ebD`,
  platform = deployer `0x17530d230CD746CDfb190192D16CCB99dC90d939` (seller ≠ platform nên đo delta 95/5 tách bạch).
  Hai bidder đấu giá: bidder2 (index 0) + deployer (index 1); winner luân phiên: vòng lẻ bidder2, vòng chẵn deployer.
  Giới hạn trung thực: chỉ có 3 ví phụ nên platform phải đóng vai bidder thứ hai.
- Mỗi vòng 2 idea: idea unlock (Level 1 → 2 → 3 buyFull) và idea auction. Lý do: buyFull đánh dấu
  `soldExclusive + active=false` nên cùng một idea không đấu giá/settle tiếp được — đúng thiết kế exclusive của contract.
- Số tiền tượng trưng: Level 1 = 0,0001, Level 2 = 0,0002, buyFull = 0,0005, settle = 0,0004,
  collateral = 0,0001 tBNB/bidder (hoàn đủ); listing fee giữ nguyên của contract = 0.001 tBNB/listing (quay về platform).
  Bid kín FHE (USD cents): thấp = 10.000 + vòng×100, cao = 20.000 + vòng×333, reserve = 5.000 cents.
- Auction duration 180 giây (contract không có duration tối thiểu); pipeline: setup vòng mới
  trong lúc auction vòng trước chờ hết hạn, close/settle/refund khi tới hạn.
- Kiểm tra mỗi bước: accessLevel 1→2→3, delta số dư seller/platform đúng 95/5 từng lần trả,
  listing hiện qua `getIdea`/`nextIdeaId` (Explore), bidderCount=2, public-decrypt winner + giá
  đúng người bid cao, winner accessLevel=3/loser=0, hoàn collateral đủ (delta + gas = collateral),
  auction closed+settled. Vòng 1 thêm kiểm tra âm eth_call: close sớm, unlock lại, bid trùng đều revert.

## Ngân sách tBNB

- Trước chạy: deployer 0.0559681749, bidder1 0.0189260409, bidder2 0.0249351688 tBNB (tổng ≈0,0998); gasPrice 0.1 gwei. Ngân sách đủ, không cần thêm tBNB.
- Gas dự toán 10 vòng ≈ 0.002446579 tBNB (gasUsed đo thực từ tx mẫu trước).
- Sau chạy: deployer 0.0738431268, bidder1 0.0094884137, bidder2 0.0140601782 tBNB.
- Tổng gas thực chi (cộng receipt đã ghi): 0.0024376659 tBNB. nextIdeaId cuối = 27, nextAuctionId cuối = 12.

## Bảng 10 vòng

| Vòng | ideaId unlock/auction | auctionId | Access L1/L2/L3 | Chia 95/5 | Bid thấp/cao (winner kỳ vọng) | Decrypt winner | Refund collateral | Lỗi |
|---|---|---|---|---|---|---|---|---|
| 1 | 7/8 | 2 | L1 ✅ L2 ✅ L3 ✅ | unlock ✅✅✅ settle ✅ | thấp 101$ / cao 203.33$ (bidder2) | bidder2 idx0 203.33$ ✅ | refund ✅✅ | không lỗi |
| 2 | 9/10 | 3 | L1 ✅ L2 ✅ L3 ✅ | unlock ✅✅✅ settle ✅ | thấp 102$ / cao 206.66$ (deployer) | deployer idx1 206.66$ ✅ | refund ✅✅ | không lỗi |
| 3 | 11/12 | 4 | L1 ✅ L2 ✅ L3 ✅ | unlock ✅✅✅ settle ✅ | thấp 103$ / cao 209.99$ (bidder2) | bidder2 idx0 209.99$ ✅ | refund ✅✅ | không lỗi |
| 4 | 13/14 | 5 | L1 ✅ L2 ✅ L3 ✅ | unlock ✅✅✅ settle ✅ | thấp 104$ / cao 213.32$ (deployer) | deployer idx1 213.32$ ✅ | refund ✅✅ | không lỗi contract; 2 check đo số dư từng FAIL do RPC stale, đã kiểm chứng lại đúng (xem mục dưới) |
| 5 | 15/16 | 6 | L1 ✅ L2 ✅ L3 ✅ | unlock ✅✅✅ settle ✅ | thấp 105$ / cao 216.65$ (bidder2) | bidder2 idx0 216.65$ ✅ | refund ✅✅ | không lỗi |
| 6 | 17/18 | 7 | L1 ✅ L2 ✅ L3 ✅ | unlock ✅✅✅ settle ✅ | thấp 106$ / cao 219.98$ (deployer) | deployer idx1 219.98$ ✅ | refund ✅✅ | không lỗi |
| 7 | 19/20 | 8 | L1 ✅ L2 ✅ L3 ✅ | unlock ✅✅✅ settle ✅ | thấp 107$ / cao 223.31$ (bidder2) | bidder2 idx0 223.31$ ✅ | refund ✅✅ | không lỗi |
| 8 | 21/22 | 9 | L1 ✅ L2 ✅ L3 ✅ | unlock ✅✅✅ settle ✅ | thấp 108$ / cao 226.64$ (deployer) | deployer idx1 226.64$ ✅ | refund ✅✅ | không lỗi |
| 9 | 23/24 | 10 | L1 ✅ L2 ✅ L3 ✅ | unlock ✅✅✅ settle ✅ | thấp 109$ / cao 229.97$ (bidder2) | bidder2 idx0 229.97$ ✅ | refund ✅✅ | không lỗi |
| 10 | 25/26 | 11 | L1 ✅ L2 ✅ L3 ✅ | unlock ✅✅✅ settle ✅ | thấp 110$ / cao 233.3$ (deployer) | deployer idx1 233.3$ ✅ | refund ✅✅ | không lỗi |

## Lỗi tìm thấy, đã sửa, kiểm chứng lại

- **Không lỗi contract, không redeploy.** Cả 10 vòng: accessLevel 1→2→3, chia 95/5, bid kín FHE,
  public-decrypt đúng winner luân phiên (bidder2 idx0 vòng lẻ, deployer idx1 vòng chẵn), settle,
  hoàn collateral, Explore `getIdea`/`nextIdeaId` (7→27, auctionId 2→12) đều đúng. Tổng 120 tx success.
- **Lỗi test-script 1 — RPC dataseed đọc stale sau tx (vòng 4):** ngay sau `listUnlock` vòng 4,
  `nextIdeaId`/`getIdea`/số dư platform đọc từ node load-balance chưa cập nhật khiến 2 check đo số dư
  FAIL giả (contract đúng, đọc lại sau đó đúng). Đã sửa script: poll đọc-chờ-nhất-quán sau mỗi tx,
  dừng run giữa chừng và resume từ state không lặp tx.
- **Lỗi test-script 2 — dataseed không đọc được số dư lịch sử theo block** ("missing trie node")
  nên kiểm chứng lại vòng 4 bằng dataseed thất bại. Đã sửa: fallback RPC publicnode cho số dư lịch sử.
  Kiểm chứng độc lập qua publicnode: block 148954278 (`listUnlock` vòng 4) platform +0,001 tBNB đúng
  listing fee; block 148954282 (`unlockL1` vòng 4) seller +0,000095 / platform +0,000005 tBNB đúng 95/5.
- **Đối soát tổng:** số dư đầu + dòng tiền kỳ vọng (listing fee, split 95/5, settle, collateral hoàn đủ)
  − gas từng ví (từ 120 receipt) = số dư cuối, khớp 0 wei cho cả 3 ví
  (deployer 0,0738431268 / bidder1 0,0094884137 / bidder2 0,0140601782 tBNB).
  Tổng gas thực 0,0024376659 tBNB, sát dự toán 0,002446579.
- Kết luận: **10/10 vòng đạt** sau kiểm chứng lại vòng 4. State JSON giữ nguyên 2 FAIL gốc vòng 4
  làm dấu vết; chạy lại script (đã vá fallback) sẽ tự kiểm chứng lại và ghi đè thành OK.

## Tx từng vòng (rút gọn, đầy đủ trong state JSON)

- Vòng 1: listUnlock `0x34f6fd0a…aa161b`, unlockL1 `0x96e26b2a…f27622`, unlockL2 `0xd5c7013d…93a881`, buyFull `0x8c5f7587…64988e`, listAuction `0x3d60aa41…5f6f20`, createAuction `0x6a60645c…7f83d2`, bid_bidder2 `0x384d6757…4ab06b`, bid_deployer `0x0fa449ec…fad826`, closeAuction `0x9bbfd9c3…188fb5`, settle `0xfc3a6b54…7face1`, refund_bidder2 `0xc7a4d941…86ef58`, refund_deployer `0xebf0dcef…15aa4d`
- Vòng 2: listUnlock `0xf9ce891f…8896b2`, unlockL1 `0x339f6687…7d6fb3`, unlockL2 `0x65f5d7ac…c4915c`, buyFull `0x4cced36f…9e49c7`, listAuction `0x547f0566…9ba115`, createAuction `0x4d5c11a5…62115f`, bid_bidder2 `0xddf52f82…108a6c`, bid_deployer `0x1720f245…0ad466`, closeAuction `0x353fce36…41bbdb`, settle `0xbaad3b8b…e0ba02`, refund_bidder2 `0x28959478…ec1232`, refund_deployer `0xb30b4049…e0e37b`
- Vòng 3: listUnlock `0x4f5585a3…525bf4`, unlockL1 `0x87430ae9…1151f0`, unlockL2 `0xabbe557f…59fc10`, buyFull `0x8e289971…128947`, listAuction `0x363e9e6d…9d8ec2`, createAuction `0xd09b07a3…58c8d5`, bid_bidder2 `0x5dadd806…756953`, bid_deployer `0x2cec96d6…edf433`, closeAuction `0xa5de4fd8…762a03`, settle `0xd9cab646…99c7ea`, refund_bidder2 `0xfb94dfd6…135eb0`, refund_deployer `0xa5b1a7ae…26c8f4`
- Vòng 4: listUnlock `0xc821b708…29df9d`, unlockL1 `0x9b5d8923…310e4c`, unlockL2 `0xe8248f03…30df1f`, buyFull `0xccdec1e1…f5f293`, listAuction `0x25141ca6…ca26ed`, createAuction `0xc4b54d6b…172b63`, bid_bidder2 `0xee04ca08…248ab3`, bid_deployer `0x886dfb78…311d49`, closeAuction `0x58bf548f…8f479c`, settle `0x9d9830bb…260519`, refund_bidder2 `0xf91f5001…d669f1`, refund_deployer `0x6f44f7fd…0fadba`
  - Ghi chú: 2 check đo số dư vòng 4 từng FAIL do RPC stale (chi tiết mục kiểm chứng lại); state JSON giữ nguyên dấu vết FAIL gốc.
- Vòng 5: listUnlock `0x53bb6ef0…a41207`, unlockL1 `0x52b924f3…9077b1`, unlockL2 `0xe67011b1…531093`, buyFull `0x23737b6e…db4da5`, listAuction `0x422d950f…747011`, createAuction `0xa5f544d0…34861d`, bid_bidder2 `0x541ef810…044b82`, bid_deployer `0x16376f77…4624be`, closeAuction `0xd6410728…aefd80`, settle `0xd42148cb…e7915f`, refund_bidder2 `0xb0948ffc…1c134b`, refund_deployer `0xbd472e7b…fc9df9`
- Vòng 6: listUnlock `0x2b7dc2d3…daff1d`, unlockL1 `0x55c01518…bbe7f8`, unlockL2 `0x09740cd0…2f9188`, buyFull `0x9c833497…831dfe`, listAuction `0xe9a601eb…74a0c5`, createAuction `0x8a76525e…ac3b18`, bid_bidder2 `0x96497735…cb2b81`, bid_deployer `0x5440d6f3…ad47e5`, closeAuction `0xbab08f39…84ec5f`, settle `0x2556478b…7f5e03`, refund_bidder2 `0x0b825525…80f323`, refund_deployer `0x4d9cda78…8753bf`
- Vòng 7: listUnlock `0x9cfcc72d…59997b`, unlockL1 `0xcb70e87f…c35eee`, unlockL2 `0x4ce03cb1…63910d`, buyFull `0x1602dcd2…485639`, listAuction `0xbf9764a8…b6ed7c`, createAuction `0xb7f9eccc…b3c2a6`, bid_bidder2 `0x168c84d2…219594`, bid_deployer `0x95aaa095…5d0900`, closeAuction `0x187cc4b7…9a90f5`, settle `0x2c2bd40a…122f8b`, refund_bidder2 `0x1a348900…a8a41a`, refund_deployer `0x547364c0…71e14d`
- Vòng 8: listUnlock `0xf4bc4aae…686e97`, unlockL1 `0x4aff0c5d…2a5a86`, unlockL2 `0xbf3a1b49…172760`, buyFull `0x9ec25fb5…9f47ba`, listAuction `0x633dbb8b…8aa85e`, createAuction `0xf6419fdb…7b4c2e`, bid_bidder2 `0xedd97e02…38100d`, bid_deployer `0x6b9309be…f39799`, closeAuction `0xdd21ef9a…f8cf96`, settle `0x6b6db7a2…6c83d5`, refund_bidder2 `0x86672add…c842d9`, refund_deployer `0x0a698011…6ccd18`
- Vòng 9: listUnlock `0x139acbb1…9c3398`, unlockL1 `0x226047da…131ca9`, unlockL2 `0x8411ff4a…1ade75`, buyFull `0x20f7f434…6fb7c0`, listAuction `0x53ec3da8…68d00d`, createAuction `0x61aeefa7…1e0c2c`, bid_bidder2 `0x8080096d…f771ba`, bid_deployer `0x63472bdc…a90fbf`, closeAuction `0x2cd020c7…69db19`, settle `0xc30bacfe…a30f32`, refund_bidder2 `0x0f8843d8…a126fe`, refund_deployer `0xd8cc160c…285447`
- Vòng 10: listUnlock `0x3882c48e…65f713`, unlockL1 `0x9bc8a9d8…61dbc3`, unlockL2 `0x2dfbdb79…798716`, buyFull `0xac87c061…42a470`, listAuction `0x073c7f9c…ae4c18`, createAuction `0x92be59ce…e5cf0c`, bid_bidder2 `0x5f05244d…21317e`, bid_deployer `0xf936f81f…14b462`, closeAuction `0xdeeda049…ea9061`, settle `0x315fc234…6d355d`, refund_bidder2 `0x050659e0…4cec55`, refund_deployer `0x4e4ae6ed…e7236e`
