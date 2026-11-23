// Postgres access via Neon's serverless driver. It speaks the pg Pool/Client API over
// WebSockets on port 443, so it also works on networks that block port 5432.
import { Pool, Client, neonConfig } from "@neondatabase/serverless";
import ws from "ws";

neonConfig.webSocketConstructor = ws;

export const createPool = (connectionString, max = 5) => new Pool({ connectionString, max });
export const createClient = (connectionString) => new Client({ connectionString });
