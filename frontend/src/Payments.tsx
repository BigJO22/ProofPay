import { useCallback, useEffect, useState } from 'react'
import { createPublicClient, formatUnits, http, type Address } from 'viem'
import {
  xLayerTestnet,
  ESCROW_ADDRESS,
  escrowAbi,
} from './lib/contracts'

type PaymentAgreement = {
  id: bigint
  client: Address
  freelancer: Address
  amount: bigint
  deadline: bigint
  status: number
}

const statusLabels = [
  'Funded',
  'Submitted',
  'Disputed',
  'Released',
  'Refunded',
  'Split Resolved',
]

const publicClient = createPublicClient({
  chain: xLayerTestnet,
  transport: http(),
})

function shortAddress(value: string) {
  return `${value.slice(0, 6)}...${value.slice(-4)}`
}

export default function Payments() {
  const [items, setItems] = useState<PaymentAgreement[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadPayments = useCallback(async () => {
    try {
      setLoading(true)
      setError('')

      const nextId = await publicClient.readContract({
        address: ESCROW_ADDRESS,
        abi: escrowAbi,
        functionName: 'nextAgreementId',
      })

      const records = await Promise.all(
        Array.from({ length: Math.max(0, Number(nextId) - 1) }, async (_, index) => {
          const id = BigInt(index + 1)
          const agreement = await publicClient.readContract({
            address: ESCROW_ADDRESS,
            abi: escrowAbi,
            functionName: 'agreements',
            args: [id],
          })

          return {
            id,
            client: agreement[0],
            freelancer: agreement[1],
            amount: agreement[4],
            deadline: agreement[5],
            status: Number(agreement[8]),
          }
        }),
      )

      setItems(records.reverse())
    } catch (e: any) {
      console.error('Unable to load payment records:', e)
      setError(e?.shortMessage || e?.message || 'Unable to load payment records from X Layer Testnet.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadPayments()
  }, [loadPayments])

  const totalSecured = items
    .filter((item) => item.status === 0 || item.status === 1 || item.status === 2)
    .reduce((sum, item) => sum + item.amount, 0n)

  const totalReleased = items
    .filter((item) => item.status === 3)
    .reduce((sum, item) => sum + item.amount, 0n)

  return (
    <div className="payment-workspace">
      <div className="dashboard-welcome">
        <div>
          <span className="eyebrow">ON-CHAIN PAYMENT OVERVIEW</span>
          <h1>Payments</h1>
          <p>Payment amounts and settlement states read directly from the X Layer Testnet escrow contract.</p>
        </div>
        <button className="button button-primary" onClick={() => void loadPayments()} disabled={loading}>
          {loading ? 'Refreshing...' : 'Refresh'}
        </button>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <span>Agreements</span>
          <h2>{items.length}</h2>
          <small>Records in the escrow contract</small>
        </div>
        <div className="stat-card">
          <span>Currently in escrow</span>
          <h2>{formatUnits(totalSecured, 6)} mUSDT</h2>
          <small>Funded, submitted or disputed</small>
        </div>
        <div className="stat-card">
          <span>Released</span>
          <h2>{formatUnits(totalReleased, 6)} mUSDT</h2>
          <small>Agreements marked as released</small>
        </div>
      </div>

      {error && <div className="stat-card" role="alert">{error}</div>}

      {loading ? (
        <div className="stat-card">Loading payment records from X Layer Testnet...</div>
      ) : items.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">◇</div>
          <h3>No payment records yet</h3>
          <p>When agreements are created on the escrow contract, their payment details will appear here.</p>
        </div>
      ) : (
        <div className="stat-card" style={{ overflowX: 'auto' }}>
          <div className="section-heading">
            <div>
              <h2>Payment records</h2>
              <p>Amounts are test mUSDT on X Layer Testnet.</p>
            </div>
          </div>
          <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 650 }}>
            <thead>
              <tr>
                <th style={{ textAlign: 'left', padding: 12 }}>Agreement</th>
                <th style={{ textAlign: 'left', padding: 12 }}>Client</th>
                <th style={{ textAlign: 'left', padding: 12 }}>Freelancer</th>
                <th style={{ textAlign: 'left', padding: 12 }}>Amount</th>
                <th style={{ textAlign: 'left', padding: 12 }}>Status</th>
                <th style={{ textAlign: 'left', padding: 12 }}>Deadline</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id.toString()}>
                  <td style={{ padding: 12 }}>#{item.id.toString()}</td>
                  <td style={{ padding: 12 }} title={item.client}>{shortAddress(item.client)}</td>
                  <td style={{ padding: 12 }} title={item.freelancer}>{shortAddress(item.freelancer)}</td>
                  <td style={{ padding: 12 }}>{formatUnits(item.amount, 6)} mUSDT</td>
                  <td style={{ padding: 12 }}>{statusLabels[item.status] ?? 'Unknown'}</td>
                  <td style={{ padding: 12 }}>{new Date(Number(item.deadline) * 1000).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p style={{ marginTop: 16, fontSize: 12, opacity: 0.7 }}>
        Read-only overview. Payment release, refund and dispute actions are handled through the agreement workflow and smart contract.
      </p>
    </div>
  )
}
