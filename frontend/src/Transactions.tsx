import { useCallback, useEffect, useState } from 'react'
import {
  createPublicClient,
  formatUnits,
  http,
  parseAbiItem,
  type Log,
} from 'viem'
import { ESCROW_ADDRESS, TOKEN_ADDRESS, xLayerTestnet } from './lib/contracts'
import './Transactions.css'

type Activity = {
  id: string
  agreementId: string
  type: string
  amount: bigint | null
  actor: string
  hash: string
  timestamp: number | null
  blockNumber: bigint
}

const publicClient = createPublicClient({
  chain: xLayerTestnet,
  transport: http(xLayerTestnet.rpcUrls.default.http[0]),
})

const eventDefinitions = [
  {
    type: 'Agreement funded',
    abi: parseAbiItem('event AgreementCreated(uint256 indexed agreementId, address indexed client, address indexed freelancer, address token, bytes32 termsHash, uint256 amount, uint64 deadline)'),
    amountKey: 'amount',
    actorKey: 'client',
  },
  {
    type: 'Evidence submitted',
    abi: parseAbiItem('event EvidenceSubmitted(uint256 indexed agreementId, bytes32 evidenceHash, uint64 reviewDeadline)'),
    amountKey: null,
    actorKey: null,
  },
  {
    type: 'Dispute raised',
    abi: parseAbiItem('event DisputeRaised(uint256 indexed agreementId, address indexed raisedBy)'),
    amountKey: null,
    actorKey: 'raisedBy',
  },
  {
    type: 'Payment released',
    abi: parseAbiItem('event PaymentReleased(uint256 indexed agreementId, address indexed freelancer, uint256 amount)'),
    amountKey: 'amount',
    actorKey: 'freelancer',
  },
  {
    type: 'Refund issued',
    abi: parseAbiItem('event RefundIssued(uint256 indexed agreementId, address indexed client, uint256 amount)'),
    amountKey: 'amount',
    actorKey: 'client',
  },
  {
    type: 'Dispute resolved',
    abi: parseAbiItem('event DisputeResolved(uint256 indexed agreementId, uint256 freelancerAmount, uint256 clientAmount)'),
    amountKey: null,
    actorKey: null,
  },
] as const

const MAX_BLOCKS_PER_REQUEST = 100n
const CONCURRENT_BATCHES = 5

function shortAddress(value: string) {
  return `${value.slice(0, 6)}…${value.slice(-4)}`
}

function shortHash(value: string) {
  return `${value.slice(0, 10)}…${value.slice(-8)}`
}

export default function Transactions() {
  const [items, setItems] = useState<Activity[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)

  const loadTransactions = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      const latestBlock = await publicClient.getBlockNumber()

      // Query the latest 100,000 blocks in RPC-safe batches.
      const fromBlock =
        latestBlock > 100_000n ? latestBlock - 100_000n : 0n

      const ranges: { fromBlock: bigint; toBlock: bigint }[] = []

      for (
        let start = fromBlock;
        start <= latestBlock;
        start += MAX_BLOCKS_PER_REQUEST
      ) {
        const end = start + MAX_BLOCKS_PER_REQUEST - 1n

        ranges.push({
          fromBlock: start,
          toBlock: end > latestBlock ? latestBlock : end,
        })
      }

      const allEvents: Activity[] = []

      // Process five small block ranges at a time.
      for (
        let index = 0;
        index < ranges.length;
        index += CONCURRENT_BATCHES
      ) {
        const currentRanges = ranges.slice(
          index,
          index + CONCURRENT_BATCHES,
        )

        const results = await Promise.all(
          currentRanges.map(async ({ fromBlock, toBlock }) => {
            const logs = await publicClient.getLogs({
              address: ESCROW_ADDRESS,
              events: eventDefinitions.map((definition) => definition.abi),
              fromBlock,
              toBlock,
            })

            return logs.flatMap((log) => {
              const decoded = log as Log & {
                eventName?: string
                args?: Record<string, unknown>
              }

              const definition = eventDefinitions.find(
                (item) => item.abi.name === decoded.eventName,
              )

              if (!definition) return []

              const args = decoded.args ?? {}

              const amountValue = definition.amountKey
                ? args[definition.amountKey]
                : null

              const actorValue = definition.actorKey
                ? args[definition.actorKey]
                : null

              return [{
                id: `${log.transactionHash}-${log.logIndex}`,
                agreementId: String(args.agreementId ?? '—'),
                type: definition.type,
                amount:
                  typeof amountValue === 'bigint'
                    ? amountValue
                    : null,
                actor:
                  typeof actorValue === 'string'
                    ? actorValue
                    : '',
                hash: log.transactionHash ?? '',
                timestamp: null,
                blockNumber: log.blockNumber ?? 0n,
              } satisfies Activity]
            })
          }),
        )

        allEvents.push(...results.flat())
      }

      // Retrieve timestamps for blocks containing events.
      const uniqueBlocks = [
        ...new Set(
          allEvents.map((item) => item.blockNumber.toString()),
        ),
      ]

      const blockTimes = new Map<string, number>()

      await Promise.all(
        uniqueBlocks.map(async (blockNumber) => {
          const block = await publicClient.getBlock({
            blockNumber: BigInt(blockNumber),
          })

          blockTimes.set(
            blockNumber,
            Number(block.timestamp),
          )
        }),
      )

      const sorted = allEvents
        .map((item) => ({
          ...item,
          timestamp:
            blockTimes.get(item.blockNumber.toString()) ?? null,
        }))
        .sort((a, b) =>
          a.blockNumber > b.blockNumber
            ? -1
            : a.blockNumber < b.blockNumber
              ? 1
              : 0,
        )

      setItems(sorted)
      setLastUpdated(new Date())
    } catch (err) {
      console.error(
        'Could not load X Layer transactions:',
        err,
      )

      setError(
        err instanceof Error
          ? err.message
          : 'Could not retrieve transaction activity from X Layer.',
      )
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadTransactions()
  }, [loadTransactions])

  return (
    <div className="transactions-page">
      <div className="transactions-heading">
        <div>
          <span className="transactions-eyebrow">
            ON-CHAIN ACTIVITY
          </span>
          <h1>Transactions</h1>
          <p>
            Escrow events recorded by the ProofPay contract on X Layer Testnet.
          </p>
        </div>

        <button
          className="transactions-refresh"
          onClick={() => void loadTransactions()}
          disabled={loading}
        >
          {loading ? 'Refreshing…' : '↻ Refresh'}
        </button>
      </div>

      <div className="transactions-network">
        <span className="transactions-online-dot" />
        X Layer Testnet · Chain ID 1952

        <span className="transactions-contract">
          Contract: {shortAddress(ESCROW_ADDRESS)}
        </span>
      </div>

      {error && (
        <div className="transactions-error" role="alert">
          <strong>Unable to load activity</strong>
          <p>{error}</p>

          <button onClick={() => void loadTransactions()}>
            Try again
          </button>
        </div>
      )}

      <div className="transactions-table-wrap">
        <div className="transactions-table-title">
          <div>
            <h2>Escrow activity</h2>
            <p>
              {items.length} event{items.length === 1 ? '' : 's'} found
            </p>
          </div>

          {lastUpdated && (
            <small>
              Updated {lastUpdated.toLocaleTimeString()}
            </small>
          )}
        </div>

        {loading ? (
          <div className="transactions-empty">
            Loading verified events from X Layer…
          </div>
        ) : !error && items.length === 0 ? (
          <div className="transactions-empty">
            <span className="transactions-empty-icon">◇</span>
            <h3>No transactions found</h3>
            <p>
              Escrow activity will appear here after an agreement
              is created or updated on-chain.
            </p>
          </div>
        ) : (
          <div className="transactions-scroll">
            <table>
              <thead>
                <tr>
                  <th>Activity</th>
                  <th>Agreement</th>
                  <th>Amount</th>
                  <th>Wallet</th>
                  <th>Date</th>
                  <th>Transaction</th>
                </tr>
              </thead>

              <tbody>
                {items.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <span className="transactions-type">
                        {item.type}
                      </span>
                    </td>

                    <td>#{item.agreementId}</td>

                    <td>
                      {item.amount !== null
                        ? `${formatUnits(item.amount, 6)} mUSDT`
                        : '—'}
                    </td>

                    <td>
                      {item.actor
                        ? shortAddress(item.actor)
                        : '—'}
                    </td>

                    <td>
                      {item.timestamp
                        ? new Date(
                            item.timestamp * 1000,
                          ).toLocaleString()
                        : '—'}
                    </td>

                    <td>
                      {item.hash ? (
                        <a
                          href={`https://www.oklink.com/xlayer-test/tx/${item.hash}`}
                          target="_blank"
                          rel="noreferrer"
                          title={item.hash}
                        >
                          {shortHash(item.hash)} ↗
                        </a>
                      ) : (
                        '—'
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <p className="transactions-footnote">
        Amounts are displayed using the six-decimal test token.
        Activity is read from contract events; this initial view
        queries the most recent 100,000 blocks. The token address
        is {shortAddress(TOKEN_ADDRESS)}.
      </p>
    </div>
  )
}
