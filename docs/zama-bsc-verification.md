# Kiểm chứng Zama FHEVM trên BSC testnet

Ngày kiểm chứng: 17/12/2026. Chỉ dùng nguồn chính thức zama.org / docs.zama.org / repo chính thức zama-ai.

## Kết luận

Zama Protocol **đã live trên BNB Smart Chain testnet** (thông báo 15/12/2026), mainnet dự kiến Q1/2027. Build bằng cùng Solidity/SDK tooling như Ethereum. FHE thật khả dụng cho hackathon, không cần simulation.

## Nguồn chính thức

1. Zama Season 6 announcement (zama.org, 15/12/2026, cập nhật 16/12/2026):
   https://www.zama.org/post/zama-developer-program-mainnet-season-6-build-confidential-finance-on-bnb-chain
   - Track Zama của BNB Privacy Hackathon, 10.000 cUSDT, tối đa 5 winner, hạn 15/01/2027.
   - Yêu cầu: app chạy trên BSC testnet, code contract + frontend, demo web, tài liệu, video 3 phút, thread X.
   - Workshop 22/12/2026 11:00 CET (17:00 giờ VN).
   - Bonus pool 10.000 cUSDT cho người đã nộp season trước, thắng bất kỳ track nào với dự án tích hợp Zama, cùng GitHub.

2. Protocol addresses / Chains and RPC (docs.zama.org):
   https://docs.zama.org/protocol/solidity-guides/foundry/reference/chains-and-rpc
   - BSC testnet: alias `bnb_smart_chain_testnet`, **chain ID 97**, group `testnet`.
   - Relayer testnet: https://relayer.testnet.zama.org
   - Địa chỉ lõi BSC testnet:
     - ACL: `0x9Adac873Ae2f737AF011f0778305Cff0B220ac36`
     - FHEVM Executor: `0x24f6bBCd97E2FE90E43cb9C32B89A9828d8Ece08`
     - Input Verifier: `0xDd378841F0125656b97818d9d371e1027Df4c424`
     - KMS Verifier: `0x1F7CAD0c05fDED5F988683AdfDB4F242b310cdcB`
     - Protocol Config: `0xC320dd3d4e15D8E4c20dff42fE09Aa936A88b3ED`
     - Decryption (gateway): `0x5D8BD78e2ea6bbE41f26dFe9fdaEAa349e077478`
     - Input Verification (gateway): `0x483b9dE06E4E4C7D35CCf5837A1668487406D955`
   - Confidential token registry (link từ bài Season 6, testnet.bscscan.com):
     `0x84c5B9669b1BA109D31096c64AFEF1473Ac4Db43`
     (Trang BscScan trả 403 khi fetch tự động 17/12/2026; địa chỉ lấy từ link chính thức trong bài Zama, chưa đọc được nội dung trang.)

3. Quickstart Solidity (docs.zama.org):
   https://docs.zama.org/protocol/solidity-guides/foundry/quickstart
   - `import {FHE, euint32, externalEuint32} from "@fhevm/solidity/lib/FHE.sol";`
   - `import {ZamaMultiChainConfig} from "@fhevm/solidity/config/ZamaConfig.sol";`
   - `FHE.fromExternal(input, proof)`, `FHE.add`, `FHE.allowThis`, `FHE.makePubliclyDecryptable`.
   - solc 0.8.24+, evm cancun.

4. Hardhat template chính thức: https://github.com/zama-ai/fhevm-hardhat-template
   - Hardhat 3, Viem, `@fhevm/hardhat-plugin-v3`, Node 22+.
   - Contract kế thừa `ZamaMultiChainConfig` deploy được mọi mạng FHEVM hỗ trợ không sửa code.

5. SDK: `@zama-fhe/sdk` (mới, thay `@zama-fhe/relayer-sdk` đã deprecated từ 06/11/2026).
   Preset `bscTestnet` chain ID 97 trong `@zama-fhe/sdk/chains`; relayer testnet không cần API key.

## Phiên bản đã cài và kiểm chứng cục bộ 17/12/2026

- `@fhevm/solidity` 0.14.9 (dist-tag next; latest là 0.13.4 — bản 0.14.9 chứa config BSC testnet chain 97 trong `ZamaConfig.sol`, đã đọc trực tiếp trong node_modules).
- `@fhevm/hardhat-plugin-v3` 0.14.2, Hardhat 3.25, solc 0.8.27, evm cancun.
- API đã dùng thật trong contract: `FHE.fromExternal(externalEuint64, proof)`, `FHE.gt`, `FHE.select`, `FHE.asEuint64(uint64)`, `FHE.allow`, `FHE.allowThis`, `FHE.makePubliclyDecryptable`.
- Test cục bộ chạy trên FHEVM cleartext/mock stack của plugin (chain 31337), **chưa deploy BSC testnet**.

## RPC BSC testnet

Hardhat config dùng mặc định `https://data-seed-prebsc-1-s1.binance.org:8545` (endpoint công khai quen thuộc của BNB Chain testnet), ghi đè bằng env `BSC_TESTNET_RPC_URL`. Chưa kiểm chứng live RPC trong lượt này vì chưa deploy.

## Điểm chưa kiểm chứng / cần làm tiếp

- Deploy thật lên BSC testnet (cần ví phụ testnet có tBNB faucet, không dùng ví chính của Le).
- Mã hoá bid từ frontend bằng `@zama-fhe/sdk` preset bscTestnet + relayer testnet.
- Xác minh chữ ký KMS on-chain khi settle (v1 verify off-chain qua public decryption).
- cUSDCMock `0xbD875FBC6048461f703691793049Da082CeF9e78` / USDCMock `0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC` — verified on-chain 20/12/2026 (name/symbol/6 decimals/rate 1/underlying), mint+wrap evidence in docs/CUSDC.md.
