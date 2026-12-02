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
    return undefined;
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
    return undefined;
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
    return undefined;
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
    return undefined;
  }
  if (claim.status !== "pending") {
    throw new Error("Only pending claims can be reviewed");
  }

  const listing = await database
    .collection("listings")
    .findOne({ _id: claim.listingId });
  if (!listing) {
    return undefined;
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
    return undefined;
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

  if (
    !input.type ||
    typeof input.title !== "string" ||
    !input.title.trim() ||
    typeof input.location !== "string" ||
    !input.location.trim()
  ) {
    response.status(400);
    response.json({
      error: "Missing or invalid fields: type, title, location",
    });
    return;
  }

  if (!types.includes(input.type)) {
    response.status(400);
    response.json({ error: "Type must be lost or found" });
    return;
  }

  if (input.category !== undefined && !categories.includes(input.category)) {
    response.status(400);
    response.json({ error: "Invalid listing category" });
    return;
  }

  const listing = {
    type: input.type,
    title: input.title.trim(),
    location: input.location.trim(),
    category: input.category || "other",
    description:
      typeof input.description === "string" ? input.description.trim() : "",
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
app.get("/listings/search", (request, response) => {
  const query = request.query.q;

  if (!query || typeof query !== "string") {
    response.status(400);
    response.json({ error: "Missing or invalid search query" });
    return;
  }

  const filter = { status: "active" };

  if (request.query.type !== undefined) {
    if (!types.includes(request.query.type)) {
      response.status(400);
      response.json({ error: "Type must be lost or found" });
      return;
    }
    filter.type = request.query.type;
  }

  if (request.query.category !== undefined) {
    if (!categories.includes(request.query.category)) {
      response.status(400);
      response.json({ error: "Invalid listing category" });
      return;
    }
    filter.category = request.query.category;
  }

  if (request.query.status !== undefined) {
    if (!statuses.includes(request.query.status)) {
      response.status(400);
      response.json({ error: "Status must be active or resolved" });
      return;
    }
    filter.status = request.query.status;
  }

  database
    .collection("listings")
    .find(filter)
    .sort({ _id: -1 })
    .toArray()
    .then((listings) => {
      const results = listings.filter(
        (listing) =>
          listing.title.toLowerCase().includes(query.toLowerCase()) ||
          (listing.description || "")
            .toLowerCase()
            .includes(query.toLowerCase()),
      );

      response.status(200);
      response.json(results);
    })
    .catch((error) => {
      console.error("Could not search listings in database:", error.message);
      response.status(500);
      response.json({ error: "Could not search listings in database" });
    });
});

// GET /listings/:id - returns one listing by its ID
app.get("/listings/:id", (request, response) => {
  const id = Number(request.params.id);

  if (!Number.isInteger(id) || id < 1) {
    response.status(400);
    response.json({ error: "Invalid listing ID" });
    return;
  }

  database
    .collection("listings")
    .findOne({ _id: id })
    .then((listing) => {
      if (!listing) {
        response.status(404);
        response.json({ error: "Listing not found" });
        return;
      }

      response.status(200);
      response.json(listing);
    })
    .catch((error) => {
      console.error("Could not read listing from database:", error.message);
      response.status(500);
      response.json({ error: "Could not read listing from database" });
    });
});

// PATCH /listings/:id - updates an existing listing by its ID
app.patch("/listings/:id", (request, response) => {
  const id = Number(request.params.id);

  const changes = {};

  if (!Number.isInteger(id) || id < 1) {
    response.status(400);
    response.json({ error: "Invalid listing ID" });
    return;
  }

  const input = request.body || {};

  const fields = [
    "type",
    "title",
    "location",
    "category",
    "description",
    "status",
  ];

  for (const field of fields) {
    if (input[field] !== undefined) {
      changes[field] = input[field];
    }
  }

  for (const field of ["title", "location", "description"]) {
    if (changes[field] !== undefined && typeof changes[field] !== "string") {
      response.status(400);
      response.json({ error: `${field} must be a string` });
      return;
    }
  }

  if (changes.type !== undefined && !types.includes(changes.type)) {
    response.status(400);
    response.json({ error: "Type must be lost or found" });
    return;
  }

  if (
    changes.category !== undefined &&
    !categories.includes(changes.category)
  ) {
    response.status(400);
    response.json({ error: "Invalid listing category" });
    return;
  }

  if (changes.status !== undefined && !statuses.includes(changes.status)) {
    response.status(400);
    response.json({ error: "Status must be active or resolved" });
    return;
  }

  if (Object.keys(changes).length === 0) {
    response.status(400);
    response.json({ error: "No valid fields to update" });
    return;
  }

  updateListing(id, changes)
    .then((updatedListing) => {
      if (!updatedListing) {
        response.status(404);
        response.json({ error: "Listing not found" });
        return;
      }

      response.status(200);
      response.json(updatedListing);
    })
    .catch((error) => {
      console.error("Could not update listing:", error.message);
      response.status(500);
      response.json({ error: "Could not update listing" });
    });
});

// DELETE /listings/:id - deletes an existing listing by its ID
app.delete("/listings/:id", (request, response) => {
  const id = Number(request.params.id);

  if (!Number.isInteger(id) || id < 1) {
    response.status(400);
    response.json({ error: "Invalid listing ID" });
    return;
  }

  deleteListing(id)
    .then((deletedListing) => {
      if (!deletedListing) {
        response.status(404);
        response.json({ error: "Listing not found" });
        return;
      }

      response.status(204);
      response.end();
    })
    .catch((error) => {
      console.error("Could not delete listing:", error.message);
      response.status(500);
      response.json({ error: "Could not delete listing" });
    });
});

// POST /listings/:id/claims - creates a new claim for a found item
app.post("/listings/:id/claims", (request, response) => {
  const listingId = Number(request.params.id);

  if (!Number.isInteger(listingId) || listingId < 1) {
    response.status(400);
    response.json({ error: "Invalid listing ID" });
    return;
  }

  const input = request.body || {};

  if (
    typeof input.name !== "string" ||
    !input.name.trim() ||
    typeof input.message !== "string" ||
    !input.message.trim()
  ) {
    response.status(400);
    response.json({
      error: "Missing or invalid fields: name, message",
    });
    return;
  }

  const claim = {
    listingId: listingId,
    name: input.name.trim(),
    message: input.message.trim(),
    status: "pending",
    createdAt: new Date(),
  };

  createClaim(claim)
    .then((createdClaim) => {
      if (!createdClaim) {
        response.status(404);
        response.json({ error: "Listing not found" });
        return;
      }

      response.status(201);
      response.json(createdClaim);
    })
    .catch((error) => {
      console.error("Could not create claim:", error.message);
      response.status(500);
      response.json({ error: "Could not create claim" });
    });
});

// GET /listings/:id/claims - returns claims for a specific listing
app.get("/listings/:id/claims", (request, response) => {
  const listingId = Number(request.params.id);

  if (!Number.isInteger(listingId) || listingId < 1) {
    response.status(400);
    response.json({ error: "Invalid listing ID" });
    return;
  }

  database
    .collection("listings")
    .findOne({ _id: listingId })
    .then((listing) => {
      if (!listing) {
        response.status(404);
        response.json({ error: "Listing not found" });
        return;
      }

      return database
        .collection("claims")
        .find({ listingId: listingId })
        .toArray()
        .then((claims) => {
          if (!claims) {
            response.status(200);
            response.json(claims);
          }

          response.status(200);
          response.json(claims);
        });
    })
    .catch((error) => {
      console.error("Could not read claims from database:", error.message);
      response.status(500);
      response.json({ error: "Could not read claims from database" });
    });
});

// PATCH /claims/:id - accepts or rejects an existing claim by its ID
app.patch("/claims/:id", (request, response) => {
  const claimId = Number(request.params.id);

  if (!Number.isInteger(claimId) || claimId < 1) {
    response.status(400);
    response.json({ error: "Invalid claim ID" });
    return;
  }

  const input = request.body || {};

  if (!input.status || !["accepted", "rejected"].includes(input.status)) {
    response.status(400);
    response.json({ error: "Missing or invalid status field" });
    return;
  }

  updateClaim(claimId, { status: input.status })
    .then((updatedClaim) => {
      if (!updatedClaim) {
        response.status(404);
        response.json({ error: "Claim not found" });
        return;
      }

      response.status(200);
      response.json(updatedClaim);
    })
    .catch((error) => {
      console.error("Could not update claim:", error.message);
      response.status(500);
      response.json({ error: "Could not update claim" });
    });
});

// DELETE /claims/:id - removes an existing claim by its ID
app.delete("/claims/:id", (request, response) => {
  const claimId = Number(request.params.id);

  if (!Number.isInteger(claimId) || claimId < 1) {
    response.status(400);
    response.json({ error: "Invalid claim ID" });
    return;
  }

  deleteClaim(claimId)
    .then((deletedClaim) => {
      if (!deletedClaim) {
        response.status(404);
        response.json({ error: "Claim not found" });
        return;
      }

      response.status(204);
      response.end();
    })
    .catch((error) => {
      console.error("Could not delete claim:", error.message);
      response.status(500);
      response.json({ error: "Could not delete claim" });
    });
});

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
