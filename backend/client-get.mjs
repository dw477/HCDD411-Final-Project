const path = process.argv[2] || "/listings";

fetch("http://127.0.0.1:3000" + path)
  .then((response) => {
    if (!response.ok) {
      throw new Error("HTTP Error: " + response.status);
    }

    return response.json();
  })
  .then((data) => {
    console.log(data);
  })
  .catch((error) => {
    console.error("Could not retrieve data:", error.message);
  });
