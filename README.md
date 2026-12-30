Full-Stack Calculator & AI Math Assistant: 
An end-to-end full-stack web application that combines a responsive calculator, voice-enabled math assistant chat, calculation history with notes, offline fallback resilience, and cloud deployment on AWS.

Overview: 
Built on a decoupled client–server architecture, the project separates static frontend delivery from backend computation, persistence, and AI inference:

Frontend (AWS S3 Static Hosting): HTML, CSS, and Vanilla JavaScript providing arithmetic controls, keyboard shortcuts with input-focus protection, search/note-tagged calculation history, Web Speech input/output (SpeechRecognition and speechSynthesis), and a LocalStorage + local JS fallback when the server is unreachable.

Backend API (FastAPI + Uvicorn on AWS EC2): Exposes CORS-enabled REST endpoints (/calculate, /history, /chat) with Pydantic request/response validation and error handling (such as 400 on division by zero).

Persistence (SQLite): Stores calculation expressions and notes in history.db (calculation_history table).

AI Math Assistant (OpenRouter): Routes /chat requests—along with the active calculator display context—to OpenRouter's chat completions API (openrouter/free) for math explanations without mixing raw chat logs into arithmetic history.

API & Data Flow: 
POST /calculate — Validates operands and operator, computes the result, and returns JSON (400 on invalid operator or division by zero).

GET / POST / DELETE /history — Loads, appends, and clears calculation history records in SQLite (with LocalStorage fallback on the client).

POST /chat — Sends the user prompt and current calculator context to OpenRouter and returns the AI response.

Deployment & Roadmap Notes: 
Current Setup: Static frontend on AWS S3 (ap-southeast-2) talking over HTTP/CORS to FastAPI on EC2 (16.176.29.3:8000 with Security Group port 8000 open); API keys should be supplied via environment variables (OPENROUTER_API_KEY) rather than hardcoded fallbacks.

Planned Upgrades: CloudFront HTTPS (for smoother browser mic permissions), AWS Lambda (Mangum) + DynamoDB/managed DB, CloudWatch monitoring, optional JWT/Cognito auth, and multi-region failover.
