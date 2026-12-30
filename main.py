import os
import httpx
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional, List
import sqlite3

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

DB_NAME = "history.db"

def init_db():
    conn = sqlite3.connect(DB_NAME)
    cursor = conn.cursor()
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS calculation_history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            expression TEXT NOT NULL,
            note TEXT
        )
    """)
    conn.commit()
    conn.close()

init_db()

class CalculationRequest(BaseModel):
    first_operand: float
    second_operand: float
    operator: str

class HistoryCreate(BaseModel):
    expression: str
    note: Optional[str] = ""

class HistoryResponse(BaseModel):
    id: int
    expression: str
    note: Optional[str] = ""

class ChatRequest(BaseModel):
    message: str
    current_calculation: Optional[str] = ""

# OpenRouter Configuration
OPENROUTER_API_KEY = os.getenv("OPENROUTER_API_KEY", "sk-or-v1-addyour")
OPENROUTER_MODEL = "openai/free"

@app.get("/")
def home():
    return {"message": "Calculator Backend is Running!"}

@app.post("/calculate")
def calculate(data: CalculationRequest):
    a = data.first_operand
    b = data.second_operand
    op = data.operator

    if op == "+":
        result = a + b
    elif op == "-":
        result = a - b
    elif op == "*":
        result = a * b
    elif op == "/":
        if b == 0:
            raise HTTPException(status_code=400, detail="Division by zero error")
        result = a / b
    else:
        raise HTTPException(status_code=400, detail="Invalid operator")

    return {
        "first_operand": a,
        "second_operand": b,
        "operator": op,
        "result": result
    }

@app.get("/history", response_model=List[HistoryResponse])
def get_history():
    conn = sqlite3.connect(DB_NAME)
    cursor = conn.cursor()
    cursor.execute("SELECT id, expression, note FROM calculation_history ORDER BY id DESC")
    rows = cursor.fetchall()
    conn.close()
    return [{"id": row[0], "expression": row[1], "note": row[2]} for row in rows]

@app.post("/history", response_model=HistoryResponse)
def add_history_entry(item: HistoryCreate):
    conn = sqlite3.connect(DB_NAME)
    cursor = conn.cursor()
    cursor.execute(
        "INSERT INTO calculation_history (expression, note) VALUES (?, ?)",
        (item.expression, item.note)
    )
    conn.commit()
    new_id = cursor.lastrowid
    conn.close()
    return {"id": new_id, "expression": item.expression, "note": item.note}

@app.delete("/history")
def clear_history():
    conn = sqlite3.connect(DB_NAME)
    cursor = conn.cursor()
    cursor.execute("DELETE FROM calculation_history")
    conn.commit()
    conn.close()
    return {"message": "History cleared successfully"}

@app.post("/chat")
def chat_ai(data: ChatRequest):
    if not OPENROUTER_API_KEY or OPENROUTER_API_KEY == "sk-or-v1-addyour":
        raise HTTPException(status_code=500, detail="OPENROUTER_API_KEY is not configured")

    system_prompt = (
        "You are an AI MathBot inside a Calculator App. "
        "Help the user clearly, concisely, and accurately with their math question or explanation."
    )
    user_prompt = (
        f"Current Calculator Display/Context: {data.current_calculation}\n"
        f"User Question: {data.message}"
    )

    headers = {
        "Authorization": f"Bearer {OPENROUTER_API_KEY}",
        "Content-Type": "application/json",
        "HTTP-Referer": "your-calculator-app.com",
        "X-Title": "Calculator AI MathBot"
    }

    payload = {
        "model": OPENROUTER_MODEL,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt}
        ]
    }

    try:
        with httpx.Client(timeout=30.0) as client:
            resp = client.post(
                "https://openrouter.ai/api/v1/chat/completions",
                headers=headers,
                json=payload
            )
            resp.raise_for_status()
            result = resp.json()

        reply_text = (
            result.get("choices", [{}])[0]
            .get("message", {})
            .get("content", "")
            .strip()
        )

        if not reply_text:
            raise HTTPException(status_code=502, detail="Empty response from OpenRouter")

        return {"reply": reply_text}

    except httpx.HTTPStatusError as e:
        raise HTTPException(status_code=e.response.status_code, detail=e.response.text)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))