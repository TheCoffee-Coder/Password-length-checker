# Password Guardian

A local-first password strength and leak checker built for a portfolio. The app combines a Node.js Express API with a responsive HTML, CSS and JavaScript interface.

## Features

- Live password length, character variety, pattern and estimated strength feedback
- Breach lookup through Have I Been Pwned Pwned Passwords
- Browser-side SHA-1 hashing with only a five-character prefix sent to the server
- Responsive landing page with an interactive Three.js security scene and static fallback
- Light and dark themes that follow the system and remember a manual choice
- Optional password history encrypted with AES-GCM in IndexedDB
- PBKDF2 key derivation, five-minute auto-lock and explicit delete and clear actions
- Security headers, input validation, rate limiting and error handling

## How your password stays private

The browser creates a SHA-1 hash of the password with Web Crypto. It sends only the first five hexadecimal characters to the Express API. The API adds the Pwned Passwords `Add-Padding` header and forwards that prefix to HIBP. The browser compares the full suffix locally and calculates the leak count.

The password and full hash are never sent to the server, logged or placed in a URL. The server does not store passwords or hashes. If the upstream lookup cannot be reached, the app reports "Could not check for leaks" rather than claiming that a password is safe.

History is optional. Saved passwords and their metadata are encrypted with AES-GCM using a key derived from the master passphrase with PBKDF2. The passphrase is not stored. Encryption material and entries stay in IndexedDB in the current browser. Forgotten passphrases cannot be recovered.

## Setup

Requirements: Node.js 20 or later.

```bash
npm install
npm start
```

Open `http://localhost:3000`, or set `PORT` in a `.env` file.

For development with automatic restart:

```bash
npm run dev
```

Run tests:

```bash
npm test
```

## Screenshots

Screenshots can be placed in `docs/screenshots` after running the app.

## Stack

- Node.js and Express
- HTML, CSS and vanilla JavaScript
- Three.js
- Lucide
- Web Crypto, IndexedDB and AES-GCM
