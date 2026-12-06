import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react'
import { supabase } from './lib/supabase'
import './SupportCentre.css'

type Complaint = {
  id: string
  caseNumber: string
  title: string
  customerX: string
  recipientX: string
  agreementId: string
  transactionHash: string
  summary: string
  evidence: string
  consent: boolean
  status: string
  createdAt: string
}

type ComplaintForm = {
  title: string
  customerX: string
  recipientX: string
  agreementId: string
  transactionHash: string
  summary: string
  evidence: string
  consent: boolean
}

const emptyForm: ComplaintForm = {
  title: '',
  customerX: '',
  recipientX: '',
  agreementId: '',
  transactionHash: '',
  summary: '',
  evidence: '',
  consent: false,
}

function cleanHandle(value: string) {
  return value.trim().replace(/^@/, '')
}

function formatStatus(status: string) {
  return status.replace(/_/g, ' ').replace(/\b\w/g, letter => letter.toUpperCase())
}

function generateCaseNumber() {
  return `PP-${Date.now()}-${Math.floor(Math.random() * 1000)}`
}

export default function SupportCentre() {
  const [complaints, setComplaints] = useState<Complaint[]>([])
  const [selectedComplaintId, setSelectedComplaintId] = useState('')
  const [form, setForm] = useState<ComplaintForm>(emptyForm)
  const [notice, setNotice] = useState('')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)

  const selectedComplaint = complaints.find(
    item => item.id === selectedComplaintId
  )

  async function loadComplaints() {
    setLoading(true)

    try {
      const { data: { user }, error: userError } =
        await supabase.auth.getUser()

      if (userError || !user) {
        setNotice('Please sign in to view your support cases.')
        setLoading(false)
        return
      }

      const { data, error } = await supabase
        .from('support_cases')
        .select('*')
        .eq('customer_id', user.id)
        .order('created_at', { ascending: false })

      if (error) throw error

      const caseIds = (data || []).map(item => item.id)

      let evidenceRecords: {
        case_id: string
        evidence_reference: string
      }[] = []

      if (caseIds.length > 0) {
        const { data: evidenceData, error: evidenceError } =
          await supabase
            .from('case_evidence')
            .select('case_id, evidence_reference')
            .in('case_id', caseIds)

        if (evidenceError) throw evidenceError

        evidenceRecords = evidenceData || []
      }

      const mappedComplaints: Complaint[] = (data || []).map(item => {
        const evidence = evidenceRecords
          .filter(record => record.case_id === item.id)
          .map(record => record.evidence_reference)
          .join('\n')

        return {
          id: item.id,
          caseNumber: item.case_number,
          title: item.title,
          customerX: item.customer_x || '',
          recipientX: item.recipient_x || '',
          agreementId: item.agreement_id || '',
          transactionHash: item.transaction_hash || '',
          summary: item.summary,
          evidence,
          consent: item.consent_to_share,
          status: formatStatus(item.status),
          createdAt: new Date(item.created_at).toLocaleString(),
        }
      })

      setComplaints(mappedComplaints)

      if (mappedComplaints.length > 0) {
        setSelectedComplaintId(current =>
          mappedComplaints.some(item => item.id === current)
            ? current
            : mappedComplaints[0].id
        )
      } else {
        setSelectedComplaintId('')
      }
    } catch (error) {
      console.error('Loading complaints failed:', error)
      setNotice(
        error instanceof Error
          ? error.message
          : 'Unable to load support cases.'
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadComplaints()
  }, [])

  function updateField(
    event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) {
    const { name, value } = event.target
    setForm(current => ({ ...current, [name]: value }))
  }

  async function submitComplaint(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (submitting) return

    setSubmitting(true)
    setNotice('')

    try {
      const { data: { user }, error: userError } =
        await supabase.auth.getUser()

      if (userError || !user) {
        throw new Error('Your session has expired. Please sign in again.')
      }

      const caseNumber = generateCaseNumber()

      const { data: newCase, error: caseError } = await supabase
        .from('support_cases')
        .insert({
          case_number: caseNumber,
          customer_id: user.id,
          title: form.title.trim(),
          customer_x: form.customerX.trim() || null,
          recipient_x: cleanHandle(form.recipientX) || null,
          agreement_id: form.agreementId.trim() || null,
          transaction_hash: form.transactionHash.trim() || null,
          summary: form.summary.trim(),
          status: 'under_investigation',
          consent_to_share: form.consent,
        })
        .select()
        .single()

      if (caseError) throw caseError

      if (form.evidence.trim()) {
        const { error: evidenceError } = await supabase
          .from('case_evidence')
          .insert({
            case_id: newCase.id,
            uploaded_by: user.id,
            evidence_type: 'reference',
            evidence_reference: form.evidence.trim(),
            description: 'Customer-submitted evidence reference',
          })

        if (evidenceError) {
          console.error('Evidence save failed:', evidenceError)

          setNotice(
            `Case ${caseNumber} was created, but its evidence reference could not be saved. Please try adding it again later.`
          )

          setForm(emptyForm)
          await loadComplaints()
          return
        }
      }

      setForm(emptyForm)

      setNotice(
        `Complaint ${caseNumber} was successfully submitted and saved.`
      )

      await loadComplaints()
    } catch (error) {
      console.error('Complaint submission failed:', error)

      setNotice(
        error instanceof Error
          ? error.message
          : 'Something went wrong while submitting your complaint.'
      )
    } finally {
      setSubmitting(false)
    }
  }

  function createXMessage(complaint: Complaint) {
    const handle = cleanHandle(complaint.recipientX)

    return [
      `Hello${handle ? ` @${handle}` : ''},`,
      '',
      `I am contacting you on behalf of a ProofPay user regarding case ${complaint.caseNumber}.`,
      `Issue: ${complaint.title}`,
      `Agreement reference: ${complaint.agreementId || 'Not provided'}`,
      `Transaction: ${complaint.transactionHash || 'Not provided'}`,
      '',
      `Summary: ${complaint.summary}`,
      '',
      `Evidence references: ${complaint.evidence || 'Not provided'}`,
      '',
      'Could you please review this matter and advise on the appropriate next step?',
      '',
      'This message has been prepared for human review. The details should be verified before sending.',
    ].join('\n')
  }

  async function copyComplaint() {
    if (!selectedComplaint) return

    if (!selectedComplaint.consent) {
      setNotice(
        'External sharing is not consented to. Do not share customer details.'
      )
      return
    }

    try {
      await navigator.clipboard.writeText(
        createXMessage(selectedComplaint)
      )

      setNotice(
        'Message draft copied. A human agent must verify the facts before sending.'
      )
    } catch {
      setNotice('Clipboard access was unavailable.')
    }
  }

  function openXAccount() {
    if (!selectedComplaint) return

    const handle = cleanHandle(selectedComplaint.recipientX)

    if (!handle) {
      setNotice('No X account handle was provided for this case.')
      return
    }

    window.open(
      `https://x.com/${encodeURIComponent(handle)}`,
      '_blank',
      'noopener,noreferrer'
    )
  }

  return (
    <div className="support-page">
      <div className="support-heading">
        <div>
          <span className="eyebrow">HUMAN CUSTOMER SUPPORT</span>
          <h1>Support Centre</h1>
          <p>
            Review customer complaints, organize supporting proof and
            prepare cases for human follow-up.
          </p>
        </div>

        <span className="support-status">
          <span className="online-dot" /> Agent workspace
        </span>
      </div>

      <div className="support-stats">
        <div className="support-stat">
          <span>Total cases</span>
          <strong>{complaints.length}</strong>
        </div>

        <div className="support-stat">
          <span>Under investigation</span>
          <strong>
            {complaints.filter(
              item => item.status === 'Under Investigation'
            ).length}
          </strong>
        </div>

        <div className="support-stat">
          <span>Escalated</span>
          <strong>
            {complaints.filter(
              item => item.status === 'Escalated'
            ).length}
          </strong>
        </div>
      </div>

      {notice && (
        <div className="support-notice" role="status">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice('')}
            aria-label="Dismiss notice"
          >
            ×
          </button>
        </div>
      )}

      <div className="support-layout">
        <section className="support-panel">
          <div className="support-panel-heading">
            <div>
              <h2>Register a complaint</h2>
              <p>
                Capture the issue and the references a human agent needs
                to investigate.
              </p>
            </div>
          </div>

          <form className="support-form" onSubmit={submitComplaint}>
            <label>
              Complaint title
              <input
                name="title"
                value={form.title}
                onChange={updateField}
                placeholder="e.g. Payment not released"
                required
              />
            </label>

            <div className="support-form-grid">
              <label>
                Customer X handle
                <input
                  name="customerX"
                  value={form.customerX}
                  onChange={updateField}
                  placeholder="@customer"
                />
              </label>

              <label>
                Decision-maker X handle
                <input
                  name="recipientX"
                  value={form.recipientX}
                  onChange={updateField}
                  placeholder="@projectFounder"
                />
              </label>
            </div>

            <div className="support-form-grid">
              <label>
                Agreement ID
                <input
                  name="agreementId"
                  value={form.agreementId}
                  onChange={updateField}
                  placeholder="ProofPay agreement reference"
                />
              </label>

              <label>
                Transaction hash
                <input
                  name="transactionHash"
                  value={form.transactionHash}
                  onChange={updateField}
                  placeholder="0x..."
                />
              </label>
            </div>

            <label>
              Complaint summary
              <textarea
                name="summary"
                value={form.summary}
                onChange={updateField}
                rows={4}
                placeholder="Describe what the customer reported. Separate verified on-chain facts from allegations."
                required
              />
            </label>

            <label>
              Evidence references
              <textarea
                name="evidence"
                value={form.evidence}
                onChange={updateField}
                rows={3}
                placeholder="Links to transaction records, screenshots or submitted documents."
              />
            </label>

            <label className="support-consent">
              <input
                type="checkbox"
                checked={form.consent}
                onChange={event =>
                  setForm(current => ({
                    ...current,
                    consent: event.target.checked,
                  }))
                }
              />

              <span>
                The customer has consented to sharing relevant complaint
                details with the named external contact, if escalation
                is required.
              </span>
            </label>

            <button
              className="button button-primary"
              type="submit"
              disabled={submitting}
            >
              {submitting ? 'Submitting...' : 'Register complaint'}
            </button>
          </form>
        </section>

        <section className="support-panel">
          <div className="support-panel-heading">
            <div>
              <h2>Case records</h2>
              <p>
                Your submitted cases are saved and retrieved from
                Supabase.
              </p>
            </div>
          </div>

          {loading ? (
            <div className="support-empty">
              <h3>Loading cases...</h3>
            </div>
          ) : complaints.length === 0 ? (
            <div className="support-empty">
              <div className="support-empty-icon">✉</div>
              <h3>No complaints recorded</h3>
              <p>New cases will appear here after they are registered.</p>
            </div>
          ) : (
            <div className="complaint-list">
              {complaints.map(complaint => (
                <button
                  type="button"
                  className={`complaint-item ${
                    selectedComplaintId === complaint.id
                      ? 'complaint-item-active'
                      : ''
                  }`}
                  key={complaint.id}
                  onClick={() =>
                    setSelectedComplaintId(complaint.id)
                  }
                >
                  <span className="complaint-item-top">
                    <strong>{complaint.title}</strong>
                    <span className="complaint-id">
                      {complaint.caseNumber}
                    </span>
                  </span>

                  <span className="complaint-item-meta">
                    {complaint.status} · {complaint.createdAt}
                  </span>
                </button>
              ))}
            </div>
          )}

          {selectedComplaint && (
            <div className="complaint-detail">
              <div className="complaint-detail-heading">
                <div>
                  <span className="eyebrow">SELECTED CASE</span>
                  <h3>{selectedComplaint.caseNumber}</h3>
                </div>

                <span className="complaint-status">
                  {selectedComplaint.status}
                </span>
              </div>

              <dl className="complaint-facts">
                <div>
                  <dt>Customer X</dt>
                  <dd>{selectedComplaint.customerX || 'Not provided'}</dd>
                </div>

                <div>
                  <dt>External contact</dt>
                  <dd>{selectedComplaint.recipientX || 'Not provided'}</dd>
                </div>

                <div>
                  <dt>Agreement</dt>
                  <dd>{selectedComplaint.agreementId || 'Not provided'}</dd>
                </div>

                <div>
                  <dt>Transaction</dt>
                  <dd className="support-break">
                    {selectedComplaint.transactionHash || 'Not provided'}
                  </dd>
                </div>

                <div>
                  <dt>Consent to external sharing</dt>
                  <dd>
                    {selectedComplaint.consent
                      ? 'Confirmed'
                      : 'Not confirmed'}
                  </dd>
                </div>
              </dl>

              <div className="complaint-summary">
                <strong>Complaint summary</strong>
                <p>{selectedComplaint.summary}</p>
              </div>

              <div className="complaint-summary">
                <strong>Evidence references</strong>
                <p>
                  {selectedComplaint.evidence ||
                    'No evidence references provided.'}
                </p>
              </div>

              <div className="support-actions">
                <button
                  className="button button-primary"
                  type="button"
                  onClick={copyComplaint}
                >
                  Copy escalation draft
                </button>

                <button
                  className="button button-outline"
                  type="button"
                  onClick={openXAccount}
                >
                  Open X account
                </button>
              </div>

              {!selectedComplaint.consent && (
                <p className="support-warning">
                  External sharing is not consented to. Do not send
                  customer details outside ProofPay.
                </p>
              )}
            </div>
          )}
        </section>
      </div>

      <div className="support-prototype-note">
        <strong>Current limitation:</strong> Complaints and evidence
        references are saved in Supabase. Secure file uploads, agent
        assignment, controlled case updates and external X messaging
        still need to be implemented. Human agents cannot release escrow
        funds, issue refunds or resolve on-chain disputes.
      </div>
    </div>
  )
}