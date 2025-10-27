import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import fetch from "node-fetch";
import path from "path";
import { fileURLToPath } from "url";

dotenv.config();

// Setup dirname (for ES modules)
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 10000;

// Middlewares
app.use(cors());
app.use(express.json());

// Load Spotify credentials
const CLIENT_ID = process.env.SPOTIFY_CLIENT_ID;
const CLIENT_SECRET = process.env.SPOTIFY_CLIENT_SECRET;

// Log credentials check
console.log("🟢 CLIENT_ID:", CLIENT_ID);
console.log("🟢 CLIENT_SECRET:", CLIENT_SECRET ? "Loaded ✅" : "Missing ❌");

// Token variables
let accessToken = "";
let tokenExpires = 0;

// Function to get Spotify access token
async function getAccessToken() {
  const now = Date.now();
  if (accessToken && now < tokenExpires) return accessToken;

  const res = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization:
        "Basic " +
        Buffer.from(`${CLIENT_ID}:${CLIENT_SECRET}`).toString("base64"),
    },
    body: "grant_type=client_credentials",
  });

  const data = await res.json();

  if (!data.access_token) {
    console.error("❌ Failed to get Spotify access token:", data);
    throw new Error("Spotify authentication failed");
  }

  accessToken = data.access_token;
  tokenExpires = now + data.expires_in * 1000;
  return accessToken;
}

// Spotify search route
app.get("/api/search", async (req, res) => {
  const { q } = req.query;
  if (!q) return res.json({ items: [] });

  try {
    const token = await getAccessToken();
    const response = await fetch(
      `https://api.spotify.com/v1/search?q=${encodeURIComponent(
        q
      )}&type=album&limit=20`,
      {
        headers: { Authorization: `Bearer ${token}` },
      }
    );

    const data = await response.json();

    // Handle Spotify API errors
    if (data.error) {
      console.error("❌ Spotify API Error:", data.error);
      return res.status(500).json({ items: [] });
    }

    res.json(data.albums || { items: [] });
  } catch (err) {
    console.error("❌ Server Error:", err.message);
    res.status(500).json({ items: [] });
  }
});


// ⚙️ Serve React build files when deployed
app.use(express.static(path.join(__dirname, "../client/dist")));

app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "../client/dist", "index.html"));
});


// Start the server
app.listen(PORT, () => console.log(`✅ Server running on port ${PORT}`));
