# Deployment Guide (Render & Vercel)

## Option A: Full-Stack Docker on Render
- Connect GitHub repository to Render Web Service with Runtime set to Docker.
- Configure MONGO_URI, SHOPKEEPER_PIN, and JWT_SECRET environment variables.

## Option B: Split Hosting (Render API + Vercel Frontend)
- Deploy /server as a Node Web Service on Render.
- Deploy /client as a Vite project on Vercel with VITE_API_URL pointing to Render.
