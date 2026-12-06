import { useEffect, useState } from 'react'
import { supabase } from './lib/supabase'
import './AuthPage.css'

interface AuthPageProps {
  onBack: () => void
}

type EthereumProvider = {
  isMetaMask?: boolean
  isOkxWallet?: boolean
  isOKXWallet?: boolean
  request: (args: {
    method: string
    params?: unknown[]
  }) => Promise<any>
}

type WalletOption = {
  name: string
  provider: EthereumProvider
  icon?: string
}

export default function AuthPage({ onBack }: AuthPageProps) {
  const [wallets, setWallets] = useState<WalletOption[]>([])
  const [loading, setLoading] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    const discovered: WalletOption[] = []

    function addWallet(
      name: string,
      provider: EthereumProvider,
      icon?: string,
    ) {
      if (!provider || discovered.some(w => w.provider === provider)) return

      const existing = discovered.find(w => w.name === name)

      if (existing) return

      discovered.push({ name, provider, icon })
      setWallets([...discovered])
    }

    function handleAnnouncement(event: Event) {
      const detail = (event as CustomEvent).detail
      if (!detail?.provider || !detail?.info) return

      const name = String(detail.info.name || '')
      const rdns = String(detail.info.rdns || '')

      if (/okx|okex/i.test(name + rdns)) {
        addWallet('OKX Wallet', detail.provider, detail.info.icon)
      } else if (/metamask/i.test(name + rdns)) {
        addWallet('MetaMask', detail.provider, detail.info.icon)
      }
    }

    window.addEventListener(
      'eip6963:announceProvider',
      handleAnnouncement,
    )

    window.dispatchEvent(new Event('eip6963:requestProvider'))

    const w = window as any

    const timer = window.setTimeout(() => {
      const injected = w.ethereum

      const providers: EthereumProvider[] =
        injected?.providers ||
        (injected ? [injected] : [])

      for (const provider of providers) {
        if (provider.isOkxWallet || provider.isOKXWallet) {
          addWallet('OKX Wallet', provider)
        } else if (provider.isMetaMask) {
          addWallet('MetaMask', provider)
        }
      }

      if (w.okxwallet) {
        addWallet('OKX Wallet', w.okxwallet)
      }
    }, 500)

    return () => {
      window.clearTimeout(timer)
      window.removeEventListener(
        'eip6963:announceProvider',
        handleAnnouncement,
      )
    }
  }, [])

  async function signInEthereum(wallet: WalletOption) {
    setLoading(wallet.name)
    setMessage('')

    try {
      const accounts = await wallet.provider.request({
        method: 'eth_requestAccounts',
      })

      const address = accounts?.[0]

      if (!address) {
        throw new Error('No wallet account was selected.')
      }

      const { data, error } = await supabase.auth.signInWithWeb3({
        chain: 'ethereum',
        wallet: wallet.provider as any,
        statement:
          'Sign in to ProofPay. This signature does not authorize or execute a payment.',
      })

      if (error) throw error

      if (!data.session) {
        throw new Error('Wallet authentication did not create a session.')
      }

      localStorage.setItem('proofpay_wallet_address', address)
      localStorage.setItem('proofpay_wallet_chain', 'ethereum')
      localStorage.setItem('proofpay_wallet_provider', wallet.name)

      setMessage('Wallet verified. Opening your ProofPay workspace...')
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : 'Wallet sign-in failed. Please try again.',
      )
    } finally {
      setLoading('')
    }
  }

  async function signInSolana() {
    setLoading('Solana')
    setMessage('')

    try {
      const w = window as any
      const wallet = w.phantom?.solana || w.solana

      if (!wallet) {
        throw new Error(
          'No Solana wallet detected. Install Phantom or another Solana wallet.',
        )
      }

      const connection = await wallet.connect()

      const address =
        connection?.publicKey?.toString?.() ||
        wallet.publicKey?.toString?.()

      if (!address) {
        throw new Error('Could not read the connected Solana address.')
      }

      const { data, error } = await supabase.auth.signInWithWeb3({
        chain: 'solana',
        wallet,
        statement:
          'Sign in to ProofPay. This signature does not authorize or execute a payment.',
      })

      if (error) throw error

      if (!data.session) {
        throw new Error('Wallet authentication did not create a session.')
      }

      localStorage.setItem('proofpay_wallet_address', address)
      localStorage.setItem('proofpay_wallet_chain', 'solana')
      localStorage.setItem('proofpay_wallet_provider', 'Solana Wallet')

      setMessage('Solana wallet verified. Opening your workspace...')
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : 'Solana wallet sign-in failed.',
      )
    } finally {
      setLoading('')
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">

        <button className="auth-back" onClick={onBack}>
          ← Back to ProofPay
        </button>

        <div className="auth-brand">
          Proof<span>Pay</span>
        </div>

        <div className="auth-heading">
          <h1>Welcome to ProofPay</h1>
          <p>
            Connect your wallet to create an account or access
            your existing workspace.
          </p>
        </div>

        <div className="wallet-login-options">

          <div className="wallet-section-label">
            EVM WALLETS
          </div>

          {wallets.map(wallet => (
            <button
              className="wallet-option"
              key={wallet.name}
              disabled={Boolean(loading)}
              onClick={() => signInEthereum(wallet)}
            >
              <span className="wallet-icon">
                {wallet.icon ? (
                  <img src={wallet.icon} alt="" />
                ) : (
                  wallet.name === 'MetaMask' ? '🦊' : 'OKX'
                )}
              </span>

              <span className="wallet-option-text">
                <strong>
                  {loading === wallet.name
                    ? 'Waiting for wallet...'
                    : wallet.name}
                </strong>
                <small>Connect securely</small>
              </span>

              <span className="wallet-arrow">→</span>
            </button>
          ))}

          {wallets.length === 0 && (
            <p className="auth-hint">
              No supported Ethereum wallet detected.
              Open ProofPay in your wallet browser or install
              MetaMask or OKX Wallet.
            </p>
          )}

          <div className="wallet-section-label">
            SOLANA
          </div>

          <button
            className="wallet-option"
            disabled={Boolean(loading)}
            onClick={signInSolana}
          >
            <span className="wallet-icon solana-icon">
              ◎
            </span>

            <span className="wallet-option-text">
              <strong>
                {loading === 'Solana'
                  ? 'Waiting for wallet...'
                  : 'Solana Wallet'}
              </strong>
              <small>Connect with Phantom or another Solana wallet</small>
            </span>

            <span className="wallet-arrow">→</span>
          </button>
        </div>

        {message && (
          <div className="auth-message" role="status">
            {message}
          </div>
        )}

        <p className="auth-security">
          Secure wallet authentication. Signing a login message
          does not authorize a payment or transfer funds.
        </p>

      </div>
    </div>
  )
}