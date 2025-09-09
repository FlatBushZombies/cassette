import express from "express";
import fetch from "node-fetch";
import dotenv from "dotenv";
import cors from "cors";
import bodyParser from "body-parser";

dotenv.config();

const app = express();
app.use(cors());
app.use(bodyParser.json());

const PORT = process.env.PORT || 5000;

// Spotify API credentials
const SPOTIFY_CLIENT_ID = process.env.SPOTIFY_CLIENT_ID || "1d0e4aa878834922a51b0e15c736ff10";
const SPOTIFY_CLIENT_SECRET = process.env.SPOTIFY_CLIENT_SECRET || "b994d18eee554d8c84bd1653a7c9b322";
const REDIRECT_URI = process.env.REDIRECT_URI || "cassettetapesapp://"; // must match RN app redirect
const TOKEN_URL = "https://accounts.spotify.com/api/token";
const USER_PROFILE_URL = "https://api.spotify.com/v1/me";

// In-memory session store (you can replace with DB later)
const userSessions = {};

/**
 * Exchange auth code for tokens
 */
app.post("/login", async (req, res) => {
  const { code, redirectUri } = req.body;

  if (!code || !redirectUri) {
    return res.status(400).json({ error: "Missing code or redirectUri" });
  }

  const params = new URLSearchParams();
  params.append("grant_type", "authorization_code");
  params.append("code", code);
  params.append("redirect_uri", redirectUri);
  params.append("client_id", SPOTIFY_CLIENT_ID);
  params.append("client_secret", SPOTIFY_CLIENT_SECRET);

  try {
    const tokenRes = await fetch(TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: params,
    });

    const tokenJson = await tokenRes.json();

    if (!tokenRes.ok) {
      return res.status(400).json({ error: "Failed to get tokens", details: tokenJson });
    }

    // Fetch user profile
    const profileRes = await fetch(USER_PROFILE_URL, {
      headers: { Authorization: `Bearer ${tokenJson.access_token}` },
    });
    const profileJson = await profileRes.json();

    userSessions[profileJson.id] = {
      ...tokenJson,
      profile: profileJson,
    };

    res.json({
      access_token: tokenJson.access_token,
      refresh_token: tokenJson.refresh_token,
      expires_in: tokenJson.expires_in,
      user: profileJson,
    });
  } catch (err) {
    console.error("Error exchanging code:", err);
    res.status(500).json({ error: "Server error" });
  }
});

/**
 * Refresh access token
 */
app.post("/refresh", async (req, res) => {
  const { refresh_token } = req.body;

  if (!refresh_token) {
    return res.status(400).json({ error: "Missing refresh token" });
  }

  const params = new URLSearchParams();
  params.append("grant_type", "refresh_token");
  params.append("refresh_token", refresh_token);
  params.append("client_id", SPOTIFY_CLIENT_ID);
  params.append("client_secret", SPOTIFY_CLIENT_SECRET);

  try {
    const tokenRes = await fetch(TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: params,
    });

    const tokenJson = await tokenRes.json();

    if (!tokenRes.ok) {
      return res.status(400).json({ error: "Failed to refresh token", details: tokenJson });
    }

    res.json(tokenJson);
  } catch (err) {
    console.error("Error refreshing token:", err);
    res.status(500).json({ error: "Server error" });
  }
});

/**
 * Get user profile
 */
app.get("/me", async (req, res) => {
  const { access_token } = req.query;

  if (!access_token) {
    return res.status(400).json({ error: "Missing access token" });
  }

  try {
    const profileRes = await fetch(USER_PROFILE_URL, {
      headers: { Authorization: `Bearer ${access_token}` },
    });
    const profileJson = await profileRes.json();

    res.json(profileJson);
  } catch (err) {
    console.error("Error fetching profile:", err);
    res.status(500).json({ error: "Server error" });
  }
});

app.listen(PORT, () => {
  console.log(`✅ Server running on http://localhost:${PORT}`);
});
