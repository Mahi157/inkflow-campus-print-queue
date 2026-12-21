# System Architecture

## High-Level Data Flow
1. Client (React + Vite): Multi-file uploads, live INR pricing, persistent cart state.
2. API Layer (Express 4): PDF page detection via pdf-parse, atomic daily FIFO tokens, JWT auth.
3. Database (MongoDB Atlas): Orders, atomic daily counters, lab manual stock, grievances.
4. Container Runtime (Docker): Two-stage Node 20 Alpine image serving static React assets.
