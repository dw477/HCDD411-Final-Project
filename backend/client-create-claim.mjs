const listingId = Number(process.argv[2]);
const name = process.argv[3];
const message = process.argv[4];

if (!Number.isInteger(listingId) || listingId < 1 || !name || !message) {
  console.error(
    "Usage: node client-create-claim.mjs <listingId> <name> <message>"
  );
  process.exit(1);
}

const claim = {
  name: name,
  message: message,
};

fetch("http://127.0.0.1:3000/listings/" + listingId + "/claims", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
  },
  body: JSON.stringify(claim),
})
  .then((response) => {
    if (!response.ok) {
      throw new Error("HTTP Error: " + response.status);
    }

    return response.json();
  })
  .then((createdClaim) => {
    console.log("Created claim:", createdClaim);
  })
  .catch((error) => {
    console.error("Could not create claim:", error.message);
  });