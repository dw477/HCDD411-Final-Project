import React, { useEffect, useRef } from "react"

const categories = ["electronics", "clothing", "bags", "accessories", "identification", "keys", "other"]

export default function ListingDialog({ action, listing, busy, error, onClose, onSubmit }) {
  const dialog = useRef(null)
  const deleting = action === "delete"
  const editing = action === "edit"
  const heading = deleting ? "Delete listing?" : editing ? "Edit listing" : "Post a listing"
  const submitLabel = deleting ? "Delete listing" : editing ? "Save changes" : "Post listing"

  useEffect(() => {
    const element = dialog.current
    element.showModal()
    return () => element.close()
  }, [])

  function cancel(event) {
    event.preventDefault()
    if (!busy) {
      onClose()
    }
  }

  return (
    <dialog ref={dialog} aria-labelledby="dialog-heading" onCancel={cancel}>
      <h2 id="dialog-heading">{heading}</h2>
      <form onSubmit={onSubmit}>
        {deleting ? (
          <p>Delete <strong>{listing.title}</strong> from the board? This action is permanent.</p>
        ) : (
          <fieldset className="form-grid" disabled={busy} aria-label="Listing information">
            <label className="full-width">
              Item name
              <input name="title" required defaultValue={listing?.title} />
            </label>
            <label>
              Report type
              <select name="type" defaultValue={listing?.type ?? "lost"}>
                <option value="lost">Lost</option>
                <option value="found">Found</option>
              </select>
            </label>
            <label>
              Category
              <select name="category" defaultValue={listing?.category ?? "other"}>
                {categories.map((category) => (
                  <option key={category} value={category}>
                    {category[0].toUpperCase() + category.slice(1)}
                  </option>
                ))}
              </select>
            </label>
            <label className="full-width">
              Location
              <input name="location" required defaultValue={listing?.location} />
            </label>
            {editing && (
              <label>
                Status
                <select name="status" defaultValue={listing.status}>
                  <option value="active">Active</option>
                  <option value="resolved">Resolved</option>
                </select>
              </label>
            )}
            <label className="full-width">
              Description (optional)
              <textarea name="description" rows="3" defaultValue={listing?.description} />
            </label>
          </fieldset>
        )}
        {error && <p className="notice notice-error" role="alert">{error}</p>}
        <div className="actions dialog-actions">
          <button type="button" className="secondary" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" className={deleting ? "danger" : undefined} disabled={busy}>
            {busy ? (deleting ? "Deleting…" : "Saving…") : submitLabel}
          </button>
        </div>
      </form>
    </dialog>
  )
}
