import { useState } from "react";
import "./SupportCentre.css";

type Complaint = {
  id: string;
  title: string;
  customerX: string;
  recipientX: string;
  agreementId: string;
  transactionHash: string;
  summary: string;
  evidence: string;
  status: string;
};

export default function SupportCentre() {
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [selectedComplaint, setSelectedComplaint] =
    useState<Complaint | null>(null);

  const [form, setForm] = useState({
    title: "",
    customerX: "",
    recipientX: "",
    agreementId: "",
    transactionHash: "",
    summary: "",
    evidence: "",
    consent: false,
  });

  function updateField(
    event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  function submitComplaint(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!form.consent) {
      alert("Please confirm that the customer has consented to escalation.");
      return;
    }

    const complaint: Complaint = {
      id: `PP-${Date.now().toString().slice(-6)}`,
      title: form.title,
      customerX: form.customerX,
      recipientX: form.recipientX,
      agreementId: form.agreementId,
      transactionHash: form.transactionHash,
      summary: form.summary,
      evidence: form.evidence,
      status: "Under investigation",
    };

    setComplaints((previous) => [complaint, ...previous]);
    setSelectedComplaint(complaint);

    setForm({
      title: "",
      customerX: "",
      recipientX: "",
      agreementId: "",
      transactionHash: "",
      summary: "",
      evidence: "",
      consent: false,
    });
  }

  function createXMessage(complaint: Complaint) {
    return `ProofPay Customer Support Complaint

Case ID: ${complaint.id}
Issue: ${complaint.title}

Customer X account: ${complaint.customerX}
Agreement ID: ${complaint.agreementId}
Transaction: ${complaint.transactionHash}

Complaint:
${complaint.summary}

Supporting evidence:
${complaint.evidence}

We are contacting you to request assistance reviewing this complaint.

ProofPay Human Support Team`;
  }

  async function copyComplaint(complaint: Complaint) {
    try {
      await navigator.clipboard.writeText(createXMessage(complaint));
      alert("Complaint draft copied. A human agent must review it before sending.");
    } catch {
      alert("Unable to copy automatically. Please try again.");
    }
  }

  function openXAccount(handle: string) {
    const username = handle.replace(/^@/, "").trim();

    if (!username) {
      alert("No X account was provided.");
      return;
    }

    window.open(
      `https://x.com/${encodeURIComponent(username)}`,
      "_blank",
      "noopener,noreferrer",
    );
  }

  return (
    <div className="support-page">
      <div className="support-heading">
        <div>
          <span className="eyebrow">PROOFPAY OPERATIONS</span>
          <h1>Customer Support Centre</h1>
          <p>
            Human-led complaint investigation and escalation.
          </p>
        </div>

        <div className="support-agent-badge">
          <span className="online-dot" />
          Human agent workspace
        </div>
      </div>

      <div className="support-stats">
        <div className="support-stat">
          <span>Total complaints</span>
          <strong>{complaints.length}</strong>
        </div>

        <div className="support-stat">
          <span>Under investigation</span>
          <strong>
            {complaints.filter(
              (item) => item.status === "Under investigation",
            ).length}
          </strong>
        </div>

        <div className="support-stat">
          <span>Escalated</span>
          <strong>
            {complaints.filter(
              (item) => item.status === "Escalated",
            ).length}
          </strong>
        </div>
      </div>

      <div className="support-layout">
        <section className="support-panel">
          <div className="support-panel-heading">
            <h2>Register a complaint</h2>
            <p>Record the customer's issue and supporting evidence.</p>
          </div>

          <form onSubmit={submitComplaint}>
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
                Customer X username
                <input
                  name="customerX"
                  value={form.customerX}
                  onChange={updateField}
                  placeholder="@customer"
                  required
                />
              </label>

              <label>
                Recipient X username
                <input
                  name="recipientX"
                  value={form.recipientX}
                  onChange={updateField}
                  placeholder="@projectFounder"
                  required
                />
              </label>
            </div>

            <label>
              Agreement ID
              <input
                name="agreementId"
                value={form.agreementId}
                onChange={updateField}
                placeholder="ProofPay agreement ID"
                required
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

            <label>
              Complaint details
              <textarea
                name="summary"
                value={form.summary}
                onChange={updateField}
                placeholder="Explain the complaint and what the investigation has established."
                rows={5}
                required
              />
            </label>

            <label>
              Supporting evidence links
              <textarea
                name="evidence"
                value={form.evidence}
                onChange={updateField}
                placeholder="Paste transaction explorer links or other evidence references."
                rows={3}
                required
              />
            </label>

            <label className="support-consent">
              <input
                type="checkbox"
                checked={form.consent}
                onChange={(event) =>
                  setForm((previous) => ({
                    ...previous,
                    consent: event.target.checked,
                  }))
                }
              />

              The customer has consented to sharing the relevant
              complaint details with the intended recipient.
            </label>

            <button
              className="button button-primary support-submit"
              type="submit"
            >
              Register complaint
            </button>
          </form>
        </section>

        <section className="support-panel">
          <div className="support-panel-heading">
            <h2>Complaint records</h2>
            <p>Review cases registered by support agents.</p>
          </div>

          {complaints.length === 0 ? (
            <div className="support-empty">
              <div>◇</div>
              <h3>No complaints recorded</h3>
              <p>New complaints will appear here.</p>
            </div>
          ) : (
            <div className="complaint-list">
              {complaints.map((complaint) => (
                <button
                  className={`complaint-item ${
                    selectedComplaint?.id === complaint.id
                      ? "complaint-selected"
                      : ""
                  }`}
                  key={complaint.id}
                  onClick={() => setSelectedComplaint(complaint)}
                >
                  <span>{complaint.id}</span>
                  <strong>{complaint.title}</strong>
                  <small>{complaint.status}</small>
                </button>
              ))}
            </div>
          )}

          {selectedComplaint && (
            <div className="complaint-detail">
              <h3>{selectedComplaint.title}</h3>
              <p>Case: {selectedComplaint.id}</p>
              <p>Customer: {selectedComplaint.customerX}</p>
              <p>Recipient: {selectedComplaint.recipientX}</p>
              <p>Agreement: {selectedComplaint.agreementId}</p>

              <div className="support-actions">
                <button
                  className="button button-primary"
                  onClick={() => copyComplaint(selectedComplaint)}
                >
                  Copy complaint draft
                </button>

                <button
                  className="button button-outline"
                  onClick={() =>
                    openXAccount(selectedComplaint.recipientX)
                  }
                >
                  Open recipient on X
                </button>
              </div>

              <small>
                A human agent must verify the evidence and approve
                the complaint before sending it.
              </small>
            </div>
          )}
        </section>
      </div>

      <div className="support-notice">
        <strong>Security notice</strong>
        <p>
          This is an initial frontend prototype. Complaints are stored
          only in the current browser session. Agent authentication,
          persistent case storage and direct X messaging are not
          connected yet. Never enter private keys or sensitive
          customer information here.
        </p>
      </div>
    </div>
  );
}