# Nittany Exchange — Final Project

## Instructor Quick Start

A campus lost-and-found application built with **React, JavaScript, Node.js/Express, API requests, and MongoDB**. The project contains two application folders: `frontend/` and `backend/`.

### What it does

- Create, edit, delete, and filter lost/found listings by Active or Resolved status.
- Submit claims for active found items; review and accept or reject pending claims.
- Persist listings and claims in MongoDB.

### Requirements

- Node.js 24+ and npm.
- MongoDB Atlas or a local MongoDB server.
- For Atlas, a database user with read/write access and the computer's IP allowed in Network Access.

### Setup

Open a terminal in the extracted project folder. The commands below assume a macOS/Linux shell or Git Bash.

1. Configure the backend connection:

   ```sh
   cp backend/.env.example backend/.env
   ```

   In `backend/.env`, set `MONGODB_URI` to the MongoDB connection string and `DB_NAME=nittany_exchange`. Do not submit the real `.env` file.

2. Install dependencies:

   ```sh
   npm --prefix backend ci
   npm --prefix frontend ci
   ```

3. If using a **new, empty database**, load the included sample data once. Run from the project folder:

   ```sh
   cd backend
   node --env-file=.env --input-type=module -e '
   import { MongoClient } from "mongodb";
   import { readFile } from "node:fs/promises";
   const client = new MongoClient(process.env.MONGODB_URI);
   try {
     await client.connect();
     const db = client.db(process.env.DB_NAME);
     const read = async (file) => JSON.parse(await readFile(file, "utf8"));
     const listings = await read("./listings.json");
     const claims = await read("./claims.json");
     const counters = await read("./counters.json");
     await db.collection("listings").insertMany(listings.listings);
     await db.collection("claims").insertMany(claims.claims);
     await db.collection("counters").insertMany(counters);
     console.log("Sample data loaded.");
   } finally {
     await client.close();
   }
   '
   ```

   Run this only once per empty database; the sample records have fixed IDs.

### Start

Open two terminals in the extracted project folder and run one command in each:

```sh
cd backend
npm start
```

```sh
cd frontend
npm run dev
```

Open **http://127.0.0.1:5174/**. The backend listens on **127.0.0.1:3000**. Keep both terminals open while using the app; stop each with `Ctrl+C`.

### Notes for evaluation

- Claim submission and review do not require login; anyone with access to the app can use them.
- Accepting a claim leaves its listing Active. Change the listing to Resolved manually.
- The frontend has no claim-deletion control; the backend prevents deleting a listing while it has claims.
- MongoDB credentials and `node_modules/` are not included.
