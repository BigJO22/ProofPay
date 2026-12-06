import { useState, useEffect } from 'react'
import {
  createPublicClient,
  createWalletClient,
  custom,
  http,
  isAddress,
  keccak256,
  parseUnits,
  toBytes,
  type Address,
} from 'viem'

import {
  xLayerTestnet,
  ESCROW_ADDRESS,
  TOKEN_ADDRESS,
  escrowAbi,
  tokenAbi,
} from './lib/contracts'

export default function AgreementWorkspace() {
  const [freelancer, setFreelancer] = useState('')
  const [amount, setAmount] = useState('')
  const [deadline, setDeadline] = useState('')
  const [terms, setTerms] = useState('')
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const [transactionHash, setTransactionHash] = useState('')

  const [walletAddress, setWalletAddress] = useState<Address | null>(null)
  const [agreements, setAgreements] = useState<any[]>([])
  const [loadingAgreements, setLoadingAgreements] = useState(false)

  async function loadAgreements() {
    try {
      setLoadingAgreements(true)

      const publicClient = createPublicClient({
        chain: xLayerTestnet,
        transport: http(),
      })

      const ethereum = (window as any).ethereum

      let account: Address | null = null

      if (ethereum) {
        const accounts = await ethereum.request({
          method: 'eth_accounts',
        })

        if (accounts?.length) {
          account = accounts[0] as Address
          setWalletAddress(account)
        } else {
          setWalletAddress(null)
        }
      }

      const nextId = await publicClient.readContract({
        address: ESCROW_ADDRESS,
        abi: escrowAbi,
        functionName: 'nextAgreementId',
      })

      const results = await Promise.all(
        Array.from(
          { length: Number(nextId) - 1 },
          async (_, index) => {
            const id = BigInt(index + 1)

            const agreement = await publicClient.readContract({
              address: ESCROW_ADDRESS,
              abi: escrowAbi,
              functionName: 'agreements',
              args: [id],
            })

            const [
              client,
              freelancerAddress,
              token,
              termsHash,
              agreementAmount,
              agreementDeadline,
              reviewDeadline,
              evidenceHash,
              agreementStatus,
            ] = agreement

            return {
              id,
              client,
              freelancer: freelancerAddress,
              token,
              termsHash,
              amount: agreementAmount,
              deadline: agreementDeadline,
              reviewDeadline,
              evidenceHash,
              status: Number(agreementStatus),
            }
          },
        ),
      )

      console.log('Next agreement ID:', nextId.toString())
      console.log('Escrow contract:', ESCROW_ADDRESS)
      console.log('Connected wallet:', account)
      console.log('Agreements retrieved:', results)

      setAgreements(results)
      setStatus('')
    } catch (error) {
      console.error('Could not load agreements:', error)
      setStatus('Unable to load agreements from X Layer Testnet.')
    } finally {
      setLoadingAgreements(false)
    }
  }

  useEffect(() => {
    loadAgreements()
  }, [])

  async function createAgreement() {
    const ethereum = (window as any).ethereum

    if (!ethereum) {
      setStatus('Please install or unlock OKX Wallet or MetaMask.')
      return
    }

    if (!isAddress(freelancer)) {
      setStatus('Enter a valid freelancer wallet address.')
      return
    }

    if (!amount || Number(amount) <= 0) {
      setStatus('Enter a valid agreement amount.')
      return
    }

    if (!deadline || new Date(deadline).getTime() <= Date.now()) {
      setStatus('Choose a future deadline.')
      return
    }

    if (!terms.trim()) {
      setStatus('Enter the agreement terms.')
      return
    }

    try {
      setBusy(true)
      setStatus('Connecting to your wallet...')
      setTransactionHash('')

      const accounts = await ethereum.request({
        method: 'eth_requestAccounts',
      })

      if (!accounts?.length) {
        throw new Error('No wallet account selected.')
      }

      const account = accounts[0] as Address

      let chainId = await ethereum.request({
        method: 'eth_chainId',
      })

      if (chainId !== '0x7a0') {
        setStatus('Requesting X Layer Testnet...')

        await ethereum.request({
          method: 'wallet_switchEthereumChain',
          params: [{ chainId: '0x7a0' }],
        })

        chainId = await ethereum.request({
          method: 'eth_chainId',
        })

        if (chainId !== '0x7a0') {
          throw new Error('Please switch your wallet to X Layer Testnet.')
        }
      }

      const walletClient = createWalletClient({
        account,
        chain: xLayerTestnet,
        transport: custom(ethereum),
      })

      const publicClient = createPublicClient({
        chain: xLayerTestnet,
        transport: http(),
      })

      const tokenAmount = parseUnits(amount, 6)
      const termsHash = keccak256(toBytes(terms))

      const deadlineTimestamp = BigInt(
        Math.floor(new Date(deadline).getTime() / 1000),
      )

      // Mint test tokens.
      setStatus('Minting test mUSDT...')

      const mintHash = await walletClient.writeContract({
        address: TOKEN_ADDRESS,
        abi: tokenAbi,
        functionName: 'mint',
        args: [account, tokenAmount],
      })

      await publicClient.waitForTransactionReceipt({
        hash: mintHash,
      })

      // Approve escrow deposit.
      setStatus('Approving escrow deposit...')

      const approvalHash = await walletClient.writeContract({
        address: TOKEN_ADDRESS,
        abi: tokenAbi,
        functionName: 'approve',
        args: [ESCROW_ADDRESS, tokenAmount],
      })

      await publicClient.waitForTransactionReceipt({
        hash: approvalHash,
      })

      // Create and fund agreement.
      setStatus('Creating and funding your agreement...')

      const createHash = await walletClient.writeContract({
        address: ESCROW_ADDRESS,
        abi: escrowAbi,
        functionName: 'createAgreement',
        args: [
          freelancer as Address,
          TOKEN_ADDRESS,
          tokenAmount,
          termsHash,
          deadlineTimestamp,
        ],
      })

      setTransactionHash(createHash)

      await publicClient.waitForTransactionReceipt({
        hash: createHash,
      })

      setStatus(
        'Agreement created and funded successfully on X Layer Testnet!',
      )

      setFreelancer('')
      setAmount('')
      setDeadline('')
      setTerms('')

      await loadAgreements()
    } catch (error: any) {
      console.error('Agreement creation failed:', error)

      setStatus(
        error?.shortMessage ||
          error?.message ||
          'Something went wrong while creating the agreement.',
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="agreement-workspace">
      {/* Existing Agreements */}
      <div className="dashboard-welcome">
        <div>
          <span className="eyebrow">YOUR ESCROW ACTIVITY</span>
          <h2>Existing Agreements</h2>
          <p>Agreements stored on X Layer Testnet.</p>
        </div>

        <button
          className="button button-primary"
          onClick={loadAgreements}
          disabled={loadingAgreements}
        >
          {loadingAgreements ? 'Refreshing...' : 'Refresh'}
        </button>
      </div>

      {loadingAgreements ? (
        <p>Loading agreements...</p>
      ) : agreements.length === 0 ? (
        <div className="stat-card">
          No agreements found on the escrow contract.

          {walletAddress && (
            <p>Connected wallet: {walletAddress}</p>
          )}
        </div>
      ) : (
        <div>
          {agreements.map((agreement: any) => (
            <div
              className="stat-card"
              key={agreement.id.toString()}
              style={{ marginBottom: 16 }}
            >
              <h3>Agreement #{agreement.id.toString()}</h3>

              <p>Client: {agreement.client}</p>

              <p>Freelancer: {agreement.freelancer}</p>

              <p>
                Amount:{' '}
                {Number(agreement.amount) / 1_000_000} mUSDT
              </p>

              <p>
                Deadline:{' '}
                {new Date(
                  Number(agreement.deadline) * 1000,
                ).toLocaleString()}
              </p>

              <p>
                Status:{' '}
                {
                  [
                    'Funded',
                    'Submitted',
                    'Disputed',
                    'Released',
                    'Refunded',
                    'Split Resolved',
                  ][agreement.status] ?? 'Unknown'
                }
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Create Agreement Form */}
      <div className="dashboard-welcome">
        <div>
          <span className="eyebrow">ON-CHAIN ESCROW</span>
          <h1>Create an agreement</h1>
          <p>
            Set the payment terms and secure the funds before work begins.
          </p>
        </div>
      </div>

      <div className="stat-card" style={{ maxWidth: 720 }}>
        <div style={{ marginBottom: 22 }}>
          <strong>Freelancer wallet address</strong>

          <input
            value={freelancer}
            onChange={(e) => setFreelancer(e.target.value)}
            placeholder="0x..."
            style={inputStyle}
          />
        </div>

        <div style={{ marginBottom: 22 }}>
          <strong>Payment amount (mUSDT)</strong>

          <input
            type="number"
            min="0"
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="e.g. 25"
            style={inputStyle}
          />
        </div>

        <div style={{ marginBottom: 22 }}>
          <strong>Completion deadline</strong>

          <input
            type="datetime-local"
            value={deadline}
            onChange={(e) => setDeadline(e.target.value)}
            style={inputStyle}
          />
        </div>

        <div style={{ marginBottom: 22 }}>
          <strong>Agreement terms and deliverables</strong>

          <textarea
            value={terms}
            onChange={(e) => setTerms(e.target.value)}
            placeholder="Describe the work, deliverables and conditions for payment..."
            rows={6}
            style={{ ...inputStyle, resize: 'vertical' }}
          />
        </div>

        <div
          style={{
            padding: 14,
            background: '#eff6ff',
            borderRadius: 10,
            marginBottom: 20,
            color: '#1e40af',
            fontSize: 13,
          }}
        >
          Testnet notice: this demonstration uses test mUSDT, not real USDT.
          Creating an agreement will mint test tokens, approve the escrow
          contract and submit an on-chain transaction. Your wallet will ask
          you to approve each transaction.
        </div>

        <button
          className="button button-primary"
          onClick={createAgreement}
          disabled={busy}
        >
          {busy ? 'Processing...' : 'Create and fund agreement'}
        </button>

        {status && (
          <p style={{ marginTop: 18, overflowWrap: 'anywhere' }}>
            {status}
          </p>
        )}

        {transactionHash && (
          <p style={{ marginTop: 10, overflowWrap: 'anywhere' }}>
            Transaction: {transactionHash}
          </p>
        )}
      </div>
    </div>
  )
}

const inputStyle: React.CSSProperties = {
  display: 'block',
  width: '100%',
  boxSizing: 'border-box',
  padding: '12px 14px',
  marginTop: 8,
  border: '1px solid #dbe3ef',
  borderRadius: 8,
  fontSize: 14,
  fontFamily: 'inherit',
}