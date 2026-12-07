import React, { useEffect, useState } from "react"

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

function ListingCard({ listing }) {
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
    </li>
  )
}

function ListingGroup({ heading, summary, listings, emptyText }) {
  const cards = listings.map((listing) => (
    <ListingCard key = {listing._id} listing = {listing} />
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

  function loadListings() {
    setLoading(true)
    setLoadError("")

    let requestSucceeded = false

    fetch("/listings", { method: "GET" })
      .then((response) => {
        requestSucceeded = response.ok
        return response.json()
      })
      .then((data) => {
        if (!requestSucceeded)
        {
          throw new Error(data.error || "Could not load listings.")
        }

        setListings(data)
      })
      .catch((error) => {
        setLoadError(error.message)
      })
      .finally(() => {
        setLoading(false)
      })
  }

  useEffect(() => {
    loadListings()
  }, [])

  const lostListings = listings.filter((listing) => listing.type === "lost")
  const foundListings = listings.filter((listing) => listing.type === "found")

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
        <ListingGroup heading = "Lost items" summary = "Items a student reported missing." listings = {lostListings} emptyText = "No lost items are posted right now." />
        <ListingGroup heading = "Found items" summary = "Items turned in and waiting to be claimed." listings = {foundListings} emptyText = "No found items are posted right now." />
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
        <button type = "button" onClick = {loadListings} disabled = {loading}>Refresh listings</button>
      </header>
      {board}
    </main>
  )
}
