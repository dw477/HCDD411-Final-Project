const id = Number(process.argv[2]);

if (!Number.isInteger(id) || id < 1) {
  console.error("Usage: node client-delete-claim.mjs <id>");
  process.exit(1);
}

fetch("http://127.0.0.1:3000/claims/" + id, {
  method: "DELETE",
})
  .then((response) => {
    if (!response.ok) {
      throw new Error("HTTP Error: " + response.status);
    }

    console.log("Deleted claim:", id);
  })
  .catch((error) => {
    console.error("Could not delete claim:", error.message);
  });
