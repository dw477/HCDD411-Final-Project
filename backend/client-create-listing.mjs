const type = process.argv[2];
const title = process.argv[3];
const location = process.argv[4];
const category = process.argv[5] || "other";
const description = process.argv[6] || "";

if (!type || !title || !location) {
  console.error(
    "Usage: node client-create-listing.mjs <type> <title> <location> [category] [description]",
  );
  process.exit(1);
}

const listing = {
  type: type,
  title: title,
  location: location,
  category: category,
  description: description,
};

fetch("http://127.0.0.1:3000/listings", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
  },
  body: JSON.stringify(listing),
})
  .then((response) => {
    if (!response.ok) {
      throw new Error("HTTP Error: " + response.status);
    }

    return response.json();
  })
  .then((createdListing) => {
    console.log("Created listing:", createdListing);
  })
  .catch((error) => {
    console.error("Could not create listing:", error.message);
  });
