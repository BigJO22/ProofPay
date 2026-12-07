# ProofPay

**ProofPay is a blockchain-powered escrow application for freelance payments.** It helps clients and freelancers work with clearly defined agreements, delivery deadlines, evidence submission, and payment outcomes enforced by a smart contract.

🌐 **Live application:** https://proof-pay-opal.vercel.app/  
📦 **Repository:** https://github.com/BigJO22/ProofPay

> **Network notice:** ProofPay is currently deployed on **X Layer Testnet** and uses test tokens for demonstration. It is a testnet project, not a production payment service. The smart contracts have not been represented as independently audited.

## The problem

Freelance payments can create uncertainty for both sides. Clients may hesitate to pay before work is delivered, while freelancers may worry about completing work without receiving payment.

ProofPay demonstrates an escrow-based workflow in which the agreed token amount is held by a smart contract and released according to the agreement rules.

## How it works

1. A client creates an agreement with a freelancer, token amount, terms hash, and delivery deadline.
2. The client funds the agreement through the escrow contract.
3. The freelancer submits a hash representing delivery evidence.
4. The client can approve the work and release the payment.
5. If the submission deadline passes while the agreement is still funded, the client can request a refund.
6. If a submitted agreement is disputed, an authorized arbitrator can resolve it by allocating the escrowed amount between the freelancer and client.
7. If the client does not act during the review period, the freelancer can claim payment after the review period expires.

## Features

- Wallet authentication with MetaMask and OKX Wallet.
- Agreement-based escrow for freelance payments.
- Delivery evidence submission.
- Client approval and payment release.
- Refund path for missed delivery deadlines.
- Dispute escalation and arbitrator-based split resolution.
- Dashboard views for agreements, payments, and transaction activity.
- On-chain agreement state and event tracking.

## Technology

- **Frontend:** React, TypeScript, Vite
- **Wallet / blockchain interaction:** viem
- **Authentication:** Supabase Web3 authentication
- **Smart contracts:** Solidity 0.8.28
- **Contract development:** Hardhat
- **Contract libraries:** OpenZeppelin Contracts
- **Network:** X Layer Testnet

## Deployment details

| Item | Value |
| --- | --- |
| Network | X Layer Testnet |
| Chain ID | `1952` |
| Native gas token | OKB |
| Escrow contract | `0xeaFa831805d70A7126C99e393d91B02a73831576` |
| Test token (mUSDT) | `0x646c05d829444d196F92b22A76Cba3D2bCE792AA` |
| Token decimals | 6 |

Use a wallet configured for X Layer Testnet when interacting with the deployed contracts. Only use test tokens in this demonstration environment.

## Run the frontend locally

Requirements: Node.js and npm.

1. Clone the repository:

   ```bash
   git clone https://github.com/BigJO22/ProofPay.git
   cd ProofPay/frontend
   ```

2. Install dependencies:

   ```bash
   npm install
   ```

3. Create a `.env` file in the `frontend` directory with the Supabase project settings:

   ```env
   VITE_SUPABASE_URL=your_supabase_project_url
   VITE_SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_key
   ```

   Do not commit private keys, service-role keys, wallet seed phrases, or other secrets.

4. Start the development server:

   ```bash
   npm run dev
   ```

5. Create a production build:

   ```bash
   npm run build
   ```

Supabase Web3 authentication must be configured for the local development origin and the deployed application URL in the Supabase dashboard.

## Smart contracts

The Solidity contracts are in `chain/contracts`, including:

- `ProofPayEscrow.sol` — escrow agreements, funding, evidence submission, release, refunds, and dispute resolution.
- `MockUSDT.sol` — test token used for the testnet demonstration.

To install the chain project dependencies:

```bash
cd chain
npm install
```

The repository uses Hardhat 3. Refer to the Hardhat configuration and tests in the `chain` directory for the configured development and test commands.

## Important security and usage notes

- This deployment is for testnet evaluation and experimentation only.
- The test token has no intended real-world monetary value.
- Do not send real funds to the test contracts.
- Smart contracts can contain bugs. This project should not be treated as audited or production-ready.
- Keep private keys and wallet recovery phrases secret. Never put them in source code or environment files committed to Git.

## License

This project is distributed under the MIT License. See [LICENSE](./LICENSE).
