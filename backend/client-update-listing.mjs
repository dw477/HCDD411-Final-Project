const id = Number(process.argv[2]);
const input = process.argv[3];

if (!Number.isInteger(id) || id < 1 || !input) {
  console.error(
    "Usage: node client-update-listing.mjs <id> <changes>"
  );
  process.exit(1);
}

let changes;

try {
  changes = JSON.parse(input);
} catch (error) {
  console.error("Changes must be valid JSON.");
  process.exit(1);
}

fetch("http://127.0.0.1:3000/listings/" + id, {
  method: "PATCH",
  headers: {
    "Content-Type": "application/json",
  },
  body: JSON.stringify(changes),
})
  .then((response) => {
    if (!response.ok) {
      throw new Error("HTTP Error: " + response.status);
    }

    return response.json();
  })
  .then((updatedListing) => {
    console.log("Updated listing:", updatedListing);
  })
  .catch((error) => {
    console.error("Could not update listing:", error.message);
  });