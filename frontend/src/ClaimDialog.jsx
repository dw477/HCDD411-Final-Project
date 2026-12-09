import React, { useEffect, useRef, useState } from "react"
import { requestApi } from "./api.js"

function formatClaimDate(value) {
  if (!value) {
    return "Not recorded"
  }

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return "Not recorded"
  }

  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
}

export default function ClaimDialog({ action, listing, onClose, onClaimSubmitted }) {
  const dialog = useRef(null)
  const [claims, setClaims] = useState([])
  const [loading, setLoading] = useState(action === "review")
  const [submitting, setSubmitting] = useState(false)
  const [reviewingId, setReviewingId] = useState(null)
  const [error, setError] = useState("")
  const [submitted, setSubmitted] = useState(false)
  const reviewing = action === "review"

  useEffect(() => {
    const element = dialog.current
    element.showModal()
    return () => element.close()
  }, [])

  useEffect(() => {
    if (!reviewing) {
      return
    }

    let cancelled = false
    requestApi(`/listings/${listing._id}/claims`)
      .then((loadedClaims) => {
        if (!cancelled) {
          setClaims(loadedClaims)
        }
      })
      .catch((loadError) => {
        if (!cancelled) {
          setError(loadError.message)
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [listing._id, reviewing])

  function cancel(event) {
    event.preventDefault()
    if (!submitting && reviewingId === null) {
      onClose()
    }
  }

  async function submitClaim(event) {
    event.preventDefault()
    const fields = Object.fromEntries(new FormData(event.currentTarget))
    fields.name = fields.name.trim()
    fields.message = fields.message.trim()

    if (!fields.name || !fields.message) {
      setError("Enter your name and explain why you are claiming this item.")
      return
    }

    setSubmitting(true)
    setError("")
    try {
      await requestApi(`/listings/${listing._id}/claims`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(fields),
      })
      setSubmitted(true)
      onClaimSubmitted()
    } catch (submitError) {
      setError(submitError.message)
    } finally {
      setSubmitting(false)
    }
  }

  async function reviewClaim(claimId, status) {
    setReviewingId(claimId)
    setError("")
    try {
      const updatedClaim = await requestApi(`/claims/${claimId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      })
      setClaims((currentClaims) =>
        currentClaims.map((claim) => claim._id === claimId ? updatedClaim : claim),
      )
    } catch (reviewError) {
      setError(reviewError.message)
    } finally {
      setReviewingId(null)
    }
  }

  const acceptedClaimExists = claims.some((claim) => claim.status === "accepted")
  const canAcceptClaim = listing.status === "active" && !acceptedClaimExists
  const busy = submitting || reviewingId !== null

  return (
    <dialog ref={dialog} aria-labelledby="claim-dialog-heading" onCancel={cancel}>
      <h2 id="claim-dialog-heading">
        {reviewing ? `Claims for ${listing.title}` : `Claim ${listing.title}`}
      </h2>
      {reviewing ? (
        <section className="claims-panel" aria-label="Claims">
          <p className="claim-intro">Review claims submitted for this found item.</p>
          {loading ? (
            <p className="notice" role="status">Loading claims...</p>
          ) : error && claims.length === 0 ? (
            null
          ) : claims.length === 0 ? (
            <p className="empty">No claims have been submitted for this listing.</p>
          ) : (
            <ul className="claim-list">
              {claims.map((claim) => (
                <li className="claim-item" key={claim._id}>
                  <div className="claim-item-head">
                    <strong>{claim.name}</strong>
                    <span className={`pill pill-claim pill-claim-${claim.status}`}>{claim.status}</span>
                  </div>
                  <p>{claim.message}</p>
                  <small>Submitted {formatClaimDate(claim.createdAt)}</small>
                  {claim.status === "pending" && (
                    <div className="actions claim-actions">
                      <button
                        type="button"
                        onClick={() => reviewClaim(claim._id, "accepted")}
                        disabled={busy || !canAcceptClaim}
                        title={
                          acceptedClaimExists
                            ? "A claim has already been accepted."
                            : listing.status !== "active"
                              ? "Only active listings can have a claim accepted."
                              : undefined
                        }
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        className="secondary"
                        onClick={() => reviewClaim(claim._id, "rejected")}
                        disabled={busy}
                      >
                        Reject
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : submitted ? (
        <p className="claim-success" role="status">
          Your claim was submitted. You can close this window now.
        </p>
      ) : (
        <form onSubmit={submitClaim}>
          <p className="claim-intro">
            Tell the person reviewing this item how to identify it as yours.
          </p>
          <fieldset className="form-grid" disabled={submitting} aria-label="Claim information">
            <label className="full-width">
              Your name
              <input name="name" autoComplete="name" required maxLength={100} />
            </label>
            <label className="full-width">
              Why is this your item?
              <textarea name="message" rows="4" required maxLength={2000} />
            </label>
          </fieldset>
          {error && <p className="notice notice-error" role="alert">{error}</p>}
          <div className="actions dialog-actions">
            <button type="button" className="secondary" onClick={onClose} disabled={submitting}>Cancel</button>
            <button type="submit" disabled={submitting}>{submitting ? "Submitting…" : "Submit claim"}</button>
          </div>
        </form>
      )}
      {reviewing && error && <p className="notice notice-error" role="alert">{error}</p>}
      {reviewing && (
        <div className="actions dialog-actions">
          <button type="button" className="secondary" onClick={onClose} disabled={busy}>Close</button>
        </div>
      )}
      {!reviewing && submitted && (
        <div className="actions dialog-actions">
          <button type="button" onClick={onClose}>Done</button>
        </div>
      )}
    </dialog>
  )
}
