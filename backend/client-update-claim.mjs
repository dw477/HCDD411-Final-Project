const id = Number(process.argv[2]);
const status = process.argv[3];

if (!Number.isInteger(id) || id < 1 || !status) {
  console.error("Usage: node client-update-claim.mjs <id> <accepted|rejected>");
  process.exit(1);
}

const changes = {
  status: status,
};

fetch("http://127.0.0.1:3000/claims/" + id, {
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
  .then((updatedClaim) => {
    console.log("Updated claim:", updatedClaim);
  })
  .catch((error) => {
    console.error("Could not update claim:", error.message);
  });
