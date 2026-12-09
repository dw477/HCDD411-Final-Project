import React, { useEffect, useState } from "react"
import ClaimDialog from "./ClaimDialog.jsx"
import ListingDialog from "./ListingDialog.jsx"
import { requestApi } from "./api.js"

function formatDate(value) {
  if (!value)
  {
    return "Not recorded"
  }

  const date = new Date(value)

  if (Number.isNaN(date.getTime()))
  {
    return "Not recorded"
  }

  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
}

function ListingFact({ label, value }) {
  return (
    <div className = "fact">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  )
}

function ListingCard({ listing, onEdit, onDelete, onClaim, onViewClaims }) {
  return (
    <li className = {"listing listing-" + listing.type}>
      <div className = "listing-head">
        <h3>{listing.title}</h3>
        <span className = "pill pill-type">{listing.type}</span>
        <span className = "pill pill-status">{listing.status}</span>
      </div>
      <p className = "listing-description">{listing.description || "No description provided."}</p>
      <dl className = "listing-facts">
        <ListingFact label = "Location" value = {listing.location} />
        <ListingFact label = "Category" value = {listing.category} />
        <ListingFact label = "Posted" value = {formatDate(listing.createdAt)} />
        <ListingFact label = "Listing ID" value = {listing._id} />
      </dl>
      <div className="actions listing-actions">
        <button type="button" className="secondary" aria-label={`Edit ${listing.title}`} onClick={() => onEdit(listing)}>Edit</button>
        <button type="button" className="secondary danger-text" aria-label={`Delete ${listing.title}`} onClick={() => onDelete(listing)}>Delete</button>
        {listing.type === "found" && listing.status === "active" && (
          <button type="button" className="secondary" aria-label={`Submit a claim for ${listing.title}`} onClick={() => onClaim(listing)}>Submit claim</button>
        )}
        {listing.type === "found" && (
          <button type="button" className="secondary" aria-label={`View claims for ${listing.title}`} onClick={() => onViewClaims(listing)}>View claims</button>
        )}
      </div>
    </li>
  )
}

function ListingGroup({ heading, summary, listings, emptyText, onEdit, onDelete, onClaim, onViewClaims }) {
  const cards = listings.map((listing) => (
    <ListingCard
      key={listing._id}
      listing={listing}
      onEdit={onEdit}
      onDelete={onDelete}
      onClaim={onClaim}
      onViewClaims={onViewClaims}
    />
  ))

  let body = <p className = "empty">{emptyText}</p>

  if (listings.length > 0)
  {
    body = <ul className = "listing-list">{cards}</ul>
  }

  return (
    <section className = "group">
      <div className = "group-head">
        <h2>{heading}</h2>
        <span className = "count">{listings.length}</span>
      </div>
      <p className = "group-summary">{summary}</p>
      {body}
    </section>
  )
}

export default function App() {
  const [listings, setListings] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState("")
  const [status, setStatus] = useState("active")
  const [dialog, setDialog] = useState(null)
  const [claimDialog, setClaimDialog] = useState(null)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState("")
  const [message, setMessage] = useState("")

  async function loadListings(listingStatus) {
    setLoading(true)
    setLoadError("")

    try {
      setListings(await requestApi(`/listings?status=${listingStatus}`))
    } catch (error) {
      setLoadError(error.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadListings("active")
  }, [])

  function openDialog(action, listing) {
    setSaveError("")
    setMessage("")
    setDialog({ action, listing })
  }

  function openClaimDialog(action, listing) {
    setMessage("")
    setClaimDialog({ action, listing })
  }

  function changeStatus(event) {
    const nextStatus = event.target.value
    setStatus(nextStatus)
    setMessage("")
    loadListings(nextStatus)
  }

  async function submitListing(event) {
    event.preventDefault()
    const { action, listing } = dialog
    const deleting = action === "delete"
    const creating = action === "create"
    const path = creating ? "/listings" : `/listings/${listing._id}`
    const options = { method: deleting ? "DELETE" : creating ? "POST" : "PATCH" }

    if (!deleting) {
      const fields = Object.fromEntries(new FormData(event.currentTarget))
      fields.title = fields.title.trim()
      fields.location = fields.location.trim()
      fields.description = fields.description.trim()
      if (!fields.title || !fields.location) {
        setSaveError("Enter an item name and location.")
        return
      }
      options.headers = { "Content-Type": "application/json" }
      options.body = JSON.stringify(fields)
    }

    setSaving(true)
    setSaveError("")
    try {
      const saved = await requestApi(path, options)
      setDialog(null)
      if (deleting) {
        setMessage("Listing deleted.")
        await loadListings(status)
      } else {
        setMessage(creating ? "Listing posted." : "Listing updated.")
        setStatus(saved.status)
        await loadListings(saved.status)
      }
    } catch (error) {
      setSaveError(error.message)
    } finally {
      setSaving(false)
    }
  }

  const lostListings = listings.filter((listing) => listing.type === "lost")
  const foundListings = listings.filter((listing) => listing.type === "found")
  const listingActions = {
    onEdit: (listing) => openDialog("edit", listing),
    onDelete: (listing) => openDialog("delete", listing),
    onClaim: (listing) => openClaimDialog("submit", listing),
    onViewClaims: (listing) => openClaimDialog("review", listing),
  }

  let board = null

  if (loading)
  {
    board = <p className = "notice" role = "status">Loading listings...</p>
  }
  else if (loadError)
  {
    board = <p className = "notice notice-error" role = "alert">Could not load listings: {loadError}</p>
  }
  else
  {
    board = (
      <div className = "board">
        <ListingGroup heading="Lost items" summary="Items a student reported missing." listings={lostListings} emptyText={`No ${status} lost listings.`} {...listingActions} />
        <ListingGroup heading="Found items" summary="Items turned in on campus." listings={foundListings} emptyText={`No ${status} found listings.`} {...listingActions} />
      </div>
    )
  }

  return (
    <main>
      <header className = "page-head">
        <div>
          <h1>Campus Lost and Found</h1>
          <p>Browse items reported lost and items turned in across campus.</p>
        </div>
        <button type="button" onClick={() => openDialog("create")} disabled={loading || saving}>Post a listing</button>
      </header>
      <div className="actions board-tools">
        <label>
          Listing status
          <select value={status} disabled={loading || saving} onChange={changeStatus}>
            <option value="active">Active</option>
            <option value="resolved">Resolved</option>
          </select>
        </label>
        <button type="button" className="secondary" onClick={() => loadListings(status)} disabled={loading || saving}>Refresh listings</button>
      </div>
      {message && <p className="success" role="status">{message}</p>}
      {board}
      {dialog && (
        <ListingDialog {...dialog} busy={saving} error={saveError} onClose={() => setDialog(null)} onSubmit={submitListing} />
      )}
      {claimDialog && (
        <ClaimDialog
          {...claimDialog}
          onClose={() => setClaimDialog(null)}
          onClaimSubmitted={() => setMessage("Claim submitted for review.")}
        />
      )}
    </main>
  )
}
