import Payments from './Payments'
import Transactions from './Transactions'
import AgreementWorkspace from './AgreementWorkspace'
import { useState, useEffect } from 'react'
import type { Session } from '@supabase/supabase-js'
import './App.css'
import SupportCentre from './SupportCentre'
import AuthPage from './AuthPage'
import { supabase } from './lib/supabase'

function Logo() {
  return (
    <div className="brand">
      <div className="brand-mark">
        <svg viewBox="0 0 40 40" fill="none">
          <path d="M20 3L35 9V19C35 28 29 34 20 38C11 34 5 28 5 19V9L20 3Z" fill="currentColor" opacity=".15"/>
          <path d="M20 5L33 10V19C33 27 27 32 20 35C13 32 7 27 7 19V10L20 5Z" stroke="currentColor" strokeWidth="2"/>
          <path d="M13 20L18 25L28 14" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      </div>
      <span>Proof<span className="brand-blue">Pay</span></span>
    </div>
  )
}

function App() {
  const [page, setPage] = useState('home')
  const [wallet, setWallet] = useState(
  () => localStorage.getItem('proofpay_wallet_address') || ''
)
  const [faqOpen, setFaqOpen] = useState<number | null>(0)
  const [session, setSession] = useState<Session | null>(null)
  const [authLoading, setAuthLoading] = useState(true)

  // Check the user's existing Supabase session and restore the authenticated wallet.
  useEffect(() => {
    let mounted = true

    supabase.auth.getSession().then(({ data, error }) => {
      if (!mounted) return

      if (error) {
        console.error('Session error:', error.message)
      }

      setSession(data.session)
      setAuthLoading(false)

      if (data.session) {
        setWallet(localStorage.getItem('proofpay_wallet_address') || '')
        setPage('dashboard')
      } else {
        setWallet('')
      }
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, newSession) => {
      if (!mounted) return

      setSession(newSession)

      if (newSession) {
        setWallet(localStorage.getItem('proofpay_wallet_address') || '')
        setPage('dashboard')
      } else {
        setWallet('')
        setPage('home')
      }
    })

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [])

  // Send visitors to login before opening the application.
  function openApp() {
    setPage(session ? 'dashboard' : 'auth')
  }

  // Sign out the current user.
  async function logout() {
  localStorage.removeItem('proofpay_wallet_address')
  localStorage.removeItem('proofpay_wallet_chain')
  localStorage.removeItem('proofpay_wallet_provider')

  setWallet('')

  const { error } = await supabase.auth.signOut()

  if (error) {
    alert(error.message)
  }
}

  async function connectWallet() {
  const injected = (window as any).ethereum

  if (!injected) {
    alert('No browser wallet detected. Please install MetaMask.')
    return
  }

  // Find MetaMask specifically when multiple wallets are installed.
  const metamask = injected.providers
    ? injected.providers.find(
        (provider: any) => provider.isMetaMask && !provider.isOkxWallet
      )
    : injected.isMetaMask
      ? injected
      : null

  if (!metamask) {
    alert('MetaMask was not detected. Please unlock your MetaMask extension.')
    return
  }

  try {
    const accounts = await metamask.request({
      method: 'eth_requestAccounts',
    })

    if (!accounts || accounts.length === 0) {
      alert('No MetaMask account was selected.')
      return
    }

    setWallet(accounts[0])

    const chainId = await metamask.request({
      method: 'eth_chainId',
    })

    if (chainId !== '0x7a0') {
      alert('Please switch MetaMask to X Layer Testnet (Chain ID 1952).')
    }
  } catch (error) {
    console.error('MetaMask connection error:', error)
    alert('MetaMask connection was cancelled or failed.')
  }
}

  const faqs = [
    {
      q: 'What is ProofPay?',
      a: 'ProofPay is a payment protection platform that connects digital agreements, escrow deposits and evidence of completed work. It is designed to help clients and service providers transact with greater confidence.'
    },
    {
      q: 'How does escrow work?',
      a: 'A client deposits the agreed payment into a smart contract. The funds remain secured until the agreed release conditions are met and the client approves the completed work.'
    },
    {
      q: 'Who can use ProofPay?',
      a: 'Freelancers, developers, designers, agencies, independent contractors and businesses that work with digital service providers.'
    },
    {
      q: 'Which blockchain does ProofPay use?',
      a: 'ProofPay is being developed on X Layer, an EVM-compatible blockchain. The application is designed to use on-chain transactions and smart contracts.'
    },
    {
      q: 'What happens if there is a disagreement?',
      a: 'The initial version will include a basic dispute process. Funds will not automatically be released simply because a disagreement occurs. The agreement and its dispute conditions will determine the next steps.'
    },
    {
      q: 'Does ProofPay currently support real payments?',
      a: 'ProofPay is currently under development. The initial version will be tested on X Layer testnet before any real funds are accepted.'
    }
  ]

  // Show a loading screen while Supabase checks the session.
  if (authLoading) {
    return <div style={{ padding: 40 }}>Loading ProofPay...</div>
  }

  // Display registration and login.
  if (page === 'auth' && !session) {
    return <AuthPage onBack={() => setPage('home')} />
  }

  // Protect the dashboard and Support Centre.
  if (
  (page === 'dashboard' ||
    page === 'support' ||
    page === 'agreements' ||
    page === 'payments' ||
    page === 'transactions') &&
  !session
) {
    return <AuthPage onBack={() => setPage('home')} />
  }

  // Dashboard and Support Centre.
  if (
  page === 'dashboard' ||
  page === 'support' ||
  page === 'agreements' ||
  page === 'payments' ||
  page === 'transactions'
) {
    return (
      <div className="app-shell">
        <aside className="dashboard-sidebar">
          <Logo />

          <p className="sidebar-label">WORKSPACE</p>

          <button
            className="sidebar-link"
            onClick={() => setPage('dashboard')}
          >
            Overview
          </button>

          <button
            className="sidebar-link"
            onClick={() => setPage('agreements')}
          >
            Agreements
          </button>

          <button
            className="sidebar-link"
            onClick={() => setPage('payments')}
          >
            Payments
          </button>

          <button
            className="sidebar-link"
            onClick={() => setPage('transactions')}
          >
            Transactions
          </button>

          <button
            className="sidebar-link"
            onClick={() => setPage('support')}
          >
            Support Centre
          </button>

          <button
            className="sidebar-link"
            onClick={logout}
          >
            Sign out
          </button>

          <div className="sidebar-bottom">
            <div className="network-badge">
              <span className="online-dot"/> X Layer
            </div>

            <p>Secure payments.<br/>Verified agreements.</p>

            <button
              className="text-link"
              onClick={() => setPage('home')}
            >
              ← Back to website
            </button>
          </div>
        </aside>

        <main className="dashboard-main">
          <header className="dashboard-header">
            <div>
              <span className="muted">Workspace /</span>{' '}
              {page === 'support'
                ? 'Support Centre'
                : page === 'agreements'
                  ? 'Agreements'
                  : page === 'payments'
                    ? 'Payments'
                    : page === 'transactions'
                      ? 'Transactions'
                      : 'Overview'}
            </div>

            <button
              className="button button-outline"
              onClick={connectWallet}
            >
              {wallet
                ? `${wallet.slice(0, 6)}...${wallet.slice(-4)}`
                : 'Connect Wallet'}
            </button>
          </header>

          <section className="dashboard-content">
            {page === 'support' ? (
              <SupportCentre />
            ) : page === 'agreements' ? (
              <AgreementWorkspace />
            ) : page === 'payments' ? (
              <Payments />
            ) : page === 'transactions' ? (
              <Transactions />
            ) : (
              <>
                <div className="dashboard-welcome">
                  <div>
                    <span className="eyebrow">YOUR PROTECTED WORKSPACE</span>
                    <h1>Your payments, protected.</h1>
                    <p>
                      Manage agreements, secure payments and track completed work.
                    </p>
                  </div>

                  <button
                    className="button button-primary"
                    onClick={() => alert('Agreement creation will be connected to the smart contract in the next development milestone.')}
                  >
                    + Create Agreement
                  </button>
                </div>

                <div className="stats-grid">
                  <div className="stat-card">
                    <span>Total Agreements</span>
                    <h2>0</h2>
                    <small>All agreements created</small>
                  </div>

                  <div className="stat-card">
                    <span>Funds in Escrow</span>
                    <h2>$0.00</h2>
                    <small>Currently secured</small>
                  </div>

                  <div className="stat-card">
                    <span>Completed Payments</span>
                    <h2>0</h2>
                    <small>Successfully settled</small>
                  </div>
                </div>

                <div className="section-heading">
                  <div>
                    <h2>Recent Agreements</h2>
                    <p>Keep track of your latest payment agreements.</p>
                  </div>
                </div>

                <div className="empty-state">
                  <div className="empty-icon">◇</div>
                  <h3>No agreements yet</h3>
                  <p>
                    Your payment agreements will appear here once you start using ProofPay.
                  </p>

                  <button
                    className="button button-primary"
                    onClick={() => setPage('agreements')}
                  >
                    Create your first agreement
                  </button>
                </div>
              </>
            )}
          </section>
        </main>
      </div>
    )
  }

  // Public landing page.
  return (
    <div className="website">
      <header className="site-header">
        <div className="header-inner">
          <a href="#home" className="logo-link">
            <Logo />
          </a>

          <nav className="desktop-nav">
            <a href="#how-it-works">How it works</a>
            <a href="#features">Features</a>
            <a href="#why-proofpay">Why ProofPay</a>
            <a href="#faq">FAQs</a>
          </nav>

          <div className="header-actions">
            <button
              className="button button-outline header-connect"
              onClick={connectWallet}
            >
              {wallet
                ? `${wallet.slice(0, 6)}...${wallet.slice(-4)}`
                : 'Connect wallet'}
            </button>

            <button
              className="button button-primary"
              onClick={openApp}
            >
              Launch app ↗
            </button>
          </div>
        </div>
      </header>

      <main>
        <section className="hero" id="home">
          <div className="hero-glow"/>

          <div className="hero-inner">
            <div className="hero-copy">
              <div className="announcement">
                <span className="announcement-dot"/>
                THE FUTURE OF PROTECTED PAYMENTS
              </div>

              <h1>Get paid for work<br/>you can <span>prove.</span></h1>

              <p className="hero-description">
                Work with confidence. ProofPay connects payment agreements,
                on-chain escrow and proof of completed work to make digital
                transactions safer for everyone.
              </p>

              <div className="hero-actions">
                <button
                  className="button button-primary button-large"
                  onClick={openApp}
                >
                  Get started <span>→</span>
                </button>

                <a
                  href="#how-it-works"
                  className="button button-light button-large"
                >
                  See how it works
                </a>
              </div>

              <div className="hero-trust">
                <span><span className="check">✓</span> Transparent agreements</span>
                <span><span className="check">✓</span> On-chain settlement</span>
              </div>
            </div>

            <div className="hero-visual">
              <div className="floating-tag tag-top">
                <span className="tag-icon">✓</span> Agreement secured
              </div>

              <div className="payment-card">
                <div className="payment-card-top">
                  <span>PAYMENT OVERVIEW</span>
                  <span className="card-dot">•••</span>
                </div>

                <p className="payment-label">Protected payment</p>
                <h2>$2,500.00 <span>USDT</span></h2>

                <div className="payment-divider"/>

                <div className="payment-detail">
                  <span>Agreement status</span>
                  <strong className="status-secured">● Secured</strong>
                </div>

                <div className="payment-detail">
                  <span>Payment network</span>
                  <strong>X Layer</strong>
                </div>

                <div className="payment-divider"/>

                <div className="progress-heading">
                  <span>Agreement progress</span>
                  <strong>2 of 3 steps</strong>
                </div>

                <div className="progress-track">
                  <div className="progress-fill"/>
                </div>

                <div className="payment-steps">
                  <span className="step-done">✓ Agreement</span>
                  <span className="step-done">✓ Funded</span>
                  <span>○ Completion</span>
                </div>

                <div className="secure-note">
                  <span>♢</span> Funds held by smart contract
                </div>
              </div>

              <div className="floating-tag tag-bottom">
                <span className="success-icon">✓</span>
                <span>
                  <strong>Payment protected</strong>
                  <small>Transparent on-chain record</small>
                </span>
              </div>

              <div className="visual-decoration decoration-one"/>
              <div className="visual-decoration decoration-two"/>
            </div>
          </div>

          <div className="hero-bottom">
            <span>BUILT FOR PEOPLE WHO WORK ONLINE</span>
            <span>FREELANCERS · DEVELOPERS · AGENCIES · BUSINESSES</span>
          </div>
        </section>

        <section className="problem-section section-padding" id="why-proofpay">
          <div className="section-container">
            <div className="section-intro">
              <span className="eyebrow">THE PROBLEM WE'RE SOLVING</span>
              <h2>Good work deserves<br/>payment <span>without uncertainty.</span></h2>
              <p>
                Online work creates opportunities, but payments between people who don't know each other can still be difficult to trust.
              </p>
            </div>

            <div className="problem-grid">
              <article className="problem-card">
                <div className="problem-icon">↗</div>
                <h3>Unpaid work</h3>
                <p>Service providers can complete a project and still struggle to collect the payment they were promised.</p>
              </article>

              <article className="problem-card">
                <div className="problem-icon">◇</div>
                <h3>Uncertain payments</h3>
                <p>Clients may hesitate to pay upfront when there is no clear process for handling incomplete work.</p>
              </article>

              <article className="problem-card">
                <div className="problem-icon">≋</div>
                <h3>Missing transparency</h3>
                <p>Verbal agreements, screenshots and scattered messages make it difficult to establish what was agreed.</p>
              </article>
            </div>
          </div>
        </section>

        <section className="how-section section-padding" id="how-it-works">
          <div className="section-container">
            <div className="center-intro">
              <span className="eyebrow">SIMPLE BY DESIGN</span>
              <h2>From agreement to payment.<br/><span>Every step accounted for.</span></h2>
              <p>A straightforward process that gives both sides more clarity before money changes hands.</p>
            </div>

            <div className="steps-grid">
              {[
                ['01', 'Create an agreement', 'Set out the work, payment amount, deadline and conditions before the project begins.', '✎'],
                ['02', 'Secure the payment', 'The client deposits the agreed funds into a smart contract escrow.', '◇'],
                ['03', 'Submit evidence', 'The service provider completes the work and submits evidence for review.', '▤'],
                ['04', 'Release payment', 'The client approves the work and the contract releases the secured payment.', '✓']
              ].map(([number, title, description, icon]) => (
                <article className="step-card" key={number}>
                  <div className="step-top">
                    <span>{number}</span>
                    <span className="step-icon">{icon}</span>
                  </div>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="features-section section-padding" id="features">
          <div className="section-container features-layout">
            <div className="features-copy">
              <span className="eyebrow">BUILT FOR TRUST</span>
              <h2>More clarity.<br/>Less payment anxiety.</h2>
              <p>ProofPay brings the important parts of a digital work agreement into one place, with blockchain-based settlement at its core.</p>

              <button
                className="button button-primary"
                onClick={openApp}
              >
                Explore ProofPay →
              </button>
            </div>

            <div className="features-list">
              {[
                ['01', 'On-chain escrow', 'Funds are held by a smart contract until the agreed release conditions are met.'],
                ['02', 'Digital agreements', 'Keep payment amounts, deliverables and deadlines clear from the beginning.'],
                ['03', 'Evidence submission', 'Give both parties a structured place to submit and review completion evidence.'],
                ['04', 'Verifiable transactions', 'Check payment activity through public blockchain records.'],
                ['05', 'Transparent settlement', 'Make payment release conditions visible to the people involved.']
              ].map(([number, title, description]) => (
                <article className="feature-row" key={number}>
                  <span className="feature-number">{number}</span>
                  <div>
                    <h3>{title}</h3>
                    <p>{description}</p>
                  </div>
                  <span className="feature-arrow">↗</span>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="audience-section section-padding">
          <div className="section-container">
            <div className="center-intro">
              <span className="eyebrow">MADE FOR DIGITAL WORK</span>
              <h2>Who is ProofPay for?</h2>
              <p>Anyone who needs a clearer way to agree on work and payments.</p>
            </div>

            <div className="audience-grid">
              {[
                ['✦', 'Freelancers', 'Protect the payment terms attached to your next project.'],
                ['⌘', 'Developers', 'Agree on milestones and payment conditions before writing code.'],
                ['◈', 'Designers', 'Give clients a clear process for reviewing and approving deliverables.'],
                ['▦', 'Digital agencies', 'Bring greater payment structure to client engagements.']
              ].map(([icon, title, description]) => (
                <article className="audience-card" key={title}>
                  <div className="audience-icon">{icon}</div>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="faq-section section-padding" id="faq">
          <div className="section-container faq-layout">
            <div>
              <span className="eyebrow">GOT QUESTIONS?</span>
              <h2>Frequently asked<br/>questions.</h2>
              <p>Everything you need to understand how ProofPay is designed to work.</p>
            </div>

            <div className="faq-list">
              {faqs.map((faq, index) => (
                <article
                  className={`faq-item ${faqOpen === index ? 'faq-active' : ''}`}
                  key={faq.q}
                >
                  <button
                    onClick={() => setFaqOpen(faqOpen === index ? null : index)}
                  >
                    {faq.q}
                    <span>{faqOpen === index ? '−' : '+'}</span>
                  </button>

                  {faqOpen === index && <p>{faq.a}</p>}
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="final-cta">
          <div className="cta-glow"/>

          <div className="cta-content">
            <span className="eyebrow">WORK WITH CONFIDENCE</span>
            <h2>Your work has value.<br/>Your payments should reflect it.</h2>
            <p>Bring clarity and structure to your next digital work agreement.</p>

            <button
              className="button button-white button-large"
              onClick={openApp}
            >
              Get started with ProofPay →
            </button>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="footer-main">
          <div className="footer-brand">
            <Logo/>
            <p>Payments you can trust.<br/>Work you can prove.</p>
          </div>

          <div className="footer-column">
            <strong>PRODUCT</strong>
            <a href="#features">Features</a>
            <a href="#how-it-works">How it works</a>
            <button onClick={openApp}>Launch app</button>
          </div>

          <div className="footer-column">
            <strong>RESOURCES</strong>
            <a href="#faq">FAQs</a>
            <a href="#why-proofpay">Why ProofPay</a>
          </div>

          <div className="footer-column">
            <strong>NETWORK</strong>
            <span>X Layer</span>
            <span>Built for on-chain payments</span>
          </div>
        </div>

        <div className="footer-bottom">
          <span>© 2026 ProofPay. All rights reserved.</span>
          <span>Built with transparency in mind.</span>
        </div>
      </footer>
    </div>
  )
}

export default App