✨ TradeDesk: Multi-Tenant Contractor Suite
TradeDesk is a next-generation, AI-native field service management (FSM) platform built specifically for specialty trade contractors. Instead of functioning as a traditional static CRM, TradeDesk operates as an autonomous digital co-founder. It combines a premium dark-mode, glassmorphic frontend with a powerful backend swarm of AI agents that handle 80% of the operational grind—from multimodal job site transcription to automated outbound sales.
🚀 Core Features
Multimodal Voice Intake: Technicians can dictate job parameters directly into their mobile devices using the native browser SpeechRecognition API. By combining voice notes with job site photos, the Gemini multimodal API automatically extracts parts, applies custom labor rates, and generates structured PDF estimates.[1]
Autonomous Agent Prospecting ("God Mode"): A dedicated Firebase Cloud Function runs on a nightly cron job, utilizing Gemini's Google Search grounding to autonomously hunt the live web for verified commercial leads matching the contractor's specific trade and geographic radius.
AI Outreach & CRM Pipeline: A visual, multi-stage lead management pipeline. The AI automatically researches discovered leads and drafts highly personalized outreach pitches ready to be dispatched via SMS or direct email.
Enterprise-Grade ERP Integrations: Architected to support complex accounting and supply chain operations, including real-time ledger synchronization with the QuickBooks Online API [2] and live material pricing via Home Depot product APIs.[3]
Multi-Tenant Architecture: Securely isolates business workspaces (e.g., custom branding themes, tax rates, and legal disclaimers) using Firebase Authentication and Firestore data security rules.
Automated SaaS Billing: Fully integrated with the official Firebase Stripe Subscription extension, allowing for frictionless, zero-code paywall gating and recurring user billing.
🛠️ Tech Stack
Frontend (Client-Side)
HTML5 / Vanilla JavaScript (ES6+)
Tailwind CSS (Utilizing advanced CSS variables, backdrop-blur for glassmorphism, and responsive mobile-first layouts)
Native Web Speech API (Dictation and conversational loops)
html2pdf.js (Client-side document rendering)
Backend (Server-Side & Autonomous Agents)
Node.js / Express backend framework
Firebase Ecosystem (Firestore, Authentication, Hosting, Cloud Functions)
Google GenAI SDK (gemini-3.5-flash for high-speed structured JSON generation and web-grounded search)
Anthropic SDK (Development and operational tracking agents)
📱 User Interface Highlights
TradeDesk features a strictly dark-mode, 2026 SaaS aesthetic heavily reliant on glassmorphism principles. The interface is divided into two primary workspaces to minimize cognitive load:
Intake Workspace: A seamless vertical feed featuring the Dictation/Photo tool, live Document Previews, and an active Drafts history.
Find Leads Workspace: A self-driving outbound sales engine featuring the Autonomous Agents parameter sync, a visual CRM Pipeline, and an AI Outreach text/email generator.
⚙️ Getting Started / Deployment
Initialize a Firebase project and enable Authentication (Google SSO & Email/Password), Firestore, and Cloud Functions.
Store your API credentials (GEMINI_API_KEY, ANTHROPIC_API_KEY, STRIPE_SECRET) securely in Firebase Secret Manager.
Deploy the frontend to Firebase Hosting and the background agent swarm to Firebase Cloud Functions.
Run the Stripe Firebase Extension to establish your subscription plans and sync customer billing states directly to Firestore.
