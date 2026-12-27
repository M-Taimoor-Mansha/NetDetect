# NetDetect Voluntary Donations & Support Architecture

> **Status:** Implemented (Frontend Option A — Static, Privacy-First)  
> **Configuration Source:** `src/features/donations/config/donationConfig.ts`

NetDetect is a free, registration-free internet diagnostics platform. Voluntary donations help fund independent engineering, hosting, and ongoing maintenance. Donating is completely optional and never unlocks higher diagnostic scores, hardware ratings, or hidden features.

---

## 1. External USD Support (Buy Me a Coffee)

- **Provider:** Buy Me a Coffee (`https://buymeacoffee.com/itstaimoor`)
- **Integration Model:** Direct external anchor link (`target="_blank" rel="noopener noreferrer"`).
- **Security & Privacy Boundaries:**
  - NetDetect does **not** embed third-party payment scripts, checkout iframes, or tracking widgets.
  - NetDetect does **not** collect, process, or store credit card numbers, billing addresses, or Stripe credentials.
  - All USD payment processing, receipts, and tax/compliance handling occur externally on Buy Me a Coffee / Stripe under their own privacy policies and terms.
  - Clicking the donation link does not record or confirm payment completion inside NetDetect.

---

## 2. Cryptocurrency Donations

NetDetect publishes static, client-side receiving addresses in `src/features/donations/config/donationConfig.ts` for the following five supplied asset/network combinations:

| Asset | Network | Receiving Address |
| :--- | :--- | :--- |
| **USDT** | BNB Smart Chain (BEP20) | `0x4ed1468fce86a8464c5120d1b3269a9e4ed40707` |
| **USDC** | BNB Smart Chain (BEP20) | `0x4ed1468fce86a8464c5120d1b3269a9e4ed40707` |
| **ETH** | Ethereum Mainnet (ERC20) | `0x4ed1468fce86a8464c5120d1b3269a9e4ed40707` |
| **BTC** | Bitcoin Mainnet (Native) | `15awqbKd6W3TKmkLZX2auyExcivP2vfVb9` |
| **XMR** | Monero Mainnet (Native) | `8AxvcmSurRZ1rewev7u8sFZd5FbBYKhah434W6f3gXdJM45NsTTtYz4GSTMPqxARcuRo6mq1idjQCHcNcVHrwXphSBSiL29` |

### Key Safeguards

1. **Local QR Generation:** QR codes are generated 100% locally in the browser using the `qrcode` library as inline `<svg>` elements encoding only the raw receiving address. Receiving addresses are never sent to external QR APIs.
2. **Syntactic Format Checks Only:** `validateCryptoAddressFormat()` performs basic syntactic sanity checks (EVM hex, Bitcoin Base58/Bech32, Monero Base58). This is **not** proof of wallet ownership or on-chain verification.
3. **Irreversibility & Network Warning:** Always verify the cryptocurrency, receiving address, and blockchain network before sending. Transactions are generally irreversible, and sending funds through an unsupported network or to an incorrect address may result in permanent loss.
4. **Public Ledger vs. Monero:** Bitcoin, Ethereum, and BNB Smart Chain transactions are recorded on public blockchains. Monero (XMR) provides privacy-enhancing ledger mechanics by design, though wallet software and network-level metadata remain the sender's responsibility.
5. **No Backend Monitoring:** NetDetect does not run blockchain indexers, webhooks, or donor databases.
