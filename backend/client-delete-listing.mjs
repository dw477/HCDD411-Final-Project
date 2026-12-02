const id = Number(process.argv[2]);

if (!Number.isInteger(id) || id < 1) {
  console.error("Usage: node client-delete-listing.mjs <id>");
  process.exit(1);
}

fetch("http://127.0.0.1:3000/listings/" + id, {
  method: "DELETE",
})
  .then((response) => {
    if (!response.ok) {
      throw new Error("HTTP Error: " + response.status);
    }

    console.log("Deleted listing:", id);
  })
  .catch((error) => {
    console.error("Could not delete listing:", error.message);
  });
