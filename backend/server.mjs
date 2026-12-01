import express from "express";
import { MongoClient } from "mongodb";

const uri = process.env.MONGODB_URI;
const client = new MongoClient(uri);
const database = client.db(process.env.DB_NAME);

const types = ["lost", "found"];
const categories = [
  "electronics",
  "clothing",
  "bags",
  "accessories",
  "identification",
  "keys",
  "other",
];
const statuses = ["active", "resolved"];

// Recieve listing object passed by POST /listings route
async function createListing(listing) {
  const counter = await database
    .collection("counters")
    .findOneAndUpdate(
      { _id: "listings" },
      { $inc: { nextListingId: 1 } },
      { returnDocument: "before" },
    );

  if (!counter || !Number.isInteger(counter.nextListingId)) {
    throw new Error("Listing counter is missing or invalid");
  }

  listing._id = counter.nextListingId;

  await database.collection("listings").insertOne(listing);
  console.log("Created listing in database:", listing._id);

  return listing;
}

// Update the information of an existing listing
async function updateListing(id, changes) {
  const listing = await database.collection("listings").findOne({ _id: id });

  if (!listing) {
    throw new Error(`Listing with ID ${id} not found`);
  }

  if (changes.type !== undefined && changes.type !== listing.type) {
    const claim = await database
      .collection("claims")
      .findOne({ listingId: id });
    if (claim) {
      throw new Error("Cannot change listing type while claims exist.");
    }
  }

  const updatedListing = await database
    .collection("listings")
    .findOneAndUpdate(
      { _id: id },
      { $set: changes },
      { returnDocument: "after" },
    );

  if (!updatedListing) {
    throw new Error(`Failed to update listing with ID ${id}`);
  }

  console.log("Updated listing in database:", id);
  return updatedListing;
}

// Delete a listing using its ID
async function deleteListing(id) {
  const listing = await database.collection("listings").findOne({ _id: id });
  if (!listing) {
    throw new Error(`Listing with ID ${id} not found`);
  }

  const claim = await database.collection("claims").findOne({ listingId: id });
  if (claim) {
    throw new Error("Delete this listing's claims first");
  }

  const result = await database.collection("listings").deleteOne({ _id: id });
  if (result.deletedCount === 0) {
    throw new Error(`Failed to delete listing with ID ${id}`);
  }

  console.log("Deleted listing from database:", id);
  return listing;
}

// Recieve the claim object passed by POST /listings/:id/claims route
async function createClaim(claim) {
  const listing = await database
    .collection("listings")
    .findOne({ _id: claim.listingId });
  if (!listing) {
    throw new Error(`Listing with ID ${claim.listingId} not found`);
  }

  if (listing.type !== "found" || listing.status !== "active") {
    throw new Error("Cannot create claim for this listing");
  }

  const acceptedClaim = await database
    .collection("claims")
    .findOne({ listingId: claim.listingId, status: "accepted" });
  if (acceptedClaim) {
    throw new Error("A claim has already been accepted");
  }

  const counter = await database
    .collection("counters")
    .findOneAndUpdate(
      { _id: "claims" },
      { $inc: { nextClaimId: 1 } },
      { returnDocument: "before" },
    );

  if (!counter || !Number.isInteger(counter.nextClaimId)) {
    throw new Error("Claim counter is missing or invalid");
  }

  claim._id = counter.nextClaimId;
  await database.collection("claims").insertOne(claim);
  console.log("Created claim in database:", claim._id);
  return claim;
}

// Accept or reject an existing claim
async function updateClaim(id, changes) {
  const claim = await database.collection("claims").findOne({ _id: id });
  if (!claim) {
    throw new Error(`Claim with ID ${id} not found`);
  }
  if (claim.status !== "pending") {
    throw new Error("Only pending claims can be reviewed");
  }

  const listing = await database
    .collection("listings")
    .findOne({ _id: claim.listingId });
  if (!listing) {
    throw new Error(`Listing with ID ${claim.listingId} not found`);
  }

  if (changes.status === "accepted") {
    if (listing.type !== "found" || listing.status !== "active") {
      throw new Error("Listing is not an active found item");
    }
  }

  const acceptedClaim = await database
    .collection("claims")
    .findOne({ listingId: claim.listingId, status: "accepted" });
  if (acceptedClaim && changes.status === "accepted") {
    throw new Error("A claim has already been accepted for this listing");
  }

  const updatedClaim = await database.collection("claims").findOneAndUpdate(
    {
      _id: id,
      status: "pending",
    },
    { $set: { status: changes.status } },
    { returnDocument: "after" },
  );

  if (!updatedClaim) {
    throw new Error(`Failed to update claim with ID ${id}`);
  }

  console.log("Updated claim in database:", id);
  return updatedClaim;
}

// Delete a claim using its ID
async function deleteClaim(id) {
  const claim = await database.collection("claims").findOne({ _id: id });
  if (!claim) {
    throw new Error(`Claim with ID ${id} not found`);
  }

  const result = await database.collection("claims").deleteOne({ _id: id });
  if (result.deletedCount === 0) {
    throw new Error(`Failed to delete claim with ID ${id}`);
  }

  console.log("Deleted claim from database:", id);
  return claim;
}

// Create the Express app and parse JSON request bodies
const app = express();
app.use(express.json());

// GET /listings - returns active lost and found listings
app.get("/listings", (request, response) => {
  const type = request.query.type;
  const category = request.query.category;
  const status = request.query.status;

  const filter = { status: "active" };

  if (type !== undefined) {
    if (!types.includes(type)) {
      response.status(400);
      response.json({ error: "Type must be lost or found" });
      return;
    }
    filter.type = type;
  }

  if (category !== undefined) {
    if (!categories.includes(category)) {
      response.status(400);
      response.json({ error: "Invalid listing category" });
      return;
    }
    filter.category = category;
  }

  if (status !== undefined) {
    if (!statuses.includes(status)) {
      response.status(400);
      response.json({ error: "Status must be active or resolved" });
      return;
    }
    filter.status = status;
  }

  database
    .collection("listings")
    .find(filter)
    .sort({ _id: -1 })
    .toArray()
    .then((listings) => {
      response.status(200);
      response.json(listings);
    })
    .catch((error) => {
      console.error("Could not read listings from database:", error.message);
      response.status(500);
      response.json({ error: "Could not read listings from database" });
    });
});

// POST /listings - creates a new lost or found listing
app.post("/listings", (request, response) => {
  const input = request.body || {};

  if (!input.type || !input.category || !input.description) {
    response.status(400);
    response.json({
      error: "Missing required fields: type, category, description",
    });
    return;
  }

  if (!types.includes(input.type)) {
    response.status(400);
    response.json({ error: "Type must be lost or found" });
    return;
  }

  if (!categories.includes(input.category)) {
    response.status(400);
    response.json({ error: "Invalid listing category" });
    return;
  }

  const listing = {
    type: input.type,
    title: input.title.trim(),
    location: input.location.trim(),
    category: input.category || "other",
    description: input.description.trim() || "",
    status: "active",
    createdAt: new Date(),
  };

  createListing(listing)
    .then((createdListing) => {
      response.status(201);
      response.json(createdListing);
    })
    .catch((error) => {
      console.error("Could not create listing:", error.message);
      response.status(500);
      response.json({ error: "Could not create listing" });
    });
});

// GET /listings/search?q=example - searches titles and descriptions

// GET /listings/:id - returns one listing by its ID

// PATCH /listings/:id - updates an existing listing by its ID

// DELETE /listings/:id - deletes an existing listing by its ID

// POST /listings/:id/claims - creates a new claim for a found item

// GET /listings/:id/claims - returns claims for a specific listing

// PATCH /claims/:id - accepts or rejects an existing claim by its ID

// DELETE /claims/:id - removes an existing claim by its ID



// fallback route for any unhandled requests
app.use((request, response) => {
  response.status(404);
  response.json({ error: "Route not found." });
});

// Start express server after connecting to MongoDB Atlas
client
  .connect()
  .then(() => {
    app.listen(3000, "127.0.0.1", () => {
      console.log("Express server listening on port 3000.");
    });
  })
  .catch((error) => {
    console.error("server.mjs: Atlas connection failed (" + error.name + ").");
    process.exitCode = 1;
  });
