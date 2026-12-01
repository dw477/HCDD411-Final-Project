import { MongoClient } from "mongodb";

const uri = process.env.MONGODB_URI;
const client = new MongoClient(uri);
const database = client.db("nittany_exchange");

client.connect().then(() => {
    return database.command({ ping: 1 });
}).then(() => {
    console.log("check-connection.mjs: Atlas connection succeeded.");
}).catch((error) => {
    console.error("check-connection.mjs: Connection failed:", error.message);
    process.exitCode = 1;
}).finally(() => {
    console.log("check-connection.mjs: Connection check finished.");
    return client.close();
})